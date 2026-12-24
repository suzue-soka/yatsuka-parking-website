// Reads the ValueFields values (open_time, close_time, count, v_<machine>_0, v_<machine>_1) from
// submitted form data (rule B, owner 2026-11-29). Returns { open, close, total, items } where items is
// [{ values: [400, 1200] }, …] in yen (one of valueSteps) or 'full' (全額無料), or null when anything is out of range.
import { parseTime, stayFee, windowFee } from './partner-rate.js';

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
// Most a shop can choose (owner, 2026-12-24 "+++"): 1,800円, one day maximum plus one night maximum. Hotels keep
// the higher amounts of their stays and 全額無料; Suzue's admin correction may set any amount.
export const SHOP_YEN_MAX = 1800;
// Hotel choices (owner, 2026-12-24): the short amounts up to 1,200円, 1泊〜4泊, then 1週間〜4週間, then 全額無料.
// Each stay is the fee from check-in (opening) to checkout (closing) after that many nights.
export const HOTEL_NIGHTS = [1, 2, 3, 4, 7, 14, 21, 28];
const HOTEL_SHORT_MAX = 1200;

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
 * The values a shop can choose: valueSteps up to SHOP_YEN_MAX (owner, 2026-12-24). A `hotel` gets the amounts up
 * to 1,200円 and the amounts of hotelStays instead; `admin` (Suzue's correction form) offers every amount;
 * `extra` lists amounts Suzue set for this shop in its correction.
 */
export function valueChoices(open, close, { admin = false, extra = [], hotel = false } = {}) {
  const steps = valueSteps(open, close);
  if (!steps.length) return [];
  const keep = new Set((extra || []).map(Number));
  const stays = new Set(hotel ? hotelStays(open, close).map((x) => x.value) : []);
  // 3週間 and 4週間 lie beyond the SEARCH_DAYS list, so a hotel's stays are added to it
  const yen = hotel ? [...new Set([...steps, ...stays])].sort((x, y) => x - y) : steps;
  return yen.filter((v) => admin || keep.has(v) || (hotel ? v <= HOTEL_SHORT_MAX || stays.has(v) : v <= SHOP_YEN_MAX));
}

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
    const raw = [fd.get(`v_${i}_0`), fd.get(`v_${i}_1`)].filter((v) => v !== null && v !== '').map((v) => (v === FULL ? FULL : Number(v)));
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
export const itemLabel = (m, yen, code, full = '全額無料') =>
  Array.isArray(m?.values) ? m.values.map((v) => (v === FULL ? full : yen(v))).join('・') : (m?.discounts || []).map(code).join('・');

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
    const pick = ty?.pick === FULL ? FULL : Number.isInteger(ty?.pick) && ty.pick > 0 ? ty.pick : null;
    // A fixed amount with an optional purchase condition in yen (owner, 2026-12-15)
    const fixed = ty?.basis === 'fixed';
    const buy = fixed && /^\d{1,7}$/.test(String(ty?.buy ?? '')) && Number(ty.buy) > 0 ? String(Number(ty.buy)) : '';
    out.push({ h: String(h), m: '0', n: String(n), pick: fixed && pick === FULL ? null : pick, all: !fixed && ty?.all === true, basis: fixed ? 'fixed' : 'time', buy });
  }
  return out;
}
