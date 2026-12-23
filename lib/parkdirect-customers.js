// Park Direct 「顧客リスト出力」 (customer list export) parser (owner, 2026-12-01).
//
// The export has one row per role per application (申込番号): 申込者, 契約者, 解約申請者, 解約者.
// A contract is a 契約者 row. It is cancelled once its 解約日 (cancellation date, on the 契約者 row or
// another row of the same application) is today or earlier; before that it is still active and the
// date is kept as cancel_date. On 2026-12-01 the export held 34 契約者 rows, 2 of them cancelled:
// 32 active contracts, the number Park Direct shows (owner).
// Text fields can hold line breaks, so the file is read as whole CSV records, not lines.
// Decode the bytes with decodeReport() from lib/parkingweb.js (UTF-8 or Shift_JIS).

const toHalf = (s) => String(s ?? '').replace(/[！-～]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0)).replace(/　/g, ' ');
const clean = (s) => toHalf(s).replace(/\s+/g, ' ').trim();

/** RFC 4180 CSV: quoted fields may hold commas, doubled quotes and line breaks. */
export function parseCsv(text) {
  const s = String(text ?? '').replace(/^﻿/, '');
  const records = [];
  let rec = [];
  let cur = '';
  let quoted = false;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (quoted) {
      if (ch === '"' && s[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cur += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') {
      rec.push(cur);
      cur = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && s[i + 1] === '\n') i++;
      rec.push(cur);
      cur = '';
      if (rec.length > 1 || rec[0] !== '') records.push(rec);
      rec = [];
    } else cur += ch;
  }
  rec.push(cur);
  if (rec.length > 1 || rec[0] !== '') records.push(rec);
  return records;
}

export const COL = {
  role: '出力対象顧客',
  app: '申込番号',
  cancelWish: '解約希望日',
  cancelDate: '解約日',
  kind: '申込者／契約者 - 個人／法人',
  name: '申込者／契約者 - お名前',
  kana: '申込者／契約者 - お名前（フリガナ）',
  corp: '申込者／契約者 - 法人名',
  corpKana: '申込者／契約者 - 法人名（フリガナ）',
  person: '申込者／契約者 - 担当者名',
  postal: '申込者／契約者 - 郵便番号',
  address: '申込者／契約者 - 住所',
  phoneHome: '申込者／契約者 - 電話番号 > 自宅',
  phoneMobile: '申込者／契約者 - 電話番号 > 携帯',
  // 利用者 (user, the driver): the name, address and phone kept for the Control Monitor (owner, 2026-12-15 and
  // 2026-12-23). For a company 利用者, its contact (担当者名).
  userKind: '利用者 - 個人／法人',
  userName: '利用者 - お名前',
  userKana: '利用者 - お名前（フリガナ）',
  userCorp: '利用者 - 法人名',
  userPerson: '利用者 - 担当者名',
  userPostal: '利用者 - 郵便番号',
  userAddress: '利用者 - 住所',
  userPhoneHome: '利用者 - 電話番号 > 自宅',
  userPhoneMobile: '利用者 - 電話番号 > 携帯',
  space: '自社区画管理番号',
  maker: 'メーカー',
  model: '車名',
  color: 'カラー',
  office: '登録番号（地域名）',
  cls: '登録番号（分類番号3桁）',
  plateKana: '登録番号（平仮名等）',
  number: '登録番号(一連指定番号4桁)',
  start: '賃貸借期間 - 開始日',
  end: '賃貸借期間 - 終了日',
  spaceId: '区画管理番号', // K + 10 digits, also shown in the 利用顧客 tab (2026-12-23)
  contractNo: '契約番号', // 8 characters, e.g. 4VD783D4: the 契約管理番号 in the Control Monitor list (owner, 2026-12-15)
};
export const CONTRACT = '契約者';
export const APPLICANT = '申込者';

/** 「2026/7/8」「2026-07-12」 → '2026-07-08'. Null when empty or not a date. */
export function isoDate(s) {
  const m = /^(\d{4})[/\-.](\d{1,2})[/\-.](\d{1,2})/.exec(clean(s));
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;
  return `${m[1]}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

/**
 * Returns { cars, problems, summary }.
 * cars: one per 契約者 row, in the shape of public.monthly_cars (source 'parkdirect', external_ref
 * 'PD <申込番号>', status 'active' or 'cancelled').
 * problems: 'header' (a needed column is missing; named in missingColumns), 'format:<column>' (its dates are not
 * written as dates any more), 'empty' (no 契約者 row), 'row:N' (a 契約者 row without
 * 申込番号), 'duplicate:N' (the same 申込番号 on two 契約者 rows); nothing should be stored then.
 * today: 'YYYY-MM-DD' in Japan time.
 */
export function parseCustomerList(text, today) {
  const records = parseCsv(text);
  const header = (records[0] || []).map((h) => h.trim());
  const at = Object.fromEntries(Object.entries(COL).map(([k, h]) => [k, header.indexOf(h)]));
  const missingColumns = Object.keys(COL).filter((k) => at[k] < 0).map((k) => COL[k]);
  if (missingColumns.length) return { cars: [], applicants: [], problems: ['header'], missingColumns, summary: null };

  const rows = records.slice(1).map((f, i) => {
    const get = (k) => (at[k] >= 0 ? (f[at[k]] ?? '').trim() : '');
    return { line: i + 2, get };
  });

  // Cancellation dates of each application, from any of its rows.
  const cancel = new Map();
  for (const r of rows) {
    const app = r.get('app');
    if (!app) continue;
    const c = cancel.get(app) || { date: null, wish: null };
    c.date = c.date || isoDate(r.get('cancelDate'));
    c.wish = c.wish || isoDate(r.get('cancelWish'));
    cancel.set(app, c);
  }

  // Name, reading, address and phone are the 利用者's (owner, 2026-12-15: the driver; 2026-12-23: for a company the
  // contact, whose katakana the site makes itself, so none is taken from the file). Mobile or home: either is fine.
  const readingMissing = new WeakSet(); // private users without フリガナ in the file
  const companyContact = new WeakSet();
  const toCar = (r, app) => {
    const corp = r.get('userKind') === '法人' || (!r.get('userName') && r.get('userCorp'));
    const name = corp ? clean(r.get('userPerson')) : clean(r.get('userName'));
    const kana = corp ? '' : clean(r.get('userKana'));
    const digits = toHalf(r.get('number')).replace(/[^0-9]/g, '');
    const c = cancel.get(app);
    const car = {
      source: 'parkdirect',
      external_ref: `PD ${app}`,
      status: c.date && today && c.date <= today ? 'cancelled' : 'active',
      customer_name: name || '', // the column takes no null; empty is asked from Park Direct
      customer_kana: kana || null,
      space_no: clean(r.get('space')) || null,
      vehicle: clean([r.get('maker'), r.get('model'), r.get('color')].join(' ')) || null,
      plate_office: clean(r.get('office')) || null,
      plate_class: clean(r.get('cls')).toUpperCase() || null,
      plate_kana: clean(r.get('plateKana')) || null,
      plate_number: digits && digits.length <= 4 ? digits : null,
      start_date: isoDate(r.get('start')),
      end_date: isoDate(r.get('end')),
      cancel_date: c.date || c.wish,
      postal_code: clean(r.get('userPostal')) || null,
      address: clean(r.get('userAddress')) || null,
      phone: clean(r.get('userPhoneMobile')) || clean(r.get('userPhoneHome')) || null,
      contract_code: clean(r.get('contractNo')).slice(0, 10) || null,
    };
    if (corp) companyContact.add(car);
    else if (!kana) readingMissing.add(car);
    return car;
  };

  const problems = [];
  // A date Park Direct writes in another way: no start or end date can be read, or a cancellation would be missed.
  for (const k of ['start', 'end', 'cancelDate', 'cancelWish']) {
    const filled = rows.map((r) => r.get(k)).filter((v) => clean(v));
    const bad = filled.filter((v) => !isoDate(v)).length;
    if (bad && (bad === filled.length || k.startsWith('cancel'))) problems.push(`format:${COL[k]}`);
  }
  const cars = [];
  const seen = new Set();
  // 申込者 rows (owner, 2026-12-23): customers who switched from 鈴江 are in the export only as 申込者 rows, and
  // only when 申込 is ticked (seen in Park Direct on 2026-12-23: 28 switched customers, contract dates blank).
  // They are not contracts by themselves: Park Direct's 利用顧客 tab decides which of them are active
  // (lib/parkdirect-daily.js). One per 申込番号, the last row of the file.
  const applicants = new Map();
  const spaceIds = new Map(); // external_ref -> 区画管理番号
  for (const r of rows) {
    const role = r.get('role');
    const app = r.get('app');
    if (app && clean(r.get('spaceId'))) spaceIds.set(`PD ${app}`, clean(r.get('spaceId')));
    if (role === APPLICANT && app) applicants.set(app, toCar(r, app));
    if (role !== CONTRACT) continue;
    if (!app) {
      problems.push(`row:${r.line}`);
      continue;
    }
    if (seen.has(app)) {
      problems.push(`duplicate:${r.line}`);
      continue;
    }
    seen.add(app);
    cars.push(toCar(r, app));
  }
  if (!cars.length && !problems.some((p) => /^(row|duplicate):/.test(p))) problems.push('empty');

  // The contract row decides; an 申込者 row only when the application has no contract row.
  const inContracts = new Set(cars.map((c) => c.external_ref));
  const people = [...cars, ...[...applicants.values()].filter((c) => !inContracts.has(c.external_ref))];
  const noKana = new Set(people.filter((c) => readingMissing.has(c)).map((c) => c.external_ref));
  const contacts = new Set(people.filter((c) => companyContact.has(c)).map((c) => c.external_ref));

  return {
    cars,
    contacts, // external_ref of companies: their contact's フリガナ is the only one the site makes
    noKana, // external_ref of private users whose フリガナ is missing: asked from Park Direct, never generated
    applicants: [...applicants.values()],
    spaceIds,
    problems,
    summary: {
      contracts: cars.length,
      active: cars.filter((c) => c.status === 'active').length,
      cancelled: cars.filter((c) => c.status === 'cancelled').length,
      cancelling: cars.filter((c) => c.status === 'active' && c.cancel_date).length,
    },
  };
}

/** Today in Japan time as 'YYYY-MM-DD'. */
export function todayJst(now = new Date()) {
  return new Date(now.getTime() + 9 * 3600 * 1000).toISOString().slice(0, 10);
}

// Fields an upload writes. status_changed_at is set only when the status changes.
export const WRITE_FIELDS = [
  'customer_name',
  'customer_kana',
  'space_no',
  'vehicle',
  'plate_office',
  'plate_class',
  'plate_kana',
  'plate_number',
  'start_date',
  'end_date',
  'cancel_date',
  'postal_code',
  'address',
  'phone',
  'contract_code',
  'status',
];

/**
 * Compare the file with the Park Direct rows already stored (each with id, external_ref and the
 * WRITE_FIELDS). Returns { inserts, updates: [{ id, patch, statusChanged }], unchanged, missing }.
 * missing: stored Park Direct rows that are not in the file; they are reported, never changed.
 * Park Direct's data replaces ours, also when it is empty (owner, 2026-12-23). The only exception is the フリガナ:
 * Park Direct's replaces ours; without one in the file, the stored reading (made by the site or corrected by the
 * admin) stays, unless the name changed: then it is cleared and the site makes a new one.
 */
export function planUpload(cars, existing) {
  const byRef = new Map((existing || []).map((e) => [e.external_ref, e]));
  const inserts = [];
  const updates = [];
  let unchanged = 0;
  const inFile = new Set();
  for (const car of cars) {
    inFile.add(car.external_ref);
    const old = byRef.get(car.external_ref);
    if (!old) {
      inserts.push(car);
      continue;
    }
    const patch = {};
    for (const k of WRITE_FIELDS) {
      if (k === 'customer_kana' && !car.customer_kana) continue;
      // A file without the 契約番号 column never clears a stored one.
      if (k === 'contract_code' && car.contract_code === undefined) continue;
      if ((old[k] ?? null) !== (car[k] ?? null)) patch[k] = car[k] ?? null;
    }
    if (!car.customer_kana && 'customer_name' in patch && old.customer_kana) patch.customer_kana = null;
    if ('customer_kana' in patch) patch.kana_auto = false;
    if (Object.keys(patch).length) updates.push({ id: old.id, patch, statusChanged: 'status' in patch });
    else unchanged++;
  }
  const missing = (existing || []).filter((e) => e.external_ref && !inFile.has(e.external_ref));
  return { inserts, updates, unchanged, missing };
}
