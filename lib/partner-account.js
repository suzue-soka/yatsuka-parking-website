// Linking a login account to a partner (security audit findings 2, 7 and 8, 2026-12-16).
// Not a 'use server' file: these functions are not callable from the browser.
const REFUSED = {
  admin: 'This email address belongs to an administrator account. No invitation was sent.',
  other: "This email address already belongs to another partner's account. No invitation was sent.",
};

/** Throws when the account is an admin or belongs to another partner. Call before any invitation email. */
export async function linkable(admin, userId, partnerId) {
  const { data: p } = await admin.from('profiles').select('role, partner_id').eq('id', userId).maybeSingle();
  if (p?.role === 'admin') throw new Error(REFUSED.admin);
  if (p?.partner_id && p.partner_id !== partnerId) throw new Error(REFUSED.other);
}

/**
 * Link the account to the partner. The database refuses an admin or another partner's account and removes the
 * partner's earlier accounts from it (supabase/migrations/20261216000200_login_audit_2_to_7.sql).
 */
export async function linkAccount(admin, userId, partner, actorId) {
  const { data, error } = await admin.rpc('link_partner_account', { p_user: userId, p_partner: partner.id, p_lang: partner.applied_lang || null, p_actor: actorId || null });
  if (error) throw new Error(error.message);
  if (data !== 'ok') throw new Error(REFUSED[data] || String(data));
}
