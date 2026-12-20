'use server';

// Admin settings of the fleet accounts (owner, 2026-12-21): the admin sets per contract how many active cars Times
// may have, the Control Monitor dates, and sends the login invitation only when the button is pressed.
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import { requireAdmin } from '@/lib/admin-guard';
import { createAdminClient } from '@/lib/supabase/admin';

const BACK = '/admin/monthly/fleet';
const go = (params) => redirect(`${BACK}?${new URLSearchParams(params)}`);
const str = (fd, k, max) => String(fd.get(k) || '').normalize('NFKC').replace(/\s+/g, ' ').trim().slice(0, max) || null;
const date = (fd, k) => (/^\d{4}-\d{2}-\d{2}$/.test(String(fd.get(k) || '')) ? String(fd.get(k)) : null);

export async function createFleetAccount(fd) {
  const { claims } = await requireAdmin();
  const kind = fd.get('kind') === 'sze' ? 'sze' : 'times';
  const name = kind === 'sze' ? '株式会社鈴江' : 'タイムズ カーシェア';
  const { error } = await createAdminClient()
    .from('fleet_accounts')
    .insert({ kind, name, max_active: kind === 'sze' ? 1 : 2, updated_by: claims.sub });
  if (error) go({ err: 'failed' });
  revalidatePath(BACK);
  go({ ok: 'created' });
}

export async function saveFleetSettings(fd) {
  const { claims } = await requireAdmin();
  const id = Number(fd.get('account'));
  const max = Number(fd.get('max_active'));
  if (!Number.isInteger(id) || !Number.isInteger(max) || max < 0 || max > 8) go({ err: 'failed' });
  const email = str(fd, 'email', 200)?.toLowerCase() || null;
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) go({ err: 'failed' });
  const db = createAdminClient();
  const patch = {
    name: str(fd, 'name', 60) || '—',
    max_active: max,
    start_date: date(fd, 'start_date'),
    cancel_date: date(fd, 'cancel_date'),
    postal_code: str(fd, 'postal_code', 10),
    address: str(fd, 'address', 120),
    phone: str(fd, 'phone', 20),
    email,
    updated_at: new Date().toISOString(),
    updated_by: claims.sub,
  };
  const { error } = await db.from('fleet_accounts').update(patch).eq('id', id);
  if (error) go({ err: 'failed' });
  // The account's dates and contact details are the Control Monitor values of every car it has.
  await db
    .from('monthly_cars')
    .update({ start_date: patch.start_date, cancel_date: patch.cancel_date, postal_code: patch.postal_code, address: patch.address, phone: patch.phone })
    .eq('fleet_account_id', id)
    .eq('status', 'active');
  await db.from('audit_log').insert({ actor: claims.sub, action: 'fleet_settings', entity: 'fleet_account', entity_id: String(id), detail: patch });
  revalidatePath(BACK);
  revalidatePath('/admin/monthly');
  go({ ok: 'saved' });
}

// Sends an email to the account's login address. Only on this button (never automatically).
export async function inviteFleet(fd) {
  const { claims } = await requireAdmin();
  const id = Number(fd.get('account'));
  const db = createAdminClient();
  const { data: a } = await db.from('fleet_accounts').select('id, kind, email').eq('id', id).maybeSingle();
  if (!a?.email || a.kind !== 'times') go({ err: 'failed' });
  const h = await headers();
  const origin = `${h.get('x-forwarded-proto') || 'https'}://${h.get('x-forwarded-host') || h.get('host')}`;
  const { data, error } = await db.auth.admin.inviteUserByEmail(a.email, { redirectTo: `${origin}/auth/callback?next=password` });
  if (error) go({ err: 'failed' });
  const { data: linked, error: lErr } = await db.rpc('link_fleet_account', { p_user: data.user.id, p_fleet: a.id, p_actor: claims.sub });
  if (lErr || linked !== 'ok') go({ err: 'failed' });
  revalidatePath(BACK);
  go({ ok: 'invited' });
}
