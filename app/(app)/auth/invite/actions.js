'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { createAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';
import { takeInvite, releaseInvite } from '@/lib/partner-invite';
import { LANG_COOKIE, LANG_MAX_AGE, isLang } from '@/lib/lang';

// The shop pressed the button on its invitation page: use the 7-day link up, make a fresh Supabase link for the
// account on the server and sign in with it straight away, then go to the password page.
export async function acceptInvite(formData) {
  const token = String(formData.get('t') || '');
  const admin = createAdminClient();
  let row = null;
  let ok = false;
  try {
    row = await takeInvite(admin, token);
    if (!row) redirect('/auth/invite?gone=1');
    const { data: u, error: uErr } = await admin.auth.admin.getUserById(row.user_id);
    if (uErr || !u?.user?.email) throw new Error(uErr?.message || 'no account');
    // An account that is already confirmed cannot be invited again: a password link signs it in the same way.
    let { data, error } = await admin.auth.admin.generateLink({ type: 'invite', email: u.user.email });
    if (error) ({ data, error } = await admin.auth.admin.generateLink({ type: 'recovery', email: u.user.email }));
    const hash = data?.properties?.hashed_token;
    if (error || !hash) throw new Error(error?.message || 'no link');
    const type = data.properties.verification_type === 'recovery' ? 'recovery' : 'invite';
    const supabase = await createClient();
    const { error: vErr } = await supabase.auth.verifyOtp({ type, token_hash: hash });
    if (vErr) throw new Error(vErr.message);
    ok = true;
  } catch (e) {
    if (e?.digest?.startsWith?.('NEXT_REDIRECT')) throw e;
    console.error('invitation could not be accepted', e?.message);
  }
  if (!ok) {
    if (row) await releaseInvite(admin, row.id).catch(() => {});
    redirect(`/auth/invite?failed=1&t=${encodeURIComponent(token)}`);
  }
  if (isLang(row.lang)) (await cookies()).set(LANG_COOKIE, row.lang, { path: '/', maxAge: LANG_MAX_AGE, sameSite: 'lax', secure: process.env.NODE_ENV === 'production' });
  redirect('/login/password');
}
