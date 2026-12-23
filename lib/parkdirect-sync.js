// Store a parsed Park Direct 顧客リスト出力 (customer list export) in public.monthly_cars.
// Used by the admin upload (/admin/monthly) and by the automatic sync (/api/parkdirect/ingest).
// Each 契約者 row becomes or updates one Park Direct car, matched by its 申込番号. Park Direct cars that
// are stored but not in the file are reported, never changed. Then every 鈴江 car that a Park Direct car
// replaces is deleted (lib/monthly-moves.js) and a company contact without フリガナ gets an automatic reading (owner, 2026-12-20).
// Missing data then goes into the email to Park Direct, as after the daily check (owner, 2026-12-24).
import { parseCustomerList, planUpload, todayJst, WRITE_FIELDS } from './parkdirect-customers.js';
import { applyMoves } from './monthly-moves.js';
import { fillMissingKana } from './kana-auto.js';
import { findFaults, saveFaults, ACTIVE_LIST_FIELDS, UNKNOWN_REF } from './parkdirect-faults.js';
import { prepareMail } from './parkdirect-fault-mail.js';

/**
 * db: Supabase client with the secret key. text: the decoded CSV. actor: profile id or null (automatic).
 * Returns { error } with error 'header' | 'empty' | 'rows' (with problems) | 'save' (with message),
 * or { result, missingList }.
 */
export async function applyCustomerList(db, { text, fileName, actor = null, action = 'load_parkdirect_customers', now: when = new Date() }) {
  const { cars, noKana, contacts, problems, summary } = parseCustomerList(text, todayJst());
  if (problems.includes('header')) return { error: 'header' };
  if (problems.includes('empty')) return { error: 'empty' };
  if (problems.length) return { error: 'rows', problems };

  const { data: existing, error: readErr } = await db
    .from('monthly_cars')
    .select(['id', 'external_ref', ...WRITE_FIELDS].join(', '))
    .eq('source', 'parkdirect');
  if (readErr) return { error: 'save', message: readErr.message };

  const plan = planUpload(cars, existing);
  const now = when.toISOString();
  if (plan.inserts.length) {
    const rows = plan.inserts.map((c) => ({ ...c, updated_by: actor, status_changed_at: c.status === 'active' ? null : now }));
    const { error } = await db.from('monthly_cars').insert(rows);
    if (error) return { error: 'save', message: error.message };
  }
  for (const u of plan.updates) {
    const patch = { ...u.patch, updated_at: now, updated_by: actor, ...(u.statusChanged ? { status_changed_at: now } : {}) };
    const { error } = await db.from('monthly_cars').update(patch).eq('id', u.id);
    if (error) return { error: 'save', message: error.message };
  }
  // A Park Direct application approved in list 1 closes once its contract is in the list (owner, 2026-12-21).
  const refs = cars.map((c) => c.external_ref);
  if (refs.length) {
    const { error } = await db
      .from('monthly_requests')
      .update({ state: 'done', updated_at: now })
      .in('external_ref', refs)
      .in('state', ['open', 'queued', 'sent']);
    if (error && !/monthly_requests/.test(error.message)) return { error: 'save', message: error.message };
  }
  const moves = await applyMoves(db);
  if (moves.error) return { error: 'save', message: moves.error };
  const kana = await fillMissingKana(db, contacts);

  const { data: fresh, error: freshErr } = await db.from('monthly_cars').select('*').eq('source', 'parkdirect').eq('status', 'active');
  if (freshErr) return { error: 'save', message: freshErr.message };
  const onTab = (f) => ACTIVE_LIST_FIELDS.includes(f.field);
  const inFile = new Set(refs);
  const activeRefs = new Set(fresh.map((c) => c.external_ref));
  // This file may hold only some of the contracts, and says nothing about the 利用顧客 (customers) tab: only its own
  // fields of its own contracts are judged, the other open items stay.
  const saved = await saveFaults(
    db,
    findFaults(fresh, { inFile, noKana }).filter((f) => !onTab(f)),
    now,
    (f) => f.external_ref.startsWith(UNKNOWN_REF) || (activeRefs.has(f.external_ref) && (onTab(f) || !inFile.has(f.external_ref))),
  );
  if (saved.error) return { error: 'save', message: saved.error };
  const mail = await prepareMail(db, { now: when });

  const result = {
    file: fileName,
    contracts: summary.contracts,
    active: summary.active,
    added: plan.inserts.length,
    updated: plan.updates.length,
    statusChanged: plan.updates.filter((u) => u.statusChanged).length,
    unchanged: plan.unchanged,
    missing: plan.missing.length,
    suzueDeleted: moves.moved.length,
    kanaFilled: kana.filled ?? 0,
  };
  await db.from('audit_log').insert({ actor, action, entity: 'monthly_cars', entity_id: 'parkdirect', detail: { ...result, mail } });
  return {
    result,
    missingList: plan.missing.map((m) => ({ space: m.space_no || '', name: m.customer_name, status: m.status })),
  };
}
