// Missing or wrong Park Direct data of active contracts (owner, 2026-12-23 18:17 JST).
// Everything the Control Monitor list needs and Park Direct does not give is asked from Park Direct. The katakana
// reading is asked only for a private 利用者 (user): Park Direct has no such field for a company's contact, so the
// site makes that one (owner, 2026-12-23 23:35 JST). A field that comes only from the
// 顧客リスト出力 (customer list export) is judged only for a contract whose row was in that run's file, so a gap of
// our own (a contract older than the file's 12 months) is never reported to them.
// A plate written correctly but wrong cannot be detected.
// The email names no customer: only the space number and the field (owner, 2026-12-23).
import { plateKey } from './monthly-cars.js';
import { readField } from './monthly-requests.js';

/** Fields Park Direct is asked about, in the order of the email. */
export const FAULT_FIELDS = ['space', 'plate', 'start', 'end', 'name', 'kana', 'contractCode', 'postal', 'address', 'phone'];
/** Fields of Park Direct's 利用顧客 (active customers) list, the email's first table; the others are in 顧客リスト出力. */
export const ACTIVE_LIST_FIELDS = ['space', 'plate', 'start', 'end'];

/**
 * cars: active Park Direct cars as they are after the run. inFile: Set of external_ref whose row was in this
 * run's export. noKana: Set of external_ref of private users whose フリガナ is empty in that export. others: other active cars of the Control Monitor list (Times, 鈴江's own car) for repeated plates.
 * Returns [{ external_ref, space_no, field, problem }] with problem 'missing' | 'partial' | 'wrong' | 'duplicate' | 'dates'.
 */
export function findFaults(cars, { inFile = new Set(), noKana = new Set(), others = [] } = {}) {
  const faults = [];
  const add = (c, field, problem) => faults.push({ external_ref: c.external_ref, space_no: c.space_no || null, field, problem });

  const plates = new Map();
  for (const c of [...cars, ...others]) {
    const k = plateKey(c);
    if (k) plates.set(k, (plates.get(k) || 0) + 1);
  }
  const spaces = new Map();
  for (const c of cars) if (c.space_no) spaces.set(String(c.space_no), (spaces.get(String(c.space_no)) || 0) + 1);

  for (const c of cars) {
    const fromFile = inFile.has(c.external_ref);
    const parts = ['plate_office', 'plate_class', 'plate_kana', 'plate_number'];
    if (parts.every((p) => !c[p])) add(c, 'plate', 'missing'); // also the 不特定多数 contracts (owner, 2026-12-23)
    else if (parts.some((p) => !c[p])) add(c, 'plate', 'partial'); // e.g. 「春日部 も 58」 (space 41, 2026-12-23)
    else if (parts.some((p) => readField(p, c[p]).error)) add(c, 'plate', 'wrong');
    else if (plates.get(plateKey(c)) > 1) add(c, 'plate', 'duplicate');

    if (fromFile && !c.customer_name) add(c, 'name', 'missing');
    if (fromFile && noKana.has(c.external_ref)) add(c, 'kana', 'missing');

    const end = c.cancel_date || c.end_date;
    if (!c.start_date) add(c, 'start', 'missing');
    if (!end) add(c, 'end', 'missing');
    if (c.start_date && end && end < c.start_date) add(c, 'end', 'dates');

    // 契約番号: asked also for the customers switched from 鈴江, whose export rows have it blank (owner, 2026-12-23).
    if (fromFile && !c.contract_code) add(c, 'contractCode', 'missing');
    if (fromFile && !c.postal_code) add(c, 'postal', 'missing');
    if (fromFile && !c.address) add(c, 'address', 'missing');
    if (fromFile && !c.phone) add(c, 'phone', 'missing');

    if (!c.space_no) add(c, 'space', 'missing');
    else if (spaces.get(String(c.space_no)) > 1) add(c, 'space', 'duplicate');
  }
  return faults;
}

export const faultKey = (f) => `${f.external_ref}|${f.field}|${f.problem}`;

/**
 * Store this run's faults: new ones are added, ones seen again get last_seen, open ones not found any more are
 * closed (resolved_at). Returns { added, open, resolved } or { error }.
 */
export async function saveFaults(db, faults, now = new Date().toISOString()) {
  const { data: open, error } = await db.from('parkdirect_faults').select('*').is('resolved_at', null);
  if (error) return { error: error.message };
  const byKey = new Map((open || []).map((f) => [faultKey(f), f]));
  const found = new Set(faults.map(faultKey));
  const fresh = faults.filter((f) => !byKey.has(faultKey(f)));
  if (fresh.length) {
    const { error: e } = await db.from('parkdirect_faults').insert(fresh.map((f) => ({ ...f, first_seen: now, last_seen: now })));
    if (e) return { error: e.message };
  }
  const seen = (open || []).filter((f) => found.has(faultKey(f))).map((f) => f.id);
  if (seen.length) {
    const { error: e } = await db.from('parkdirect_faults').update({ last_seen: now }).in('id', seen);
    if (e) return { error: e.message };
  }
  const gone = (open || []).filter((f) => !found.has(faultKey(f))).map((f) => f.id);
  if (gone.length) {
    const { error: e } = await db.from('parkdirect_faults').update({ resolved_at: now }).in('id', gone);
    if (e) return { error: e.message };
  }
  return { added: fresh.length, open: faults.length, resolved: gone.length };
}
