// Import of one ParkingWeb 「掛売割引利用明細」 CSV, shared by the admin upload (/admin/import)
// and the automatic download (/api/parkingweb/ingest). Server-only: uses the admin client.
import { createHash } from 'node:crypto';
import { parseReport, decodeReport } from '@/lib/parkingweb';
import { draftAfterImport } from '@/lib/billing';
import { revalidateHome } from '@/lib/partner-logos';

export const MAX_BYTES = 5 * 1024 * 1024;

/**
 * bytes: Buffer of the file as downloaded. actor: admin user id, or null for the automatic job.
 * source: 'upload' | 'auto' (recorded in the audit log). skipSameFile: when true, a file identical
 * to one already imported successfully is not stored or imported again (the automatic job downloads the
 * same period many times a day).
 * Returns { ok: true, ... } or { error: code, message?, problems? }.
 * Error codes: 'tooBig', 'storage', 'blocked', 'start', 'failed'.
 */
export async function importParkingWebFile(admin, { bytes, fileName, actor = null, source, origin, skipSameFile = false }) {
  if (bytes.length > MAX_BYTES) return { error: 'tooBig' };
  const sha256 = createHash('sha256').update(bytes).digest('hex');

  if (skipSameFile) {
    const { data: same } = await admin
      .from('import_runs')
      .select('id')
      .eq('status', 'ok')
      .eq('file_sha256', sha256)
      .order('id', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (same) return { ok: true, unchanged: true, sameAsRun: same.id };
  }

  const report = parseReport(decodeReport(bytes));

  // Keep the original file (private storage, never overwritten).
  const month = report.period?.from?.slice(0, 7) || 'unknown';
  const path = `${month}/${new Date().toISOString().replace(/[:.]/g, '-')}-${sha256.slice(0, 12)}.csv`;
  const { error: upErr } = await admin.storage.from('parkingweb').upload(path, bytes, { contentType: 'text/csv', upsert: false });
  if (upErr) return { error: 'storage', message: upErr.message };

  // Unknown 店No. are reported (their rows are stored but not billed until mapped).
  // Loaner machines (owner, 2026-12-02) are known too: their rows are billed to the store that had the loaner.
  const { data: stores } = await admin.from('store_numbers').select('store_no');
  const { data: loaners } = await admin.from('loaner_machines').select('store_no, store_no2');
  const known = new Set([...(stores || []), ...(loaners || [])].flatMap((s) => [s.store_no, s.store_no2]).filter(Boolean));
  const unknown = [...new Set(report.rows.map((r) => r.storeNo).filter((n) => !known.has(n)))].sort((a, b) => a - b);

  const base = {
    period_from: report.period?.from ?? null,
    period_to: report.period?.to ?? null,
    file_sha256: sha256,
    file_path: path,
    rows_in_file: report.rows.length,
    file_total_count: report.total?.count ?? null,
    file_total_yen: report.total?.amount ?? null,
  };

  // Blocking problems: nothing is imported, the run is recorded for review.
  if (report.problems.length) {
    await admin.from('import_runs').insert({ ...base, status: 'blocked', finished_at: new Date().toISOString(), message: report.problems.slice(0, 10).join(' / ') });
    return { error: 'blocked', problems: report.problems.slice(0, 20) };
  }

  const { data: run, error: runErr } = await admin.from('import_runs').insert({ ...base, status: 'running' }).select('id').single();
  if (runErr) return { error: 'start', message: runErr.message };

  // Count-based import: only rows not already stored are added.
  const { data: result, error: impErr } = await admin.rpc('import_validations', { p_run_id: run.id, p_rows: report.rows });
  if (impErr) {
    await admin.from('import_runs').update({ status: 'failed', finished_at: new Date().toISOString(), message: impErr.message }).eq('id', run.id);
    return { error: 'failed', message: impErr.message };
  }
  const { added, already_present } = result?.[0] || { added: 0, already_present: 0 };
  const message = unknown.length ? `未登録の店No.：${unknown.join('、')}（請求対象外）` : null;
  await admin.from('import_runs').update({ status: 'ok', finished_at: new Date().toISOString(), rows_added: added, rows_already_present: already_present, message }).eq('id', run.id);
  await admin.from('audit_log').insert({ actor, action: 'import_parkingweb', entity: 'import_run', entity_id: String(run.id), detail: { file: fileName, sha256, added, already_present, source } });

  // 承認済み (approved) shops whose Btn. ID shows up in the data become 利用中 (in service) from the day of
  // their first discount (owner, 2026-12-09). Does nothing until the SQL of 2026-12-09 is run.
  let activated = [];
  try {
    const { data: act, error: actErr } = await admin.rpc('activate_partners_from_usage');
    if (actErr) console.error('activate_partners_from_usage', actErr.message);
    activated = act || [];
    if (activated.length) revalidateHome();
  } catch (e) {
    console.error('activate_partners_from_usage', e);
  }

  // Monthly invoices: drafts for the previous month once the data reaches its last day.
  let billing = null;
  try {
    billing = await draftAfterImport(admin, { runId: run.id, periodTo: report.period?.to, origin });
  } catch (e) {
    billing = { status: 'error', error: e.message };
  }

  return {
    ok: true,
    runId: run.id,
    billing,
    activated: activated.length,
    period: report.period,
    rows: report.rows.length,
    totalCount: report.total?.count,
    totalYen: report.total?.amount,
    added,
    alreadyPresent: already_present,
    unknown,
  };
}
