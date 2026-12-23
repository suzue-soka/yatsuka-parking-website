// Store a parsed Park Direct 顧客リスト出力 (customer list export) in public.monthly_cars.
// Used by the admin upload (/admin/monthly) and by the automatic sync (/api/parkdirect/ingest).
// Each 契約者 row becomes or updates one Park Direct car, matched by its 申込番号. Park Direct cars that
// are stored but not in the file are reported, never changed. Then every 鈴江 car that a Park Direct car
// replaces is deleted (lib/monthly-moves.js) and missing フリガナ get an automatic reading (owner, 2026-12-20).
import { parseCustomerList, planUpload, todayJst, WRITE_FIELDS } from '@/lib/parkdirect-customers';
import { applyMoves } from '@/lib/monthly-moves';
import { fillMissingKana } from '@/lib/kana-auto';

/**
 * db: Supabase client with the secret key. text: the decoded CSV. actor: profile id or null (automatic).
 * Returns { error } with error 'header' | 'empty' | 'rows' (with problems) | 'save' (with message),
 * or { result, missingList }.
 */
export async function applyCustomerList(db, { text, fileName, actor = null, action = 'load_parkdirect_customers' }) {
  const { cars, noKana, problems, summary } = parseCustomerList(text, todayJst());
  if (problems.includes('header')) return { error: 'header' };
  if (problems.includes('empty')) return { error: 'empty' };
  if (problems.length) return { error: 'rows', problems };

  const { data: existing, error: readErr } = await db
    .from('monthly_cars')
    .select(['id', 'external_ref', ...WRITE_FIELDS].join(', '))
    .eq('source', 'parkdirect');
  if (readErr) return { error: 'save', message: readErr.message };

  const plan = planUpload(cars, existing);
  const now = new Date().toISOString();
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
  const kana = await fillMissingKana(db, noKana);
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
  await db.from('audit_log').insert({ actor, action, entity: 'monthly_cars', entity_id: 'parkdirect', detail: result });
  return {
    result,
    missingList: plan.missing.map((m) => ({ space: m.space_no || '', name: m.customer_name, status: m.status })),
  };
}
