'use server';

// Shop login second step by email code and remembered devices (owner, 2026-12-13).
// Codes, sessions and devices are kept in the database by functions only the secret key may call.
import { createHash, randomBytes, randomInt } from 'crypto';
import { cookies, headers } from 'next/headers';
import { createClient, getClaims } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { isVerified } from '@/lib/login-verified';
import { sendMail } from '@/lib/mail';
import { loginCodeMail } from '@/lib/content/mail';
import { getAppLang } from '@/lib/app-lang';

const DEVICE_COOKIE = 'pky_device';
const DEVICE_DAYS = 30;
const hashToken = (t) => createHash('sha256').update(t).digest('hex');

async function session() {
  const supabase = await createClient();
  const claims = await getClaims(supabase);
  if (!claims) return { supabase, claims: null, partner: false };
  const { data: profile } = await supabase.from('profiles').select('role').eq('id', claims.sub).single();
  return { supabase, claims, partner: profile?.role === 'partner' };
}

/** 'sent', 'wait' (a code went out less than a minute ago) or 'failed'. */
async function sendCode(claims, purpose) {
  const code = String(randomInt(0, 1000000)).padStart(6, '0');
  const { data, error } = await createAdminClient().rpc('login_code_issue', { p_user: claims.sub, p_purpose: purpose, p_code: code });
  if (error) return 'failed';
  if (data === 'wait') return 'wait';
  try {
    await sendMail({ to: claims.email, ...loginCodeMail(await getAppLang(), { code, purpose }) });
  } catch {
    return 'failed';
  }
  return 'sent';
}

/** Record the session as verified and fetch a token that carries the mark. 'ok', 'failed' or 'setup'. */
async function markVerified(supabase, claims, method) {
  const { error } = await createAdminClient().rpc('login_session_verified', { p_user: claims.sub, p_session: claims.session_id, p_method: method });
  if (error) return 'failed';
  const { error: rErr } = await supabase.auth.refreshSession();
  if (rErr) return 'failed';
  // No mark in the new token = the access token hook is not switched on in Supabase.
  return isVerified(await getClaims(supabase)) ? 'ok' : 'setup';
}

async function rememberDevice(claims) {
  const token = randomBytes(32).toString('base64url');
  const { error } = await createAdminClient().rpc('login_device_trust', { p_user: claims.sub, p_token_hash: hashToken(token) });
  if (error) return;
  (await cookies()).set(DEVICE_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: DEVICE_DAYS * 24 * 60 * 60,
  });
}

async function forget(userId) {
  await createAdminClient().rpc('login_devices_forget', { p_user: userId });
  (await cookies()).delete(DEVICE_COOKIE);
}

/**
 * What the second-step screen shows. done = already verified (or this device is remembered);
 * email = a code was sent by email; app = authenticator app (admins, and shops that registered one).
 */
export async function beginSecondStep() {
  const { supabase, claims, partner } = await session();
  if (!claims) return { state: 'signedOut' };
  if (isVerified(claims)) return { state: 'done' };
  if (!partner) return { state: 'app' };
  const token = (await cookies()).get(DEVICE_COOKIE)?.value;
  if (token) {
    const { data: known } = await createAdminClient().rpc('login_device_check', { p_user: claims.sub, p_token_hash: hashToken(token) });
    if (known && (await markVerified(supabase, claims, 'device')) === 'ok') return { state: 'done' };
  }
  const { data: factors } = await supabase.auth.mfa.listFactors();
  if ((factors?.totp || []).some((f) => f.status === 'verified')) return { state: 'app', partner: true };
  return { state: 'email', email: claims.email, sent: await sendCode(claims, 'login') };
}

export async function resendLoginCode() {
  const { claims, partner } = await session();
  if (!claims || !partner || isVerified(claims)) return { sent: 'failed' };
  return { sent: await sendCode(claims, 'login') };
}

/** { ok } or { error: 'wrong' | 'locked' | 'expired' | 'failed' | 'setup' | 'signedOut' } */
export async function verifyLoginCode(code, remember) {
  const { supabase, claims, partner } = await session();
  if (!claims || !partner) return { error: 'signedOut' };
  const { data, error } = await createAdminClient().rpc('login_code_check', { p_user: claims.sub, p_purpose: 'login', p_code: String(code || '').trim() });
  if (error) return { error: 'failed' };
  if (data !== 'ok') return { error: data };
  const marked = await markVerified(supabase, claims, 'email');
  if (marked !== 'ok') return { error: marked };
  if (remember) await rememberDevice(claims);
  return { ok: true };
}

/** After the authenticator app code: a shop that ticked "remember" keeps this device for 30 days. */
export async function rememberThisDevice() {
  const { claims, partner } = await session();
  if (claims && partner && isVerified(claims)) await rememberDevice(claims);
}

/** Password set or changed: every remembered device asks for the code again. */
export async function forgetMyDevices() {
  const supabase = await createClient();
  const claims = await getClaims(supabase);
  if (claims) await forget(claims.sub);
}

/** Login email change, step 1: a code to the current login email. */
export async function emailChangeSendCode() {
  const { claims, partner } = await session();
  if (!claims || !partner || !isVerified(claims)) return { sent: 'failed' };
  return { sent: await sendCode(claims, 'email_change') };
}

/** Login email change, step 2: check the code, ask Supabase to change the email, forget remembered devices. */
export async function emailChangeConfirm(newEmail, code) {
  const { supabase, claims, partner } = await session();
  if (!claims || !partner || !isVerified(claims)) return { error: 'signedOut' };
  const { data, error } = await createAdminClient().rpc('login_code_check', { p_user: claims.sub, p_purpose: 'email_change', p_code: String(code || '').trim() });
  if (error) return { error: 'failed' };
  if (data !== 'ok') return { error: data };
  const h = await headers();
  const origin = `${h.get('x-forwarded-proto') || 'https'}://${h.get('x-forwarded-host') || h.get('host')}`;
  const { error: uErr } = await supabase.auth.updateUser({ email: String(newEmail || '').trim() }, { emailRedirectTo: `${origin}/auth/callback?next=email` });
  if (uErr) return { error: 'update', detail: uErr.code || uErr.message };
  await forget(claims.sub);
  return { ok: true };
}
