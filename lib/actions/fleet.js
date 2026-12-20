'use server';

// Car forms of Times car share and 鈴江's own car (owner, 2026-12-21). Used by /fleet (Times staff, their own
// account) and /admin/monthly/fleet (admin, any account). Saving a car never changes the Control Monitor list
// directly: it creates a request in list 1 of /admin/monthly, which the site or the admin approves.
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { createAdminClient } from '@/lib/supabase/admin';
import { fleetActor } from '@/lib/fleet';
import { readVehicle, autoApprove, SIZE_FIELDS } from '@/lib/monthly-requests';
import { toKatakana, isKatakana } from '@/lib/kana-auto';

const go = (back, params) => redirect(`${back}?${new URLSearchParams(params)}`);
const done = (back) => {
  revalidatePath(back);
  revalidatePath('/admin/monthly');
};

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

/** Add a car to "My vehicles". It is not used anywhere until it is chosen for a space. */
export async function addFleetVehicle(fd) {
  const who = await fleetActor(fd);
  const r = readVehicle((k) => String(fd.get(k) ?? ''));
  if (r.error) go(who.back, { err: r.error });
  const { error } = await createAdminClient().from('fleet_vehicles').insert({ ...r.vehicle, fleet_account_id: who.accountId });
  if (error) go(who.back, { err: 'failed' });
  done(who.back);
  go(who.back, { ok: 'registered' });
}

/** Delete a saved car that is not in use and not in an open request. */
export async function deleteFleetVehicle(fd) {
  const who = await fleetActor(fd);
  const id = Number(fd.get('vehicle'));
  if (!Number.isInteger(id)) go(who.back, { err: 'vehicle' });
  const db = createAdminClient();
  const [{ count: used }, { count: open }] = await Promise.all([
    db.from('monthly_cars').select('id', { count: 'exact', head: true }).eq('vehicle_id', id).eq('status', 'active'),
    db.from('monthly_requests').select('id', { count: 'exact', head: true }).eq('vehicle_id', id).in('state', ['open', 'queued']),
  ]);
  if (used || open) go(who.back, { err: 'inUse' });
  const { error } = await db.from('fleet_vehicles').delete().eq('id', id).eq('fleet_account_id', who.accountId);
  if (error) go(who.back, { err: 'failed' });
  done(who.back);
  go(who.back, { ok: 'removed' });
}

/**
 * Put a saved car on a space: a new car (no `car`) or a change of the car of an active row (`car`). Creates a
 * request in list 1; with the approval switch on Automatic and no red flag it is applied at once.
 */
export async function requestFleetCar(fd) {
  const who = await fleetActor(fd);
  const vehicleId = Number(fd.get('vehicle'));
  const carId = fd.get('car') ? Number(fd.get('car')) : null;
  if (!Number.isInteger(vehicleId) || (carId !== null && !Number.isInteger(carId))) go(who.back, { err: 'vehicle' });
  const db = createAdminClient();
  const [{ data: v }, { data: account }] = await Promise.all([
    db.from('fleet_vehicles').select('*').eq('id', vehicleId).eq('fleet_account_id', who.accountId).maybeSingle(),
    db.from('fleet_accounts').select('id, kind').eq('id', who.accountId).maybeSingle(),
  ]);
  if (!v || !account) go(who.back, { err: 'vehicle' });
  if (carId !== null) {
    const { data: car } = await db.from('monthly_cars').select('id').eq('id', carId).eq('fleet_account_id', who.accountId).eq('status', 'active').maybeSingle();
    if (!car) go(who.back, { err: 'vehicle' });
    const { count } = await db.from('monthly_requests').select('id', { count: 'exact', head: true }).eq('car_id', carId).eq('state', 'open');
    if (count) go(who.back, { err: 'open' });
  }
  const sizes = Object.fromEntries(SIZE_FIELDS.map((f) => [f, v[f]]));
  const { data: req, error } = await db
    .from('monthly_requests')
    .insert({
      source: account.kind,
      kind: carId ? 'change' : 'new',
      car_id: carId,
      fleet_account_id: who.accountId,
      vehicle_id: v.id,
      vehicle: v.vehicle,
      plate_office: v.plate_office,
      plate_class: v.plate_class,
      plate_kana: v.plate_kana,
      plate_number: v.plate_number,
      ...sizes,
      created_by: who.actor,
    })
    .select('id')
    .single();
  if (error) go(who.back, { err: 'failed' });
  const auto = await autoApprove(db, req.id);
  done(who.back);
  go(who.back, { ok: auto === 'approved' ? 'sentAuto' : 'sentReq' });
}
