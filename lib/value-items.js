// Reads the ValueFields values (open_time, close_time, count, v_<machine>_0, v_<machine>_1) from
// submitted form data (rule B, owner 2026-11-29). Returns { open, close, total, items } where items is
// [{ values: [400, 1200] }, …] in yen (one of valueSteps) or 'full' (全額無料), or null when anything is out of range.
import { parseTime, stayFee, windowFee } from './partner-rate.js';

// Smallest daytime step: 1 hour = 400円 at 100円 / 15分 (owner, 2026-12-02).
export const VALUE_STEP = 400;
// Values go up to at least 8,400円 (four nights from 15:00 to 11:00, the hotel case), or higher when the
// opening hours cost more (owner, 2026-12-02). The highest value the QR discount ticket machine accepts is not known.
export const VALUE_MAX = 8400;
export const maxValue = (total) => Math.max(VALUE_MAX, total);
// 全額無料 button (owner, 2026-12-02): the whole parking fee is waived and charged to the shop, for long stays.
export const FULL = 'full';

/**
 * The values a shop can choose (owner, 2026-12-02): the real parking fee after each whole hour from
 * opening time, with the band maximums. By day each hour adds 400円 up to the 1,200円 maximum, which then
 * holds until the band ends; at night each hour adds 100円 up to 600円. The fee for the full opening
 * hours is always a choice. Up to maxValue(total), searched over 14 days.
 */
export function valueSteps(open, close) {
  const start = parseTime(open);
  const total = windowFee(open, close);
  if (Number.isNaN(start) || !(total > 0)) return [];
  const max = maxValue(total);
  const set = new Set([total]);
  for (let h = 1; h <= 14 * 24; h += 1) {
    const fee = stayFee(start, h * 60);
    if (fee > max) break;
    set.add(fee);
  }
  return [...set].sort((a, b) => a - b);
}

export function valueItems(fd) {
  const open = String(fd.get('open_time') || '');
  const close = String(fd.get('close_time') || '');
  if (Number.isNaN(parseTime(open)) || Number.isNaN(parseTime(close))) return null;
  const total = windowFee(open, close);
  const steps = valueSteps(open, close);
  if (!steps.length) return null;
  const count = Number(fd.get('count'));
  if (!Number.isInteger(count) || count < 1 || count > 5) return null;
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
