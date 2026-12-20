// Fleet accounts: Times car share and 鈴江's own car (owner, 2026-12-21). Not a 'use server' file.
// Times staff log in through the same login page as shops (role 'fleet') and land on /fleet; the admin sees
// every account on /admin/monthly/fleet. Data is read and written with the secret key, always for one account.
import { redirect } from 'next/navigation';
import { createClient, getClaims } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { isPartnerVerified } from '@/lib/login-verified';

/** The signed-in fleet user's account id, or a redirect to the login. */
export async function requireFleet(next = '/fleet') {
  const supabase = await createClient();
  const claims = await getClaims(supabase);
  if (!claims) redirect(`/login?next=${encodeURIComponent(next)}`);
  const { data: profile } = await supabase.from('profiles').select('role, fleet_account_id').eq('id', claims.sub).single();
  if (profile?.role === 'admin') redirect('/admin/monthly/fleet');
  if (profile?.role !== 'fleet' || !profile.fleet_account_id) redirect('/portal');
  if (!isPartnerVerified(claims)) redirect(`/login/mfa?next=${encodeURIComponent(next)}`);
  return { claims, accountId: profile.fleet_account_id };
}

/** Who is acting on a fleet form: the fleet user for their own account, or an admin for any account. */
export async function fleetActor(fd) {
  const supabase = await createClient();
  const claims = await getClaims(supabase);
  if (!claims) redirect('/login');
  const { data: profile } = await supabase.from('profiles').select('role, fleet_account_id').eq('id', claims.sub).single();
  if (profile?.role === 'admin' && claims.aal === 'aal2') {
    const id = Number(fd.get('account'));
    if (!Number.isInteger(id) || id <= 0) redirect('/admin/monthly/fleet');
    return { admin: true, actor: claims.sub, accountId: id, back: '/admin/monthly/fleet' };
  }
  if (profile?.role === 'fleet' && profile.fleet_account_id && isPartnerVerified(claims)) {
    return { admin: false, actor: claims.sub, accountId: profile.fleet_account_id, back: '/fleet' };
  }
  redirect('/login');
}

/** Everything a car page shows for one account. */
export async function fleetData(accountId, db = createAdminClient()) {
  const [{ data: account }, { data: cars }, { data: vehicles }, { data: requests }] = await Promise.all([
    db.from('fleet_accounts').select('*').eq('id', accountId).maybeSingle(),
    db.from('monthly_cars').select('*').eq('fleet_account_id', accountId).eq('status', 'active').order('pass_no'),
    db.from('fleet_vehicles').select('*').eq('fleet_account_id', accountId).order('created_at', { ascending: false }),
    db.from('monthly_requests').select('*').eq('fleet_account_id', accountId).eq('state', 'open').order('created_at'),
  ]);
  return { account, cars: cars || [], vehicles: vehicles || [], requests: requests || [] };
}
