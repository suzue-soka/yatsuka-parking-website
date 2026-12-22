'use server';

// Car forms of Times car share and 鈴江's own car. Used by /fleet (Times staff, their own account) and
// /admin/monthly/fleet (admin, any account). A car within the car park's limits is accepted when it is
// registered and can then be swapped in at any time, with no further approval (owner, 2026-12-22).
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { createAdminClient } from '@/lib/supabase/admin';
import { fleetActor } from '@/lib/fleet';
import { readVehicle, sizeCheck, flagContext, isRealModel, SIZE_FIELDS } from '@/lib/monthly-requests';
import { plateKey } from '@/lib/monthly-cars';
import { toKatakana, isKatakana } from '@/lib/kana-auto';

const go = (back, params) => redirect(`${back}?${new URLSearchParams(params)}`);
const done = (back) => {
  revalidatePath(back);
  revalidatePath('/admin/monthly');
};
const ids = (fd, k) => fd.getAll(k).map(Number).filter((n) => Number.isInteger(n) && n > 0);

/** 担当者名 and フリガナ (Times), 名義人 (鈴江). They are the Control Monitor name and kana of every car. */
export async function saveFleetContact(fd) {
  const who = await fleetActor(fd);
  const name = String(fd.get('contact_name') || '').normalize('NFKC').replace(/\s+/g, ' ').trim().slice(0, 40);
  const kana = toKatakana(String(fd.get('contact_kana') || '').normalize('NFKC').replace(/\s+/g, ' ').trim()).slice(0, 40);
  if (!name) go(who.back, { err: 'name' });
  if (!kana || !isKatakana(kana)) go(who.back, { err: 'kana' });
  const db = createAdminClient();
  const now = new Date().toISOString();
  const { error } = await db.from('fleet_accounts').update({ contact_name: name, contact_kana: kana, updated_at: now, updated_by: who.actor }).eq('id', who.accountId);
  if (error) go(who.back, { err: 'failed' });
  await db.from('monthly_cars').update({ customer_name: name, customer_kana: kana, updated_at: now, updated_by: who.actor }).eq('fleet_account_id', who.accountId).eq('status', 'active');
  await db.from('audit_log').insert({ actor: who.actor, action: 'fleet_contact', entity: 'fleet_account', entity_id: String(who.accountId), detail: { name, kana } });
  done(who.back);
  go(who.back, { ok: 'saved' });
}

/** Register a car. Returns { errors: { field: code } } to the form, which keeps what was typed. */
export async function addFleetVehicle(_prev, fd) {
  const who = await fleetActor(fd);
  const { vehicle, errors } = readVehicle((k) => fd.get(k));
  if (errors) return { errors };
  const db = createAdminClient();
  const { error } = await db.from('fleet_vehicles').insert({ ...vehicle, fleet_account_id: who.accountId });
  if (error) return error.code === '23505' ? { errors: { plate_number: 'dup' } } : { failed: true };
  // The next car with the same 車名 and 型式 is filled in with these sizes.
  if (isRealModel(vehicle.model_code)) {
    const sizes = Object.fromEntries(SIZE_FIELDS.map((f) => [f, vehicle[f]]));
    const { error: mErr } = await db.from('car_models').upsert({ make: vehicle.vehicle, model_code: vehicle.model_code, ...sizes, updated_at: new Date().toISOString() });
    if (mErr) console.error('car_models', mErr.message);
  }
  done(who.back);
  go(who.back, { ok: 'registered' });
}

/** Delete a registered car that is not in use. */
export async function deleteFleetVehicle(fd) {
  const who = await fleetActor(fd);
  const [id] = ids(fd, 'vehicle');
  if (!id) go(who.back, { err: 'changed' });
  const db = createAdminClient();
  const { count: used, error: uErr } = await db.from('monthly_cars').select('id', { count: 'exact', head: true }).eq('vehicle_id', id).eq('status', 'active');
  if (uErr) go(who.back, { err: 'failed' });
  if (used) go(who.back, { err: 'inUse' });
  const { error } = await db.from('fleet_vehicles').delete().eq('id', id).eq('fleet_account_id', who.accountId);
  if (error) go(who.back, { err: 'failed' });
  done(who.back);
  go(who.back, { ok: 'removed' });
}

/** The one button: the chosen active cars (out) and free places leave their place to the chosen registered cars (in). */
export async function swapFleetCars(fd) {
  const who = await fleetActor(fd);
  const out = ids(fd, 'out');
  const into = ids(fd, 'in');
  const free = Number(fd.get('free')) || 0;
  const db = createAdminClient();
  const [{ data: account }, { data: vehicles }, { activePlates }] = await Promise.all([
    db.from('fleet_accounts').select('contact_name, contact_kana').eq('id', who.accountId).maybeSingle(),
    db.from('fleet_vehicles').select('*').eq('fleet_account_id', who.accountId).in('id', into),
    flagContext(db),
  ]);
  if (!account?.contact_name || !account.contact_kana) go(who.back, { err: 'contact' });
  if (!into.length || vehicles?.length !== into.length) go(who.back, { err: 'changed' });
  for (const v of vehicles) {
    const { over, missing } = sizeCheck(v);
    if (over.length || missing.length) go(who.back, { err: 'size' });
    const other = activePlates.get(plateKey(v));
    if (other && !out.includes(other)) go(who.back, { err: 'duplicate' });
  }
  const { data: n, error } = await db.rpc('fleet_swap', { p_account: who.accountId, p_out: out, p_free: free, p_in: into, p_actor: who.actor });
  if (error) {
    console.error('fleet_swap', error.message);
    done(who.back);
    go(who.back, { err: 'changed' });
  }
  done(who.back);
  go(who.back, { ok: 'swapped', n });
}

/** An approval allows fewer cars from `day`: the cars that end then. */
export async function setFleetLeaving(fd) {
  const who = await fleetActor(fd);
  const { error } = await createAdminClient().rpc('fleet_set_leaving', { p_account: who.accountId, p_day: String(fd.get('day')), p_cars: ids(fd, 'car'), p_actor: who.actor });
  done(who.back);
  go(who.back, error ? { err: 'changed' } : { ok: 'leaving' });
}
