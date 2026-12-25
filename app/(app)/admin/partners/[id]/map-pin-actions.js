'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { requireAdmin } from '@/lib/admin-guard';
import { createAdminClient } from '@/lib/supabase/admin';
import { areaSpot } from '@/lib/map-tiles';

// Admin moves a shop's pin on the map by hand, or puts it back at the address (owner, 2026-12-25).
const UUID = /^[0-9a-f-]{36}$/;
const back = (id, params) => redirect(`/admin/partners/${id}?${new URLSearchParams(params)}#shop-map`);

async function load(fd) {
  await requireAdmin();
  const id = String(fd.get('id') || '');
  if (!UUID.test(id)) redirect('/admin/partners');
  return { id, admin: createAdminClient() };
}

function done(id, error) {
  if (error) back(id, { err: error.message.slice(0, 200) });
  revalidatePath(`/admin/partners/${id}`);
  back(id, { ok: 'saved' });
}

export async function saveMapPin(fd) {
  const { id, admin } = await load(fd);
  const point = { lat: Number(fd.get('lat')), lng: Number(fd.get('lng')) };
  // Only a point on the map area is kept
  if (!Number.isFinite(point.lat) || !Number.isFinite(point.lng) || !areaSpot(point)) back(id, { err: 'map position' });
  const { data: p, error: readErr } = await admin.from('partners').select('address').eq('id', id).single();
  if (readErr) back(id, { err: readErr.message.slice(0, 200) });
  const { error } = await admin
    .from('partners')
    .update({ map_pin: { ...point, address: p.address || '', at: new Date().toISOString() } })
    .eq('id', id);
  done(id, error);
}

export async function clearMapPin(fd) {
  const { id, admin } = await load(fd);
  const { error } = await admin.from('partners').update({ map_pin: null }).eq('id', id);
  done(id, error);
}
