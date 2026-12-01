'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { createClient, getClaims } from '@/lib/supabase/server';
import { requireAdmin } from '@/lib/admin-guard';
import { STATUSES } from '@/lib/monthly-cars';
import { decodeReport } from '@/lib/parkingweb';
import { parseSpaceStatus } from '@/lib/parkdirect';
import { getAppLang } from '@/lib/app-lang';
import { parkDirectText } from '@/lib/content/parkdirect';

const MAX_BYTES = 1024 * 1024;

// Only a verified administrator. Returns { claims } or { error }.
async function admin(E) {
  const supabase = await createClient();
  const claims = await getClaims(supabase);
  if (!claims || claims.aal !== 'aal2') return { error: E.relogin };
  const { data: profile } = await supabase.from('profiles').select('role').eq('id', claims.sub).single();
  if (profile?.role !== 'admin') return { error: E.forbidden };
  return { claims };
}

// Read the space status file and show what it holds. Nothing is stored.
export async function readSpaceFile(prevState, formData) {
  const E = parkDirectText(await getAppLang()).errors;
  const who = await admin(E);
  if (who.error) return { error: who.error };

  const file = formData.get('file');
  if (!file || typeof file === 'string' || file.size === 0) return { error: E.noFile };
  if (file.size > MAX_BYTES) return { error: E.tooBig };
  const { summary, problems } = parseSpaceStatus(decodeReport(Buffer.from(await file.arrayBuffer())));
  if (problems.includes('header')) return { error: E.header };
  if (problems.includes('empty')) return { error: E.empty };
  if (problems.length) return { error: E.rows(problems.slice(0, 20).map((p) => p.replace(/^(row|duplicate):/, '')).join('、')) };

  return { ok: true, fileName: file.name, summary };
}

const to = (params) => redirect(`/admin/monthly?${new URLSearchParams(params)}`);

// Mark a car active, moved to Park Direct or cancelled. Cancelling a 鈴江 car shows the reminder that
// one space held in Park Direct can be released (owner, 2026-12-01).
export async function setCarStatus(fd) {
  const { supabase } = await requireAdmin();
  const id = Number(fd.get('id'));
  const status = String(fd.get('status') || '');
  if (!Number.isInteger(id) || !STATUSES.includes(status)) to({ err: 'status' });
  const { error } = await supabase.rpc('set_monthly_car_status', { p_id: id, p_status: status });
  if (error) to({ err: error.message.slice(0, 200) });
  revalidatePath('/admin/monthly');
  to(status === 'cancelled' && fd.get('source') === 'suzue' ? { ok: 'release' } : { ok: 'status' });
}

// Put the number of active cars into the full-sign panel's monthly contracts.
export async function applyCount() {
  const { supabase } = await requireAdmin();
  const { data, error } = await supabase.rpc('apply_monthly_cars_count');
  if (error) to({ err: error.message.slice(0, 200) });
  revalidatePath('/admin');
  revalidatePath('/admin/monthly');
  to({ ok: 'applied', n: String(data) });
}
