import { redirect } from 'next/navigation';
import { createClient, getClaims } from '@/lib/supabase/server';
import { getAppLang } from '@/lib/app-lang';
import { onbText } from '@/lib/content/onboarding';
import { appText } from '@/lib/content/app';
import { isVerified, isPartnerVerified } from '@/lib/login-verified';
import { flatShop } from '@/lib/flat-fee';
import { jstToday } from '@/lib/dates';
import { SHOP_PARTNER_COLUMNS } from '@/lib/partner-columns';

/** Verified partner user (authenticator app, or email code / remembered device: lib/login-verified.js). Admins go to /admin. Returns everything a portal page needs. */
export async function requirePartner(next = '/portal') {
  const supabase = await createClient();
  const claims = await getClaims(supabase);
  if (!claims) redirect(`/login?next=${encodeURIComponent(next)}`);
  if (!isVerified(claims)) redirect(`/login/mfa?next=${encodeURIComponent(next)}`);
  const { data: profile } = await supabase.from('profiles').select('role, partner_id').eq('id', claims.sub).single();
  if (profile?.role === 'admin') redirect('/admin');
  if (profile?.role === 'fleet') redirect('/fleet');
  // A shop's aal2 without the database's mark does not count (audit finding 1, 2026-12-16).
  if (!isPartnerVerified(claims)) redirect(`/login/mfa?next=${encodeURIComponent(next)}`);
  const lang = await getAppLang();
  const { data: partner } = profile?.partner_id
    ? await supabase.from('partners').select(SHOP_PARTNER_COLUMNS).eq('id', profile.partner_id).single()
    : { data: null };
  return { supabase, claims, partner, lang, T: appText(lang), O: onbText(lang) };
}

export function portalLinks(O) {
  return [
    { href: '/portal', label: O.nav.dashboard },
    { href: '/portal/company', label: O.nav.company },
    { href: '/portal/billing', label: O.nav.billing },
    { href: '/portal/terms', label: O.nav.terms },
    { href: '/portal/guide', label: O.nav.guide },
    { href: '/portal/inquiries', label: O.nav.inquiries },
    { href: '/portal/account', label: O.nav.account },
  ];
}

/**
 * Data for the portal frame (sidebar, header, bell) drawn by app/(app)/portal/layout.js (owner, 2026-12-10).
 * Never redirects: the page itself sends signed-out users to the login. null = no partner frame.
 */
export async function portalShellData() {
  const supabase = await createClient();
  const claims = await getClaims(supabase);
  if (!isPartnerVerified(claims)) return null;
  const { data: profile } = await supabase.from('profiles').select('role, partner_id').eq('id', claims.sub).single();
  if (profile?.role !== 'partner' || !profile.partner_id) return null;
  const [{ data: partner }, { data: seen }, { data: invoices }, { data: inquiries }, { data: machineRequests }, { data: changeRequests }, { data: flatContracts }, { count: invoiceCount }] = await Promise.all([
    supabase.from('partners').select('name, partner_code').eq('id', profile.partner_id).single(),
    // Added by 20261210000100_portal_notices.sql; before that SQL runs this returns an error and the bell shows everything as unread.
    supabase.from('profiles').select('notices_seen_at').eq('id', claims.sub).maybeSingle(),
    supabase.from('invoices').select('id, invoice_no, status, published_at').not('published_at', 'is', null).order('published_at', { ascending: false }).limit(10),
    supabase.from('inquiries').select('subject, status, closed_at').eq('status', 'closed').order('closed_at', { ascending: false }).limit(10),
    supabase.from('machine_requests').select('kind, status, decided_at').not('decided_at', 'is', null).order('decided_at', { ascending: false }).limit(10),
    supabase.from('change_requests').select('status, reviewed_at').not('reviewed_at', 'is', null).order('reviewed_at', { ascending: false }).limit(10),
    supabase.from('flat_fee_contracts').select('*'),
    supabase.from('invoices').select('id', { count: 'exact', head: true }),
  ]);
  // Same rule as the dashboard (owner, 2026-12-16): menu items with nothing behind them for a flat-fee shop
  const flat = flatShop(flatContracts, jstToday());
  const hide = flat ? [...(flat.show_usage ? [] : ['usage']), ...(invoiceCount ? [] : ['invoices'])] : [];
  return {
    email: claims.email,
    name: partner?.name ?? '',
    code: partner?.partner_code ?? '',
    seenAt: seen?.notices_seen_at ?? null,
    hide,
    sources: { invoices: invoices || [], inquiries: inquiries || [], machineRequests: machineRequests || [], changeRequests: changeRequests || [] },
  };
}
