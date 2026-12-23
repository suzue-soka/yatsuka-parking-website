// Daily Park Direct check (owner, 2026-12-23 "+++"): every day at 06:00 JST the office PC reads Park Direct's
// 利用顧客 (customers) tab and downloads one 顧客リスト出力 (customer list export) with 申込 ticked.
// - The tab decides who is an active contract (61 on 2026-12-23: 33 new + 28 switched from 鈴江).
// - The export fills the rest: フリガナ, address, phone, 契約番号. Switched customers are in it only as 申込者
//   rows, without contract dates; the tab gives those dates.
// - A contract that is no longer in the export (older than its 12 months) keeps the data already stored.
// - Nothing is ever cancelled or removed because it is missing from the tab: a cancellation comes only from
//   the export's 解約日, as before. A tab read that is empty or shorter than the total the tab shows stops the
//   whole run, so a failed or partial read cannot change the list or the full-sign panel.
// - A space, plate or date the tab lacks is asked from Park Direct, also when the export has it (owner, 2026-12-24).
// - A file that cannot be trusted stops the run and admin@ is told: a column gone, dates written another way, or no
//   contract rows (owner, 2026-12-24).
// - Park Direct's data replaces ours on every run, also when Park Direct has emptied a field (owner, 2026-12-23).
import { parseCustomerList, planUpload, todayJst, WRITE_FIELDS } from './parkdirect-customers.js';
import { parsePlate, plateKey } from './monthly-cars.js';
import { isoDate } from './parkdirect-customers.js';
import { applyMoves } from './monthly-moves.js';
import { fillMissingKana } from './kana-auto.js';
import { findFaults, saveFaults, UNKNOWN_REF } from './parkdirect-faults.js';
import { prepareMail } from './parkdirect-fault-mail.js';

const toHalf = (s) => String(s ?? '').replace(/[！-～]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0)).replace(/　/g, ' ');
const clean = (s) => toHalf(s).replace(/\s+/g, ' ').trim();
const spaceOf = (s) => {
  const d = clean(s).match(/\d+/)?.[0];
  return d ? String(Number(d)) : null;
};

/**
 * Rows of the 利用顧客 tab as the PC sends them (scripts/parkdirect-sync/park-direct-site.mjs):
 * { status, space, spaceId (区画管理番号 K…), plate, start, end, originalStart, cancel (解約予定日) }.
 * Returns { rows: [{ space, spaceId, plate: {office,cls,kana,number}|null, plateText, start, end, cancel, lacks }], problems }.
 * lacks: { space, start, end, plate: 'missing' | 'wrong' }, what the tab itself does not give. problems: 'format:<column>'.
 */
export function readActiveRows(raw) {
  const problems = [];
  const rows = [];
  for (const [k, name] of [['start', '利用期間 開始'], ['end', '利用期間 終了'], ['cancel', '解約予定日']]) {
    const filled = (raw || []).map((r) => clean(r?.[k])).filter(Boolean);
    const bad = filled.filter((v) => !isoDate(v)).length;
    if (bad && (bad === filled.length || k === 'cancel')) problems.push(`format:${name}`);
  }
  for (const r of raw || []) {
    const space = spaceOf(r?.space);
    const lacks = {};
    if (!space) lacks.space = 'missing';
    for (const k of ['start', 'end']) if (!isoDate(r?.[k])) lacks[k] = clean(r?.[k]) ? 'wrong' : 'missing';
    if (!clean(r?.plate)) lacks.plate = 'missing';
    const plateText = clean(r?.plate) || null;
    rows.push({
      space,
      plate: plateText ? parsePlate(plateText) : null,
      plateText,
      start: isoDate(r?.start),
      end: isoDate(r?.end),
      cancel: isoDate(r?.cancel),
      spaceId: (clean(r?.spaceId).match(/K\d+/) || [])[0] || null,
      lacks,
    });
  }
  return { rows, problems };
}

const platePatch = (p) => (p ? { plate_office: p.office, plate_class: p.cls.toUpperCase(), plate_kana: p.kana, plate_number: p.number } : {});
const NO_PLATE = { plate_office: null, plate_class: null, plate_kana: null, plate_number: null };
const samePlate = (car, p) => !p || !plateKey(car) || plateKey(car) === plateKey(platePatch(p));

/**
 * Combine the tab, the export and the stored Park Direct cars.
 * Returns { cars (to store, shape of planUpload), inFile: Set of external_ref, tab: Map external_ref -> lacks,
 * unknown: [rows without a space number that match no contract], report } where report holds
 * { onListNoData: [space], inFileNotOnList: [space], storedNotOnList: [space] } (reported only, never changed).
 */
export function combine({ active, parsed, stored }) {
  const contracts = parsed.cars;
  const applicants = parsed.applicants || [];
  const storedActive = (stored || []).filter((c) => c.status === 'active');
  const byRef = new Map((stored || []).map((c) => [c.external_ref, c]));
  const cars = new Map();
  const inFile = new Set();
  const onList = new Set();
  const tab = new Map();
  const unknown = [];
  const report = { onListNoData: [], inFileNotOnList: [], storedNotOnList: [] };

  for (const row of active) {
    // Joined by 区画管理番号 (same value in the tab and the export, 2026-12-23), else by space number, else (no space
    // number in the tab) by plate.
    const plate = row.plate && plateKey(platePatch(row.plate));
    const sameSpace = (c) => (row.space ? spaceOf(c.space_no) === row.space : Boolean(plate) && plateKey(c) === plate);
    const pick = (list) => {
      const same = list.filter((c) => (row.spaceId && parsed.spaceIds?.get(c.external_ref) ? parsed.spaceIds.get(c.external_ref) === row.spaceId : sameSpace(c)));
      return same.find((c) => c.status === 'active' && samePlate(c, row.plate)) || same.find((c) => c.status === 'active') || null;
    };
    const fromFile = pick(contracts) || pick(applicants);
    if (fromFile) {
      // The tab's dates and plate win; the export's are used where the tab has none.
      const car = { ...fromFile, status: 'active', space_no: row.space || fromFile.space_no };
      if (row.start) car.start_date = row.start;
      if (row.end) car.end_date = row.end;
      if (row.cancel) car.cancel_date = row.cancel;
      Object.assign(car, platePatch(row.plate));
      // A tab plate that cannot be read (「春日部 も 58」) is asked even when the export's is whole.
      tab.set(car.external_ref, { ...row.lacks, ...(!row.plate && row.plateText && plateKey(car) ? { plate: 'partial' } : {}) });
      cars.set(car.external_ref, car);
      inFile.add(car.external_ref);
      onList.add(car.external_ref);
      continue;
    }
    const old = storedActive.find(sameSpace);
    if (old) {
      // Not in the export any more (older than 12 months): the stored data stays; the tab's own fields update,
      // the plate and dates too when the tab shows none.
      const car = Object.fromEntries(WRITE_FIELDS.map((k) => [k, old[k] ?? null]));
      Object.assign(car, { source: 'parkdirect', external_ref: old.external_ref, status: old.status, space_no: row.space });
      car.start_date = row.start;
      car.end_date = row.end;
      if (row.cancel) car.cancel_date = row.cancel;
      Object.assign(car, row.plate ? platePatch(row.plate) : NO_PLATE);
      cars.set(car.external_ref, car);
      tab.set(car.external_ref, row.lacks);
      onList.add(car.external_ref);
      continue;
    }
    if (row.space) report.onListNoData.push(row.space);
    else unknown.push(row);
  }

  // A cancellation in the export still applies to a car already stored (the only way a car is cancelled).
  for (const c of contracts) {
    if (cars.has(c.external_ref)) continue;
    if (c.status === 'cancelled' && byRef.has(c.external_ref)) {
      cars.set(c.external_ref, c);
      inFile.add(c.external_ref);
    } else if (c.status === 'active') report.inFileNotOnList.push(c.space_no || '?');
  }
  for (const c of storedActive) if (!onList.has(c.external_ref) && !cars.has(c.external_ref)) report.storedNotOnList.push(c.space_no || '?');
  return { cars: [...cars.values()], inFile, tab, unknown, report };
}

const changedFields = (u) => Object.keys(u.patch).filter((k) => k !== 'kana_auto');

/**
 * One run. input: { kind, csvText, fileName, active: { shownTotal, rows }, noticeIds }.
 * Returns { run, result } or { error, stage }.
 */
export async function runDaily(db, input) {
  const { rows, problems: rowProblems } = readActiveRows(input.active?.rows);
  const shownTotal = Number(input.active?.shownTotal);
  if (rowProblems.length) return { error: 'format', stage: 'list', message: `利用顧客: dates not readable (${rowProblems.join(', ')})` };
  if (!rows.length || !Number.isInteger(shownTotal) || rows.length !== shownTotal) {
    return { error: 'partial', stage: 'list', message: `tab rows read ${rows.length}, shown ${input.active?.shownTotal ?? '?'}` };
  }
  const parsed = parseCustomerList(input.csvText, todayJst());
  if (parsed.problems.includes('header')) return { error: 'header', stage: 'export', message: `columns not found: ${parsed.missingColumns.join(', ')}` };
  const format = parsed.problems.filter((p) => p.startsWith('format:'));
  if (format.length) return { error: 'format', stage: 'export', message: `dates not readable (${format.join(', ')})` };
  // The headings alone, or no contract at all: a failed download, not "nothing missing".
  if (parsed.problems.includes('empty')) return { error: 'empty', stage: 'export', message: 'the file has no contract rows' };

  const { data: stored, error: readErr } = await db.from('monthly_cars').select(['id', 'external_ref', 'kana_auto', ...WRITE_FIELDS].join(', ')).eq('source', 'parkdirect');
  if (readErr) return { error: 'save', stage: 'site', message: readErr.message };

  const { cars, inFile, tab, unknown, report } = combine({ active: rows, parsed, stored });
  const plan = planUpload(cars, stored);
  const detail = {
    file: input.fileName || null,
    listed: rows.length,
    added: plan.inserts.map((c) => ({ space: c.space_no, ref: c.external_ref })),
    updated: plan.updates.map((u) => ({ space: stored.find((s) => s.id === u.id)?.space_no, fields: changedFields(u) })),
    statusChanged: plan.updates.filter((u) => u.statusChanged).length,
    unchanged: plan.unchanged,
    ...report,
  };

  const { data: others } = await db.from('monthly_cars').select('plate_office, plate_class, plate_kana, plate_number').eq('status', 'active').in('source', ['times', 'sze']);

  const now = new Date().toISOString();
  if (plan.inserts.length) {
    const { error } = await db.from('monthly_cars').insert(plan.inserts.map((c) => ({ ...c, status_changed_at: c.status === 'active' ? null : now })));
    if (error) return { error: 'save', stage: 'site', message: error.message };
  }
  for (const u of plan.updates) {
    const patch = { ...u.patch, updated_at: now, updated_by: null, ...(u.statusChanged ? { status_changed_at: now } : {}) };
    const { error } = await db.from('monthly_cars').update(patch).eq('id', u.id);
    if (error) return { error: 'save', stage: 'site', message: error.message };
  }
  const refs = cars.map((c) => c.external_ref);
  if (refs.length) {
    await db.from('monthly_requests').update({ state: 'done', updated_at: now }).in('external_ref', refs).in('state', ['open', 'queued', 'sent']);
  }
  const moves = await applyMoves(db);
  if (moves.error) return { error: 'save', stage: 'site', message: moves.error };
  const kana = await fillMissingKana(db, parsed.contacts);
  detail.suzueDeleted = moves.moved?.length ?? 0;
  detail.kanaFilled = kana.filled ?? 0;

  // Faults are judged on the stored list after the run.
  const { data: fresh } = await db.from('monthly_cars').select('*').eq('source', 'parkdirect').eq('status', 'active');
  const finalFaults = findFaults(fresh || [], { inFile, noKana: parsed.noKana, tab, others: others || [] });
  unknown.forEach((r, i) => finalFaults.push({ external_ref: `${UNKNOWN_REF}${r.spaceId || i + 1}`, space_no: null, field: 'space', problem: 'missing' }));
  detail.faults = finalFaults.map((f) => ({ space: f.space_no, field: f.field, problem: f.problem }));
  const saved = await saveFaults(db, finalFaults, now);
  if (saved.error) return { error: 'save', stage: 'site', message: saved.error };

  const { data: run } = await db
    .from('parkdirect_runs')
    .insert({ kind: input.kind, ok: true, shown_total: shownTotal, read_total: rows.length, detail })
    .select('id')
    .single();
  const mail = await prepareMail(db, { runId: run?.id, morning: input.kind === 'daily' });
  await db.from('audit_log').insert({ actor: null, action: 'auto_parkdirect_daily', entity: 'monthly_cars', entity_id: 'parkdirect', detail: { ...detail, faults: detail.faults.length, mail } });
  return { run: run?.id, result: { ...detail, mail } };
}
