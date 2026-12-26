// Reads the ValueFields values (open_time, close_time, count, v_<machine>_0, v_<machine>_1) from
// submitted form data (rule B, owner 2026-11-29). Returns { open, close, total, items } where items is
// [{ values: [400, 1200] }, …] in yen (one of valueSteps) or 'full' (全額無料), or null when anything is out of range.
import { parseTime, stayFee, windowFee, hoursForValue } from './partner-rate.js';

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
// Hotel choices (owner, 2026-12-24): 1泊〜4泊, then 1週間〜4週間, then 全額無料; no 400円, 800円 or 1,200円.
// Each stay is the fee from check-in to checkout after that many nights.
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
 * The values a shop can choose (owner, 2026-12-24): valueSteps up to the fee from opening to closing, which is the
 * highest choice (no fixed 1,800円 limit; 約款 Art. 25). A `hotel` gets only the amounts of hotelStays;
 * `admin` (Suzue's correction form) offers every amount; `extra` lists amounts Suzue set for this shop in its correction.
 */
export function valueChoices(open, close, { admin = false, extra = [], hotel = false } = {}) {
  const steps = valueSteps(open, close);
  if (!steps.length) return [];
  const total = windowFee(open, close);
  const keep = new Set((extra || []).map(Number));
  const stays = new Set(hotel ? hotelStays(open, close).map((x) => x.value) : []);
  // 3週間 and 4週間 lie beyond the SEARCH_DAYS list, so a hotel's stays are added to it
  const yen = hotel ? [...new Set([...steps, ...stays])].sort((x, y) => x - y) : steps;
  return yen.filter((v) => admin || keep.has(v) || (hotel ? stays.has(v) : v <= total));
}

/**
 * Whole hours written beside an amount (owner, 2026-12-24): 「400円（1時間）」 and 「800円（2時間）」; from 3 hours
 * the amount shows alone (「1,200円」). 1 or 2 when the amount pays exactly that many whole hours from opening, else 0.
 */
export function labelHours(open, yen) {
  const [a, b] = hoursForValue(parseTime(open), yen);
  return a === b && a >= 1 && a <= 2 ? a : 0;
}

// No 1–5 machine limit (owner, 2026-12-10); this bound only guards against a broken form:
// 2 Btn. IDs per machine, 99 IDs in all.
export const MAX_MACHINES = 49;

// Button order (owner, 2026-12-26): on every machine the lower value is on button 1 (lower Btn. ID) and the
// higher on button 2, whole fee counting as the highest, so all machines have their buttons the same way round.
export const valueRank = (v) => (v === FULL ? Infinity : Number(v));
export const sortValues = (list) => [...list].sort((a, b) => valueRank(a) - valueRank(b));
// The same for a list of buttons ({ value, … }) laid out two per machine: each pair is put in order, no value
// moves to another machine.
export function sortPairs(list) {
  const out = [...list];
  for (let k = 0; k + 1 < out.length; k += 2) if (valueRank(out[k].value) > valueRank(out[k + 1].value)) [out[k], out[k + 1]] = [out[k + 1], out[k]];
  return out;
}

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
    items.push({ values: sortValues(raw.filter((v, k, x) => x.indexOf(v) === k)) });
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
    // A fixed amount (owner, 2026-12-15); a purchase condition in yen goes with a fixed amount or with the whole
    // fee of a visit (owner, 2026-12-24)
    const fixed = ty?.basis === 'fixed';
    const buy = /^\d{1,7}$/.test(String(ty?.buy ?? '')) && Number(ty.buy) > 0 ? String(Number(ty.buy)) : '';
    // A stay of a shop that pays part of the fee (owner, 2026-12-25): its amount is the shop's own, at most the fee of the stay
    const part = !fixed && ty?.part === true && ty?.all !== true;
    out.push({ h: String(h), m: '0', n: String(n), pick: fixed && pick === FULL ? null : pick, all: !fixed && ty?.all === true, basis: fixed ? 'fixed' : 'time', buy, ...(part ? { part: true } : {}) });
  }
  return out;
}
