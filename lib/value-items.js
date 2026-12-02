// Reads the ValueFields values (open_time, close_time, count, v_<machine>_0, v_<machine>_1) from
// submitted form data (rule B, owner 2026-11-29). Returns { open, close, total, items } where items is
// [{ values: [400, 1200] }, …] in yen (multiples of 400), or null when anything is out of range.
import { parseTime, windowFee } from './partner-rate.js';

// Validation values go in 1-hour steps: 400円 at 100円 / 15分 (owner, 2026-12-02; was 100円).
export const VALUE_STEP = 400;
const STEP = VALUE_STEP;
// Values go up to at least 8,400円 (four nights from 15:00 to 11:00, the hotel case), or higher when the
// opening hours cost more (owner, 2026-12-02). The highest value the validation machine accepts is not known.
export const VALUE_MAX = 8400;
export const maxValue = (total) => Math.max(VALUE_MAX, Math.ceil(total / STEP) * STEP);

export function valueItems(fd) {
  const open = String(fd.get('open_time') || '');
  const close = String(fd.get('close_time') || '');
  if (Number.isNaN(parseTime(open)) || Number.isNaN(parseTime(close))) return null;
  const total = windowFee(open, close);
  if (!(total >= STEP)) return null;
  const count = Number(fd.get('count'));
  if (!Number.isInteger(count) || count < 1 || count > 5) return null;
  const items = [];
  for (let i = 0; i < count; i += 1) {
    const raw = [fd.get(`v_${i}_0`), fd.get(`v_${i}_1`)].filter((v) => v !== null && v !== '').map(Number);
    if (raw.length < 1 || raw.some((v) => !Number.isInteger(v) || v < STEP || v > maxValue(total) || v % STEP !== 0)) return null;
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
export const itemLabel = (m, yen, code) =>
  Array.isArray(m?.values) ? m.values.map((v) => yen(v)).join('・') : (m?.discounts || []).map(code).join('・');
