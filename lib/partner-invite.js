// The site's own 7-day invitation link for a shop (owner, 2026-12-23). See
// supabase/migrations/20261223000200_partner_invites.sql. Server only.
import { randomBytes, createHash } from 'node:crypto';

export const INVITE_DAYS = 7;
const hash = (token) => createHash('sha256').update(String(token)).digest('hex');

/** Makes a new link for the account; older unused links of the same account stop working. Returns { token, expiresAt }. */
export async function createInvite(admin, { userId, partnerId, lang, now = new Date() }) {
  const token = randomBytes(32).toString('base64url');
  const expiresAt = new Date(now.getTime() + INVITE_DAYS * 24 * 60 * 60 * 1000);
  const { error: oldErr } = await admin.from('partner_invites').update({ replaced_at: now.toISOString() }).eq('user_id', userId).is('used_at', null).is('replaced_at', null);
  if (oldErr) throw new Error(oldErr.message);
  const { error } = await admin.from('partner_invites').insert({ token_hash: hash(token), user_id: userId, partner_id: partnerId, lang: lang || null, expires_at: expiresAt.toISOString() });
  if (error) throw new Error(error.message);
  return { token, expiresAt };
}

const isOpen = (row, now) => row && !row.used_at && !row.replaced_at && new Date(row.expires_at) > now;

/** The invitation row if the token can still be used, else null. Does not use it up. */
export async function findInvite(admin, token, now = new Date()) {
  if (!token || String(token).length > 200) return null;
  const { data, error } = await admin.from('partner_invites').select('id, user_id, partner_id, lang, expires_at, used_at, replaced_at').eq('token_hash', hash(token)).maybeSingle();
  if (error) throw new Error(error.message);
  return isOpen(data, now) ? data : null;
}

/** Marks the link used, only if nobody used it first. Returns the row, or null. */
export async function takeInvite(admin, token, now = new Date()) {
  const row = await findInvite(admin, token, now);
  if (!row) return null;
  const { data, error } = await admin.from('partner_invites').update({ used_at: now.toISOString() }).eq('id', row.id).is('used_at', null).select('id').maybeSingle();
  if (error) throw new Error(error.message);
  return data ? row : null;
}

/** Gives the link back when signing in failed after it was taken, so the shop can press the button again. */
export async function releaseInvite(admin, id) {
  await admin.from('partner_invites').update({ used_at: null }).eq('id', id);
}

/** "2026年12月30日 15:00" style end time in JST for the email. */
export function inviteUntilText(lang, d) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Tokyo', year: 'numeric', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(d).map((x) => [x.type, x.value]));
  if (lang === 'en') return `${p.year}-${p.month.padStart(2, '0')}-${p.day.padStart(2, '0')} ${p.hour}:${p.minute} (Japan time)`;
  return `${p.year}年${p.month}月${p.day}日 ${p.hour}:${p.minute}`;
}
