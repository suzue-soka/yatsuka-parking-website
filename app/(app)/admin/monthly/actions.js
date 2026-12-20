'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { createClient, getClaims } from '@/lib/supabase/server';
import { requireAdmin } from '@/lib/admin-guard';
import { STATUSES } from '@/lib/monthly-cars';
import { toKatakana, isKatakana } from '@/lib/kana-auto';
import { decodeReport } from '@/lib/parkingweb';
import { parseSpaceStatus } from '@/lib/parkdirect';
import { applyCustomerList } from '@/lib/parkdirect-sync';
import { createAdminClient } from '@/lib/supabase/admin';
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

// Load Park Direct's 顧客リスト出力 (customer list export) into the monthly cars list (owner, 2026-12-01).
// Each 契約者 row becomes or updates one Park Direct car, matched by its 申込番号. Park Direct cars that
// are stored but not in the file are reported, never changed. The file itself is not stored.
export async function loadCustomerList(prevState, formData) {
  const E = parkDirectText(await getAppLang()).customers.errors;
  const who = await admin(E);
  if (who.error) return { error: who.error };

  const file = formData.get('file');
  if (!file || typeof file === 'string' || file.size === 0) return { error: E.noFile };
  if (file.size > MAX_BYTES * 4) return { error: E.tooBig };
  const text = decodeReport(Buffer.from(await file.arrayBuffer()));
  const r = await applyCustomerList(createAdminClient(), { text, fileName: file.name, actor: who.claims.sub });
  if (r.error === 'header') return { error: E.header };
  if (r.error === 'empty') return { error: E.empty };
  if (r.error === 'rows') return { error: E.rows(r.problems.slice(0, 20).map((p) => p.replace(/^(row|duplicate):/, '')).join('、')) };
  if (r.error) return { error: E.save(r.message) };
  revalidatePath('/admin'); // the full-sign panel's monthly contracts follow the list (database trigger)
  revalidatePath('/admin/monthly');

  return { ok: true, ...r.result, missingList: r.missingList };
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
  revalidatePath('/admin'); // the full-sign panel's monthly contracts follow the list (database trigger)
  revalidatePath('/admin/monthly');
  to(status === 'cancelled' && fd.get('source') === 'suzue' ? { ok: 'release' } : { ok: 'status' });
}

// Correct a Park Direct car's フリガナ (owner, 2026-12-20): hiragana is turned into katakana; the
// database accepts full-width katakana, ー, ・ and spaces only.
export async function setCarKana(fd) {
  const { supabase } = await requireAdmin();
  const id = Number(fd.get('id'));
  const kana = toKatakana(String(fd.get('kana') || '').normalize('NFKC').replace(/\s+/g, ' ').trim());
  if (!Number.isInteger(id) || (kana && !isKatakana(kana))) to({ err: 'kana' });
  const { error } = await supabase.rpc('set_monthly_car_kana', { p_id: id, p_kana: kana });
  if (error) to({ err: /katakana/.test(error.message) ? 'kana' : error.message.slice(0, 200) });
  revalidatePath('/admin/monthly');
  to({ ok: 'kana' });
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
