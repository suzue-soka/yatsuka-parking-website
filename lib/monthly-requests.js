// New monthly applications (list 1 of /admin/monthly, owner 2026-12-21).
// Park Direct's applications pass here first. Cars of Times car share and 鈴江's own car are checked in their own
// form (readVehicle) and swapped without a second approval (owner, 2026-12-22).
// Only a request with no red flag can be approved. With the switch on Automatic the site approves a clean
// request at once; on Manual (the default) the admin presses "Send approval".
import { plateKey } from './monthly-cars.js';

// 駐車場利用規約 (terms of use) Art. 4 (owner, 2026-12-21): 高さ2.10m以下、長さ5.2m以下、車幅2.0m以下、車両重量3.0t以下.
export const LIMITS = { length_mm: 5200, width_mm: 2000, height_mm: 2100, weight_kg: 3000 };
export const SIZE_FIELDS = Object.keys(LIMITS);
// Park Direct's own size result on its application page (space 90, 2026-12-20: 収容可能).
export const PD_FIT_OK = '収容可能';
export const PD_GUARANTEE_OK = '保証審査が承認';

const num = (v) => (v === null || v === undefined || v === '' ? null : Number(v));

/** { over: [field], missing: [field] } against the terms' limits. */
export function sizeCheck(car, fields = SIZE_FIELDS) {
  const over = [];
  const missing = [];
  for (const f of fields) {
    const v = num(car?.[f]);
    if (v === null || !Number.isFinite(v)) missing.push(f);
    else if (v > LIMITS[f]) over.push(f);
  }
  return { over, missing };
}

/**
 * Flags of one Park Direct request: [{ code, red, fields? }]. ctx: activePlates: Map plateKey -> monthly_cars id,
 * openPlates: Map plateKey -> request id (open requests).
 */
export function requestFlags(r, ctx = {}) {
  const flags = [];
  const red = (code, extra) => flags.push({ code, red: true, ...extra });
  const key = plateKey(r);
  if (!key) red('plate');
  else {
    const car = ctx.activePlates?.get(key);
    const other = ctx.openPlates?.get(key);
    if ((car && car !== r.car_id) || (other && other !== r.id)) red('duplicate');
  }

  if (!String(r.pd_status || '').includes(PD_GUARANTEE_OK)) red('guarantee');
  if (!r.customer_kana) red('kana');
  // Length and width (owner, 2026-12-21): our own limits decide when the page shows both. Park Direct's own
  // result compares against its 大型車・SUV category (under 5.0 m × 1.9 m), not our 5.2 m × 2.0 m, so a
  // 収容不可 there does not flag a car within our limits. Without both sizes, Park Direct's result is used.
  // Height and vehicle weight are not on the page (not checked, no flag).
  const { over, missing } = sizeCheck(r, ['length_mm', 'width_mm']);
  if (over.length) red('sizeOver', { fields: over });
  else if (missing.length) {
    if (!r.pd_fit) red('sizeUnknown');
    else if (!String(r.pd_fit).includes(PD_FIT_OK)) red('sizePd');
  }
  return flags;
}

export const isClean = (flags) => !flags.some((f) => f.red);

/** Everything requestFlags needs, read once. */
export async function flagContext(db) {
  const [{ data: cars }, { data: open }, { data: accounts }] = await Promise.all([
    db.from('monthly_cars').select('id, plate_office, plate_class, plate_kana, plate_number').eq('status', 'active'),
    db.from('monthly_requests').select('id, plate_office, plate_class, plate_kana, plate_number').eq('state', 'open'),
    db.from('fleet_accounts').select('*'),
  ]);
  const activePlates = new Map();
  for (const c of cars || []) if (plateKey(c)) activePlates.set(plateKey(c), c.id);
  const openPlates = new Map();
  for (const q of open || []) if (plateKey(q) && !openPlates.has(plateKey(q))) openPlates.set(plateKey(q), q.id);
  return { activePlates, openPlates, accounts: new Map((accounts || []).map((a) => [a.id, a])) };
}

/**
 * With the switch on Automatic, approve the request when it has no red flag (db: secret-key client).
 * Returns 'approved', 'manual', 'flagged' or 'error'.
 */
export async function autoApprove(db, id) {
  const { data: s } = await db.from('monthly_settings').select('approval_mode').eq('id', 1).maybeSingle();
  if (s?.approval_mode !== 'auto') return 'manual';
  const { data: r } = await db.from('monthly_requests').select('*').eq('id', id).maybeSingle();
  if (!r || r.state !== 'open') return 'error';
  const ctx = await flagContext(db);
  if (!isClean(requestFlags(r, ctx))) return 'flagged';
  const { error } = await db.rpc('monthly_request_apply', { p_id: id, p_actor: null });
  return error ? 'error' : 'approved';
}

// The car form of Times and 鈴江's own car: the fields of the 車検証 with its names and units, cm and kg
// (owner, 2026-12-22). The same checks run while typing (browser) and on saving (server).
export const PLATE_FIELDS = ['plate_office', 'plate_class', 'plate_kana', 'plate_number'];
export const VEHICLE_FIELDS = [...PLATE_FIELDS, 'vehicle', 'model_code', ...SIZE_FIELDS];
/** Sizes are saved in mm; the form and the 車検証 use cm. Weight is kg in both. */
export const formUnit = (f) => (f === 'weight_kg' ? { unit: 'kg', per: 1 } : { unit: 'cm', per: 10 });
export const formLimit = (f) => LIMITS[f] / formUnit(f).per;
const MIN = { length_mm: 1000, width_mm: 500, height_mm: 500, weight_kg: 100 };
const clean = (v) => String(v ?? '').normalize('NFKC').replace(/\s+/g, ' ').trim();

/** One field of the form: { value } or { error: 'empty' | 'bad' | 'over' }. */
export function readField(f, raw) {
  let v = clean(raw);
  if (!v) return { error: 'empty' };
  switch (f) {
    case 'plate_office':
      return /[0-9]/.test(v) || v.length > 8 ? { error: 'bad' } : { value: v };
    case 'plate_class':
      v = v.toUpperCase();
      return /^[0-9][0-9A-Z]{0,2}$/.test(v) ? { value: v } : { error: 'bad' };
    case 'plate_kana':
      return /^[ぁ-ゖァ-ヺA-Z]$/.test(v) ? { value: v } : { error: 'bad' };
    case 'plate_number':
      v = v.replace(/[・.\- ]/g, '');
      return /^[0-9]{1,4}$/.test(v) && Number(v) > 0 ? { value: v } : { error: 'bad' };
    case 'vehicle':
      return { value: v.slice(0, 40) };
    case 'model_code':
      return { value: v.toUpperCase().replace(/[‐‑‒–—―−ー]/g, '-').replace(/ /g, '').slice(0, 40) };
    default: {
      const n = Number(v.replace(/,/g, ''));
      if (!Number.isInteger(n) || n * formUnit(f).per < MIN[f]) return { error: 'bad' };
      return n > formLimit(f) ? { error: 'over' } : { value: n * formUnit(f).per };
    }
  }
}

/** The whole form: { vehicle } or { errors: { field: code } }. A car over the car park's limits is refused. */
export function readVehicle(get) {
  const vehicle = {};
  const errors = {};
  for (const f of VEHICLE_FIELDS) {
    const r = readField(f, get(f));
    if (r.error) errors[f] = r.error;
    else vehicle[f] = r.value;
  }
  return Object.keys(errors).length ? { errors } : { vehicle };
}

/** The saved sizes for a 車名 + 型式, or null. models: rows of car_models. */
export function findModel(models, make, code) {
  const m = readField('vehicle', make).value;
  const c = readField('model_code', code).value;
  return (m && c && models.find((x) => x.make === m && x.model_code === c)) || null;
}
/** 型式 不明 or - (some imported cars) says nothing about the size, so it is not kept. */
export const isRealModel = (code) => /[0-9A-Z]/.test(code || '');

/** The approval in force on a day (approvals of one account), or null. */
export function approvalOn(approvals, day) {
  return approvals.filter((a) => a.starts_on <= day).sort((a, b) => b.starts_on.localeCompare(a.starts_on))[0] || null;
}
/** The approval, now or later, that allows fewer cars than are active: some must leave by its first day. */
export function reduction(approvals, day, active) {
  const now = approvalOn(approvals, day);
  return [now, ...approvals.filter((a) => a.starts_on > day).sort((a, b) => a.starts_on.localeCompare(b.starts_on))].find((a) => a && a.cars < active) || null;
}

// Control Monitor list (list 4): Amano's 16 columns (owner 2026-12-14/15). Dates YYMMDD; 定期券種別 1 and
// 定期区分 1 for every car; the whole address in 住所1, only past 32 characters the rest in 住所2; no commas.
// Term dates of Times / 鈴江 passes (owner, 2026-12-21): the admin enters the contract start date. The contract runs
// one month and renews automatically until a cancellation date is entered. Month ends follow the Park Direct pattern
// (all 58 PD rows on 12/21: end = last day of the month holding start + term - 1 day, e.g. 07-15 -> 07-31 of the last month).
const iso = (d) => d.toISOString().slice(0, 10);
const monthEnd = (y, m) => new Date(Date.UTC(y, m + 1, 0));
const isDate = (v) => /^\d{4}-\d{2}-\d{2}$/.test(String(v || ''));
export function termEnd(start, months = 1) {
  if (!isDate(start)) return null;
  const [y, m, d] = start.split('-').map(Number);
  const last = new Date(Date.UTC(y, m - 1 + months, d - 1)); // start + term - 1 day
  return iso(monthEnd(last.getUTCFullYear(), last.getUTCMonth()));
}
/** 有効終了日 for the Control Monitor: the cancellation date when entered, else the end of the running month. */
export function fleetEndDate(start, cancelDate, today = new Date().toISOString().slice(0, 10)) {
  if (isDate(cancelDate)) return cancelDate;
  let end = termEnd(start);
  while (end && end < today) {
    const [y, m] = end.split('-').map(Number);
    end = iso(monthEnd(y, m)); // renewed for one more month
  }
  return end;
}

export const yymmdd = (iso) => (iso ? iso.slice(2, 4) + iso.slice(5, 7) + iso.slice(8, 10) : '');

export function splitAddress(address) {
  const a = String(address || '').replace(/[,，]/g, ' ').replace(/\s+/g, ' ').trim();
  return a.length <= 32 ? [a, ''] : [a.slice(0, 32), a.slice(32)];
}

/** One Control Monitor row from a monthly car (and its fleet account for Times / 鈴江). */
export function monitorRow(car, account) {
  const fleet = car.source === 'times' || car.source === 'sze';
  const name = fleet ? account?.contact_name || car.customer_name : car.customer_name;
  const kana = fleet ? account?.contact_kana || car.customer_kana : car.customer_kana;
  const start = fleet ? account?.start_date || car.start_date : car.start_date;
  const end = fleet ? fleetEndDate(start, account?.cancel_date ?? car.cancel_date) || '' : car.cancel_date || car.end_date;
  const [address1, address2] = splitAddress(fleet ? account?.address || car.address : car.address);
  return {
    name: name || '',
    kana: kana || '',
    passNo: car.pass_no ?? '',
    passType: 1,
    start: yymmdd(start),
    end: yymmdd(end),
    postal: (fleet ? account?.postal_code || car.postal_code : car.postal_code) || '',
    address1,
    address2,
    phone: (fleet ? account?.phone || car.phone : car.phone) || '',
    contractCode: car.contract_code || '',
    division: 1,
    office: car.plate_office || '',
    cls: car.plate_class || '',
    plateKana: car.plate_kana || '',
    number: car.plate_number || '',
  };
}

// Fields Amano needs for a ticketless pass holder (columns 1-6 and 13-16) plus our 契約管理番号.
export const MONITOR_REQUIRED = ['name', 'kana', 'passNo', 'start', 'end', 'contractCode', 'office', 'cls', 'plateKana', 'number'];

/** Missing Control Monitor fields of a row (list 2 for Park Direct cars). kana_auto = reading guessed by the site. */
export function missingFields(car, account) {
  const row = monitorRow(car, account);
  const missing = MONITOR_REQUIRED.filter((k) => row[k] === '' || row[k] === null);
  return missing;
}
