'use server';

// Admin settings of the fleet accounts (owner, 2026-12-21): the Control Monitor dates, the approvals of the Times contract
// (they set how many cars may be active, 2026-12-22), and the login invitation, sent only when the button is pressed.
import { redirect } from 'next/navigation';
import { normalizePostcode } from '@/lib/postcode';
import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import { randomUUID } from 'node:crypto';
import { requireAdmin } from '@/lib/admin-guard';
import { createAdminClient } from '@/lib/supabase/admin';
import { readDoc } from '@/lib/application-form';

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
    .insert({ kind, name, updated_by: claims.sub });
  if (error) go({ err: 'failed' });
  revalidatePath(BACK);
  go({ ok: 'created' });
}

export async function saveFleetSettings(fd) {
  const { claims } = await requireAdmin();
  const id = Number(fd.get('account'));
  if (!Number.isInteger(id)) go({ err: 'failed' });
  const email = str(fd, 'email', 200)?.toLowerCase() || null;
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) go({ err: 'failed' });
  const db = createAdminClient();
  const patch = {
    name: str(fd, 'name', 60) || '—',
    start_date: date(fd, 'start_date'),
    cancel_date: date(fd, 'cancel_date'),
    postal_code: normalizePostcode(str(fd, 'postal_code', 10)),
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

/** Saves the signed contract in the private bucket: its path, or null when no file was chosen. */
async function saveContract(db, fd) {
  const doc = await readDoc(fd);
  if (!doc) return null;
  if (doc.error || doc.kind.ext !== 'pdf') go({ err: 'pdf' });
  const path = `${randomUUID()}.pdf`;
  const { error } = await db.storage.from('fleet-contracts').upload(path, doc.bytes, { contentType: doc.kind.type, upsert: false });
  if (error) go({ err: 'failed' });
  return path;
}

const logApproval = (db, actor, action, id, detail) => db.from('audit_log').insert({ actor, action, entity: 'fleet_approval', entity_id: String(id), detail });

export async function addFleetApproval(fd) {
  const { claims } = await requireAdmin();
  const row = { fleet_account_id: Number(fd.get('account')), approved_on: date(fd, 'approved_on'), starts_on: date(fd, 'starts_on'), cars: Number(fd.get('cars')) };
  if (!fd.get('cars') || !row.approved_on || !row.starts_on || !Number.isInteger(row.cars) || row.cars < 0 || row.cars > 8) go({ err: 'approval' });
  const db = createAdminClient();
  const { count } = await db.from('fleet_approvals').select('id', { count: 'exact', head: true }).eq('fleet_account_id', row.fleet_account_id).eq('starts_on', row.starts_on);
  if (count) go({ err: 'sameStart' });
  const pdf_path = await saveContract(db, fd);
  const { data, error } = await db.from('fleet_approvals').insert({ ...row, pdf_path, created_by: claims.sub }).select('id').single();
  if (error) go({ err: 'failed' });
  await logApproval(db, claims.sub, 'fleet_approval_add', data.id, { ...row, pdf: Boolean(pdf_path) });
  revalidatePath(BACK);
  go({ ok: 'approval' });
}

/** The signed contract may come later than the approval. */
export async function attachFleetContract(fd) {
  const { claims } = await requireAdmin();
  const id = Number(fd.get('approval'));
  const db = createAdminClient();
  const pdf_path = await saveContract(db, fd);
  if (!pdf_path) go({ err: 'pdf' });
  const { error } = await db.from('fleet_approvals').update({ pdf_path }).eq('id', id).is('pdf_path', null);
  if (error) go({ err: 'failed' });
  await logApproval(db, claims.sub, 'fleet_approval_pdf', id, {});
  revalidatePath(BACK);
  go({ ok: 'approval' });
}

/** For an approval entered by mistake. Cars chosen to end on its first day stay. */
export async function deleteFleetApproval(fd) {
  const { claims } = await requireAdmin();
  const db = createAdminClient();
  const { data: a, error } = await db.from('fleet_approvals').delete().eq('id', Number(fd.get('approval'))).select('*').maybeSingle();
  if (error || !a) go({ err: 'failed' });
  await db.from('monthly_cars').update({ leave_on: null }).eq('fleet_account_id', a.fleet_account_id).eq('status', 'active').eq('leave_on', a.starts_on);
  if (a.pdf_path) await db.storage.from('fleet-contracts').remove([a.pdf_path]);
  await logApproval(db, claims.sub, 'fleet_approval_delete', a.id, a);
  revalidatePath(BACK);
  go({ ok: 'approvalDeleted' });
}
