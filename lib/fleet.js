// Fleet accounts: Times car share and 鈴江's own car (owner, 2026-12-21). Not a 'use server' file.
// Times staff log in through the same login page as shops (role 'fleet') and land on /fleet; the admin sees
// every account on /admin/monthly/fleet. Data is read and written with the secret key, always for one account.
import { redirect } from 'next/navigation';
import { createClient, getClaims } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { isPartnerVerified } from '@/lib/login-verified';
import { approvalOn, reduction } from '@/lib/monthly-requests';
import { jstToday } from '@/lib/dates';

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

/** Who is signed in: { admin: true, actor } or the fleet user with their one accountId; null for anyone else. */
export async function fleetUser() {
  const supabase = await createClient();
  const claims = await getClaims(supabase);
  if (!claims) return null;
  const { data: profile } = await supabase.from('profiles').select('role, fleet_account_id').eq('id', claims.sub).single();
  if (profile?.role === 'admin' && claims.aal === 'aal2') return { admin: true, actor: claims.sub };
  if (profile?.role === 'fleet' && profile.fleet_account_id && isPartnerVerified(claims)) {
    return { admin: false, actor: claims.sub, accountId: profile.fleet_account_id };
  }
  return null;
}

/** Who is acting on a fleet form: the fleet user for their own account, or an admin for any account. */
export async function fleetActor(fd) {
  const user = await fleetUser();
  if (!user) redirect('/login');
  if (!user.admin) return { ...user, back: '/fleet' };
  const id = Number(fd.get('account'));
  if (!Number.isInteger(id) || id <= 0) redirect('/admin/monthly/fleet');
  return { ...user, accountId: id, back: '/admin/monthly/fleet' };
}

/** Everything a car page shows for one account. */
export async function fleetData(accountId, db = createAdminClient()) {
  const [{ data: account }, { data: cars }, { data: vehicles }, { data: approvals }, { data: models }] = await Promise.all([
    db.from('fleet_accounts').select('*').eq('id', accountId).maybeSingle(),
    db.from('monthly_cars').select('*').eq('fleet_account_id', accountId).eq('status', 'active').order('pass_no'),
    db.from('fleet_vehicles').select('*').eq('fleet_account_id', accountId).order('created_at', { ascending: false }),
    db.from('fleet_approvals').select('*').eq('fleet_account_id', accountId).order('starts_on', { ascending: false }),
    db.from('car_models').select('make, model_code, length_mm, width_mm, height_mm, weight_kg'),
  ]);
  const today = jstToday();
  const list = approvals || [];
  const active = cars || [];
  const current = approvalOn(list, today);
  return {
    account,
    cars: active,
    vehicles: vehicles || [],
    approvals: list,
    models: models || [],
    current,
    // Same rule as private.fleet_limit in the database: 鈴江's own car has no contract, always 1.
    limit: account?.kind === 'sze' ? 1 : current?.cars ?? 0,
    fewer: account?.kind === 'sze' ? null : reduction(list, today, active.length),
  };
}
