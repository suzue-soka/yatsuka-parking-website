'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { createClient, getClaims } from '@/lib/supabase/server';
import { requireAdmin } from '@/lib/admin-guard';
import { flagContext, requestFlags, isClean } from '@/lib/monthly-requests';
import { toKatakana, isKatakana } from '@/lib/kana-auto';
import { decodeReport } from '@/lib/parkingweb';
import { parseSpaceStatus } from '@/lib/parkdirect';
import { applyCustomerList } from '@/lib/parkdirect-sync';
import { createAdminClient } from '@/lib/supabase/admin';
import { getAppLang } from '@/lib/app-lang';
import { parkDirectText } from '@/lib/content/parkdirect';
import { sendFaultMail } from '@/lib/parkdirect-fault-mail';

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

// Approval switch of list 1: Manual (default) or Automatic; the database logs who and when (owner, 2026-12-21).
export async function setApprovalMode(fd) {
  const { supabase } = await requireAdmin();
  const mode = fd.get('mode') === 'auto' ? 'auto' : 'manual';
  const { error } = await supabase.rpc('set_monthly_approval_mode', { p_mode: mode });
  if (error) to({ err: error.message.slice(0, 200) });
  revalidatePath('/admin/monthly');
  to({ ok: 'mode' });
}

// "Send approval" on a request in list 1. Refused while the request has a red flag (checked again here).
export async function approveRequest(fd) {
  const { claims } = await requireAdmin();
  const id = Number(fd.get('id'));
  if (!Number.isInteger(id)) to({ err: 'request' });
  const db = createAdminClient();
  const { data: r } = await db.from('monthly_requests').select('*').eq('id', id).maybeSingle();
  if (!r || r.state !== 'open') to({ err: 'request' });
  const ctx = await flagContext(db);
  if (!isClean(requestFlags(r, ctx))) to({ err: 'flagged' });
  const { error } = await db.rpc('monthly_request_apply', { p_id: id, p_actor: claims.sub });
  if (error) to({ err: error.message.slice(0, 200) });
  revalidatePath('/admin');
  revalidatePath('/admin/monthly');
  to({ ok: 'approved' });
}

// Correct a Park Direct car's フリガナ (owner, 2026-12-20): hiragana is turned into katakana; the
// database accepts full-width katakana, ー, ・ and spaces only.
export async function setCarKana(fd) {
  const { supabase } = await requireAdmin();
  const id = Number(fd.get('id'));
  const kana = toKatakana(String(fd.get('kana') || '').normalize('NFKC').replace(/\s+/g, ' ').trim());
  if (!Number.isInteger(id) || (kana && !isKatakana(kana))) to({ err: 'kana', tab: 'incomplete' });
  const { error } = await supabase.rpc('set_monthly_car_kana', { p_id: id, p_kana: kana });
  if (error) to({ err: /katakana/.test(error.message) ? 'kana' : error.message.slice(0, 200), tab: 'incomplete' });
  revalidatePath('/admin/monthly');
  to({ ok: 'kana', tab: 'incomplete' });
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

// Daily Park Direct check (owner, 2026-12-23): the email to Park Direct, its switch, the trial mode, "Run now".
const inc = (params) => to({ tab: 'incomplete', ...params });

export async function sendPdFaultMail(fd) {
  const { claims } = await requireAdmin();
  const id = Number(fd.get('id'));
  if (!Number.isInteger(id)) inc({ err: 'pdMail' });
  const db = createAdminClient();
  const r = await sendFaultMail(db, id, claims.sub);
  await db.from('audit_log').insert({ actor: claims.sub, action: 'send_parkdirect_fault_mail', entity: 'parkdirect_fault_mails', entity_id: String(id), detail: r });
  revalidatePath('/admin/monthly');
  if (r.error === 'allCorrected') inc({ ok: 'pdMailNone' });
  if (r.error) inc({ err: r.error === 'send' ? 'pdMailSend' : 'pdMail' });
  inc({ ok: 'pdMailSent' });
}

export async function discardPdFaultMail(fd) {
  const { claims } = await requireAdmin();
  const id = Number(fd.get('id'));
  if (!Number.isInteger(id)) inc({ err: 'pdMail' });
  const db = createAdminClient();
  await db.from('parkdirect_fault_mails').update({ state: 'discarded', decided_by: claims.sub, decided_at: new Date().toISOString() }).eq('id', id).eq('state', 'draft');
  revalidatePath('/admin/monthly');
  inc({ ok: 'pdMailDiscarded' });
}

export async function setPdMailMode(fd) {
  const { claims } = await requireAdmin();
  const mode = fd.get('mode') === 'auto' ? 'auto' : 'manual';
  const db = createAdminClient();
  const { error } = await db.from('monthly_settings').update({ pd_mail_mode: mode, pd_mail_mode_changed_at: new Date().toISOString(), pd_mail_mode_changed_by: claims.sub }).eq('id', 1);
  if (error) inc({ err: error.message.slice(0, 200) });
  await db.from('audit_log').insert({ actor: claims.sub, action: 'set_parkdirect_mail_mode', entity: 'monthly_settings', entity_id: '1', detail: { mode } });
  revalidatePath('/admin/monthly');
  inc({ ok: 'pdMode' });
}

export async function setPdDryRun(fd) {
  const { claims } = await requireAdmin();
  const dry = fd.get('dry') === '1';
  const db = createAdminClient();
  const { error } = await db.from('monthly_settings').update({ pd_dry_run: dry, pd_dry_run_changed_at: new Date().toISOString(), pd_dry_run_changed_by: claims.sub }).eq('id', 1);
  if (error) inc({ err: error.message.slice(0, 200) });
  await db.from('audit_log').insert({ actor: claims.sub, action: 'set_parkdirect_dry_run', entity: 'monthly_settings', entity_id: '1', detail: { dry } });
  revalidatePath('/admin/monthly');
  inc({ ok: 'pdDry' });
}

export async function requestPdRun() {
  const { claims } = await requireAdmin();
  const db = createAdminClient();
  const { error } = await db.from('monthly_settings').update({ pd_run_requested_at: new Date().toISOString() }).eq('id', 1);
  if (error) inc({ err: error.message.slice(0, 200) });
  await db.from('audit_log').insert({ actor: claims.sub, action: 'request_parkdirect_run', entity: 'monthly_settings', entity_id: '1', detail: {} });
  revalidatePath('/admin/monthly');
  inc({ ok: 'pdRun' });
}
