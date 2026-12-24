// Reads the ValueFields values (open_time, close_time, count, v_<machine>_0, v_<machine>_1) from
// submitted form data (rule B, owner 2026-11-29). Returns { open, close, total, items } where items is
// [{ values: [400, 1200] }, …] in yen (one of valueSteps) or 'full' (全額無料), or null when anything is out of range.
import { parseTime, stayFee, windowFee, coveredMinutes } from './partner-rate.js';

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

// Time tickets (owner, 2026-12-24): 1, 2 or 3 hours of parking from entry, a true time discount. The shop pays
// the yen the ticket actually took off the fee; after those hours charging starts again and the driver pays the
// rest (confirmed by the owner with Amano). They replace the 400円, 800円 and 1,200円 amounts. Stored as 'h1'…'h3'.
export const TIMES = ['h1', 'h2', 'h3'];
export const isTime = (v) => TIMES.includes(v);
export const timeHours = (v) => (isTime(v) ? Number(v.slice(1)) : 0);
// Yen amounts up to this one are replaced by the time tickets; 1,200円 itself is set only by Suzue, in admin
// (owner, 2026-12-24: a shop covering 1,200円 is rare and it affects revenue if not regulated)
export const ADMIN_YEN = 1200;

/** A value as the form sends it: 'full', 'h1'…'h3' or an amount in yen. */
export const parseValue = (raw) => (raw === FULL ? FULL : isTime(raw) ? raw : Number(raw));

/** Sort key: the time tickets first, then the amounts in yen (all above 3), 全額無料 last. */
export const valueOrder = (v) => (v === FULL ? Infinity : isTime(v) ? timeHours(v) : Number(v));
export const byValue = (a, b) => valueOrder(a) - valueOrder(b);

/** 「3時間」, "3 hours", 「3小时」. */
export function timeLabel(v, lang = 'ja') {
  const h = timeHours(v);
  if (lang === 'en') return `${h} hour${h === 1 ? '' : 's'}`;
  if (lang === 'zh') return `${h}小时`;
  return `${h}時間`;
}

/**
 * What a value costs the shop at most for a stay from `start` (minutes of the day): a time ticket the fee of
 * its hours from `start` (owner, 2026-12-24: the estimate counts the first hours from opening), an amount itself.
 */
export const valueYen = (v, start) => (v === FULL ? Infinity : isTime(v) ? stayFee(start, timeHours(v) * 60) : Number(v));

/** Minutes of parking from `start` that a value pays in full. */
export const valueMinutes = (v, start) => (v === FULL ? Infinity : isTime(v) ? timeHours(v) * 60 : coveredMinutes(start, Number(v)));

/**
 * The amounts in yen after each whole hour from opening time, with the band maximums (owner, 2026-12-02).
 * By day each hour adds 400円 up to the 1,200円 maximum, which then holds until the band ends; at night each
 * hour adds 100円 up to 600円. The fee for the full opening hours is always one. Searched over SEARCH_DAYS days.
 */
export function yenSteps(open, close) {
  const start = parseTime(open);
  const total = windowFee(open, close);
  if (Number.isNaN(start) || !(total > 0)) return [];
  const set = new Set([total]);
  for (let h = 1; h <= SEARCH_DAYS * 24; h += 1) set.add(stayFee(start, h * 60));
  return [...set].sort((a, b) => a - b);
}

/**
 * The values a shop can choose (owner, 2026-12-24): 1, 2 and 3 hours, then the amounts above 1,200円.
 * `admin` (Suzue's own forms) adds 1,200円.
 */
export function valueSteps(open, close, { admin = false } = {}) {
  const yen = yenSteps(open, close);
  if (!yen.length) return [];
  return [...TIMES, ...(admin ? [ADMIN_YEN] : []), ...yen.filter((v) => v > ADMIN_YEN)];
}

/**
 * The value a visit of `minutes` from opening needs (owner, 2026-12-02, time tickets 2026-12-24): the first
 * value that pays the whole visit, but never one that costs more than the fee for the whole opening hours
 * (`total`); then the largest that does not. `steps` from valueSteps.
 */
export function suggestValue(steps, start, minutes, total) {
  if (!steps.length || !(minutes > 0)) return null;
  const cover = steps.find((v) => valueMinutes(v, start) >= minutes) ?? steps[steps.length - 1];
  const top = Math.min(valueYen(cover, start), total);
  return [...steps].reverse().find((v) => valueYen(v, start) <= top) ?? cover;
}

/**
 * What a customer of this visit pays themselves with value `v` (owner, 2026-12-24): after a time ticket's hours
 * charging starts again, so the fee of the rest of the visit; with an amount, the fee above it.
 */
export function customerPays(v, start, minutes) {
  if (v === FULL || !(minutes > 0)) return 0;
  if (isTime(v)) {
    const m = timeHours(v) * 60;
    return minutes > m ? stayFee(start + m, minutes - m) : 0;
  }
  return Math.max(stayFee(start, minutes) - Number(v), 0);
}

// No 1–5 machine limit (owner, 2026-12-10); this bound only guards against a broken form:
// 2 Btn. IDs per machine, 99 IDs in all.
export const MAX_MACHINES = 49;

export function valueItems(fd, { admin = false } = {}) {
  const open = String(fd.get('open_time') || '');
  const close = String(fd.get('close_time') || '');
  if (Number.isNaN(parseTime(open)) || Number.isNaN(parseTime(close))) return null;
  const total = windowFee(open, close);
  const steps = valueSteps(open, close, { admin });
  if (!steps.length) return null;
  const count = Number(fd.get('count'));
  if (!Number.isInteger(count) || count < 1 || count > MAX_MACHINES) return null;
  const items = [];
  for (let i = 0; i < count; i += 1) {
    const raw = [fd.get(`v_${i}_0`), fd.get(`v_${i}_1`)].filter((v) => v !== null && v !== '').map((v) => parseValue(String(v)));
    if (raw.length < 1 || raw.some((v) => v !== FULL && !steps.includes(v))) return null;
    items.push({ values: raw.filter((v, k, x) => x.indexOf(v) === k) });
  }
  const hhmm = (s) => s.padStart(5, '0');
  return { open: hhmm(open), close: hhmm(close), total, items };
}

/** True for a machine request made with validation values in yen (not the old discount codes). */
export const hasValues = (items) => Array.isArray(items) && items.some((m) => Array.isArray(m?.values));

/** Text of one value: 全額無料, 「3時間」 or the amount through `yen(n)`. */
export const valueText = (v, yen, full = '全額無料', lang = 'ja') => (v === FULL ? full : isTime(v) ? timeLabel(v, lang) : yen(Number(v)));

/**
 * Text of one machine of a request: "3時間・1,800円" for validation values, or the old discount labels for
 * requests made before rule B. `yen(n)` formats an amount, `code(c)` a discount code.
 */
export const itemLabel = (m, yen, code, full = '全額無料', lang = 'ja') =>
  Array.isArray(m?.values) ? m.values.map((v) => valueText(v, yen, full, lang)).join('・') : (m?.discounts || []).map(code).join('・');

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
