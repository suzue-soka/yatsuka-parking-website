// Reads the ValueFields values (open_time, close_time, count, v_<machine>_0, v_<machine>_1) from
// submitted form data (rule B, owner 2026-11-29). Returns { open, close, total, items } where items is
// [{ values: ['t1', 1400] }, …]: a time ticket, yen (one of valueChoices) or 'full' (全額無料), or null when anything is out of range.
import { parseTime, stayFee, windowFee } from './partner-rate.js';

// Time tickets (owner, 2026-12-24): a button covers the first 1, 2 or 3 hours of the stay from entry; the shop
// pays the yen actually taken off (the fee of those hours), and charging starts again after them. Stored as
// 't1', 't2', 't3' (Amano email 「店No.4 3時間」). They replace the 400円 / 800円 / 1,200円 amounts.
export const TIME_VALUES = ['t1', 't2', 't3'];
export const isTime = (v) => TIME_VALUES.includes(v);
/** Hours of a time ticket ('t3' -> 3), 0 for any other value. */
export const timeHours = (v) => (isTime(v) ? Number(v.slice(1)) : 0);
// Amounts up to 1,200円 are not a shop's choice any more (owner, 2026-12-24): the time tickets replace them, and
// only Suzue sets such an amount, in the admin correction, after talking with the shop.
export const SHOP_YEN_ABOVE = 1200;
// Most a shop can choose (owner, 2026-12-24 "+++"): 1,800円, one day maximum plus one night maximum. Hotels keep
// the higher amounts and 全額無料; Suzue's admin correction may set any amount.
export const SHOP_YEN_MAX = 1800;
// Hotel choices (owner, 2026-12-24): 1泊〜4泊, then 1週間〜4週間, then 全額無料. Each is the fee from check-in
// (opening) to checkout (closing) after that many nights; a guest may get up to 4 tickets.
export const HOTEL_NIGHTS = [1, 2, 3, 4, 7, 14, 21, 28];

/** [{ value, nights }] for a hotel: the fee of each stay in HOTEL_NIGHTS from check-in to checkout. */
export function hotelStays(open, close) {
  const o = parseTime(open);
  const c = parseTime(close);
  if (Number.isNaN(o) || Number.isNaN(c)) return [];
  const stay = (c - o + 1440) % 1440 || 1440;
  const out = [];
  for (const nights of HOTEL_NIGHTS) {
    const value = stayFee(o, (nights - 1) * 1440 + stay);
    if (value > 0 && !out.some((x) => x.value === value)) out.push({ value, nights });
  }
  return out;
}

// Smallest daytime step: 1 hour = 400円 at 100円 / 15分 (owner, 2026-12-02).
export const VALUE_STEP = 400;
// No fixed maximum (owner, 2026-12-03: 8,400円 is not a limit). The list covers stays of up to SEARCH_DAYS
// from opening, because a list needs an end; the highest value the QR discount ticket machine accepts is not known.
export const SEARCH_DAYS = 14;
// The simulator suggests 全額無料 when the stay costs more than this (owner, 2026-12-02, PR 70). Only a
// suggestion: values above it can still be chosen.
export const FULL_SUGGEST_ABOVE = 8400;
// 全額無料 button (owner, 2026-12-02): the whole parking fee is waived and charged to the shop, for long stays.
export const FULL = 'full';

/**
 * The values a shop can choose (owner, 2026-12-02): the real parking fee after each whole hour from
 * opening time, with the band maximums. By day each hour adds 400円 up to the 1,200円 maximum, which then
 * holds until the band ends; at night each hour adds 100円 up to 600円. The fee for the full opening
 * hours is always a choice. Searched over SEARCH_DAYS days from opening.
 */
export function valueSteps(open, close) {
  const start = parseTime(open);
  const total = windowFee(open, close);
  if (Number.isNaN(start) || !(total > 0)) return [];
  const set = new Set([total]);
  for (let h = 1; h <= SEARCH_DAYS * 24; h += 1) set.add(stayFee(start, h * 60));
  return [...set].sort((a, b) => a - b);
}

/**
 * The values a shop can choose (owner, 2026-12-24): 1時間, 2時間, 3時間, then the amounts above 1,200円 from
 * valueSteps. `extra` lists amounts Suzue allowed for this shop (its admin correction, or its current buttons);
 * `admin` (Suzue's correction form) offers every amount as before. Up to SHOP_YEN_MAX; a `hotel` gets the
 * amounts of hotelStays instead.
 */
export function valueChoices(open, close, { admin = false, extra = [], hotel = false } = {}) {
  const steps = valueSteps(open, close);
  if (!steps.length) return [];
  const keep = new Set((extra || []).map(Number));
  const stays = new Set(hotel ? hotelStays(open, close).map((x) => x.value) : []);
  // 3週間 and 4週間 lie beyond the SEARCH_DAYS list, so a hotel's stays are added to it
  const yen = hotel ? [...new Set([...steps, ...stays])].sort((x, y) => x - y) : steps;
  return [...TIME_VALUES, ...yen.filter((v) => admin || keep.has(v) || (hotel ? stays.has(v) : v > SHOP_YEN_ABOVE && v <= SHOP_YEN_MAX))];
}

/**
 * The button of a visit longer than 3 hours (owner, 2026-12-24 「If the shop select more than 3 hour the button
 * changes to 1200 yen」): 1,200円. A shop whose fee curve from opening has no 1,200円 step gets the smallest amount
 * covering the visit, as before. null for a visit of 3 hours or less.
 */
export function longCover(open, close, minutes) {
  if (!(minutes > 180)) return null;
  const steps = valueSteps(open, close);
  if (!steps.length) return null;
  if (steps.includes(SHOP_YEN_ABOVE)) return SHOP_YEN_ABOVE;
  const cost = stayFee(parseTime(open), minutes);
  return steps.find((v) => v >= cost) ?? steps[steps.length - 1];
}

/** Minutes of a visit pattern ({ h, all, basis }): the whole opening time for `all`; 0 for a fixed amount. */
export function visitMinutes(open, close, ty) {
  if (ty?.basis === 'fixed') return 0;
  if (ty?.all) return (parseTime(close) - parseTime(open) + 1440) % 1440 || 1440;
  return Number(ty?.h) * 60 || 0;
}

/** The amounts the visit patterns longer than 3 hours need (see longCover); a shop may choose them. */
export const longCovers = (open, close, types) =>
  [...new Set((Array.isArray(types) ? types : []).map((ty) => longCover(open, close, visitMinutes(open, close, ty))).filter((v) => v != null))];

/** A value from a form or JSON: 'full', 't1'..'t3', or a whole number of yen; null for anything else. */
export function parseValue(v) {
  if (v === FULL || isTime(v)) return v;
  const n = Number(v);
  return Number.isInteger(n) && n > 0 ? n : null;
}

/** Order of values: 1時間 < 2時間 < 3時間 < amounts < 全額無料 (3 hours never cost more than 1,200円). */
export const valueRank = (v) => (v === FULL ? Infinity : isTime(v) ? timeHours(v) : 10 + Number(v));
export const byValue = (a, b) => valueRank(a) - valueRank(b);

/** The most one ticket can take off a stay from `start` (minutes of the day): a time ticket the fee of its hours. */
export const valueYen = (v, start) => (v === FULL ? Infinity : isTime(v) ? stayFee(start, timeHours(v) * 60) : Number(v));

// No 1–5 machine limit (owner, 2026-12-10); this bound only guards against a broken form:
// 2 Btn. IDs per machine, 99 IDs in all.
export const MAX_MACHINES = 49;

export function valueItems(fd, options = {}) {
  const open = String(fd.get('open_time') || '');
  const close = String(fd.get('close_time') || '');
  if (Number.isNaN(parseTime(open)) || Number.isNaN(parseTime(close))) return null;
  const total = windowFee(open, close);
  const steps = valueChoices(open, close, options);
  if (!steps.length) return null;
  const count = Number(fd.get('count'));
  if (!Number.isInteger(count) || count < 1 || count > MAX_MACHINES) return null;
  const items = [];
  for (let i = 0; i < count; i += 1) {
    const raw = [fd.get(`v_${i}_0`), fd.get(`v_${i}_1`)].filter((v) => v !== null && v !== '').map(parseValue);
    if (raw.length < 1 || raw.some((v) => v !== FULL && !steps.includes(v))) return null;
    items.push({ values: raw.filter((v, k, x) => x.indexOf(v) === k) });
  }
  const hhmm = (s) => s.padStart(5, '0');
  return { open: hhmm(open), close: hhmm(close), total, items };
}

/** True for a machine request made with validation values in yen (not the old discount codes). */
export const hasValues = (items) => Array.isArray(items) && items.some((m) => Array.isArray(m?.values));

/**
 * Text of one machine of a request: "400円・1,200円" for validation values in yen, or the old
 * discount labels for requests made before rule B. `yen(n)` formats an amount, `code(c)` a discount code.
 */
export const itemLabel = (m, yen, code, full = '全額無料', hours = (h) => `${h}時間`) =>
  Array.isArray(m?.values) ? m.values.map((v) => (v === FULL ? full : isTime(v) ? hours(timeHours(v)) : yen(v))).join('・') : (m?.discounts || []).map(code).join('・');

/**
 * The customer types typed in the simulator (hidden field `sim_types`, JSON), kept with a request so a
 * later settings change can start from them (owner, 2026-12-06). Returns [{ h, m, n, pick, all }, …] or null.
 * Visits are whole hours from 1 hour, or the whole opening time (`all`) (owner, 2026-12-06).
 */
export function simTypes(fd) {
  let list;
  try {
    list = JSON.parse(String(fd.get('sim_types') || ''));
  } catch {
    return null;
  }
  if (!Array.isArray(list) || !list.length || list.length > 10) return null;
  const out = [];
  for (const ty of list) {
    const h = Number(ty?.h);
    const n = Number(ty?.n);
    if (!Number.isInteger(h) || h < 1 || h > 336 || !Number.isInteger(n) || n < 1 || n > 99999) return null;
    const pick = ty?.pick === FULL || isTime(ty?.pick) ? ty.pick : Number.isInteger(ty?.pick) && ty.pick > 0 ? ty.pick : null;
    // A fixed amount with an optional purchase condition in yen (owner, 2026-12-15)
    const fixed = ty?.basis === 'fixed';
    const buy = fixed && /^\d{1,7}$/.test(String(ty?.buy ?? '')) && Number(ty.buy) > 0 ? String(Number(ty.buy)) : '';
    out.push({ h: String(h), m: '0', n: String(n), pick: fixed && pick === FULL ? null : pick, all: !fixed && ty?.all === true, basis: fixed ? 'fixed' : 'time', buy });
  }
  return out;
}
