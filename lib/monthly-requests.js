// New monthly applications (list 1 of /admin/monthly, owner 2026-12-21).
// Every new car or car change passes here first, from Park Direct, Times car share and 鈴江's own car.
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
 * Flags of one request: [{ code, red, fields? }]. ctx:
 *   account: its fleet account (Times / 鈴江), activeCount: the account's active cars,
 *   openNew: the account's other open 'new' requests, activePlates: Map plateKey -> monthly_cars id,
 *   openPlates: Map plateKey -> request id (open requests).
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

  if (r.source === 'parkdirect') {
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

  const a = ctx.account;
  if (!a?.contact_name || !a?.contact_kana) red('contact');
  const { over, missing } = sizeCheck(r);
  if (missing.length) red('sizeMissing', { fields: missing });
  if (over.length) red('sizeOver', { fields: over });
  if (r.kind === 'new' && a && (ctx.activeCount ?? 0) + (ctx.openNew ?? 0) >= a.max_active) red('noFreeCar');
  if (r.kind === 'change') flags.push({ code: 'oldCarOutside', red: false });
  return flags;
}

export const isClean = (flags) => !flags.some((f) => f.red);

/** Everything requestFlags needs, read once. */
export async function flagContext(db) {
  const [{ data: cars }, { data: open }, { data: accounts }] = await Promise.all([
    db.from('monthly_cars').select('id, source, status, fleet_account_id, plate_office, plate_class, plate_kana, plate_number').eq('status', 'active'),
    db.from('monthly_requests').select('id, kind, fleet_account_id, plate_office, plate_class, plate_kana, plate_number').eq('state', 'open'),
    db.from('fleet_accounts').select('*'),
  ]);
  const activePlates = new Map();
  for (const c of cars || []) if (plateKey(c)) activePlates.set(plateKey(c), c.id);
  const openPlates = new Map();
  for (const q of open || []) if (plateKey(q) && !openPlates.has(plateKey(q))) openPlates.set(plateKey(q), q.id);
  const byAccount = new Map((accounts || []).map((a) => [a.id, a]));
  return {
    activePlates,
    openPlates,
    accounts: byAccount,
    forRequest(r) {
      const a = byAccount.get(r.fleet_account_id) || null;
      return {
        account: a,
        activeCount: (cars || []).filter((c) => c.fleet_account_id === r.fleet_account_id).length,
        openNew: (open || []).filter((q) => q.fleet_account_id === r.fleet_account_id && q.kind === 'new' && q.id !== r.id && q.id < r.id).length,
        activePlates,
        openPlates,
      };
    },
  };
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
  if (!isClean(requestFlags(r, ctx.forRequest(r)))) return 'flagged';
  const { error } = await db.rpc('monthly_request_apply', { p_id: id, p_actor: null });
  return error ? 'error' : 'approved';
}

// Fields a car form sends (Times, 鈴江 own car). Plate in four parts as on the plate.
const toHalf = (s) => String(s ?? '').replace(/[！-～]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0)).replace(/　/g, ' ').trim();

/** Read and check a vehicle from a form. Returns { vehicle } or { error: field }. */
export function readVehicle(get) {
  const v = {
    vehicle: toHalf(get('vehicle')).slice(0, 60) || null,
    plate_office: toHalf(get('plate_office')).slice(0, 8),
    plate_class: toHalf(get('plate_class')).toUpperCase().slice(0, 3),
    plate_kana: toHalf(get('plate_kana')).slice(0, 1),
    plate_number: toHalf(get('plate_number')).replace(/[^0-9]/g, ''),
  };
  if (!v.plate_office || /[0-9]/.test(v.plate_office)) return { error: 'plate_office' };
  if (!/^[0-9][0-9A-Z]{0,2}$/.test(v.plate_class)) return { error: 'plate_class' };
  if (!/^[ぁ-ゖァ-ヺA-Z]$/.test(v.plate_kana)) return { error: 'plate_kana' };
  if (!/^[0-9]{1,4}$/.test(v.plate_number)) return { error: 'plate_number' };
  const ranges = { length_mm: [1000, 20000], width_mm: [500, 5000], height_mm: [500, 5000], weight_kg: [100, 20000] };
  for (const f of SIZE_FIELDS) {
    const raw = toHalf(get(f)).replace(/[,，]/g, '');
    const n = raw === '' ? NaN : Number(raw);
    if (!Number.isInteger(n) || n < ranges[f][0] || n > ranges[f][1]) return { error: f };
    v[f] = n;
  }
  return { vehicle: v };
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
