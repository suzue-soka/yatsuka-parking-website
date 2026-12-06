// Parking rate used for partner validation values, from 2027-02-02 (owner, 2026-11-29).
// One setting: change it here and the application form follows.
// 昼間 08:00–22:00 100円 / 15分, 最大 1,200円; 夜間 22:00–08:00 100円 / 60分, 最大 600円.
// The public fee simulator (lib/fees.js) is not changed by this file.
export const PARTNER_RATE = {
  day: { start: 8 * 60, end: 22 * 60, unit: 15, price: 100, cap: 1200 },
  night: { unit: 60, price: 100, cap: 600 },
};

/** "HH:MM" → minutes of the day, or NaN. */
export function parseTime(s) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(s || ''));
  if (!m) return NaN;
  const h = Number(m[1]);
  const min = Number(m[2]);
  return h > 23 || min > 59 ? NaN : h * 60 + min;
}

/** Fee for a stay that starts at `start` (minutes of the day) and lasts `minutes`. No free time applied. */
export function stayFee(start, minutes, rate = PARTNER_RATE) {
  if (!(minutes > 0)) return 0;
  const end = start + minutes;
  let total = 0;
  for (let k = 0; k <= Math.floor(end / 1440) + 1; k += 1) {
    const b = k * 1440;
    let a = Math.max(start, b + rate.day.end - 1440);
    let z = Math.min(end, b + rate.day.start);
    if (z > a) total += Math.min(Math.ceil((z - a) / rate.night.unit) * rate.night.price, rate.night.cap);
    a = Math.max(start, b + rate.day.start);
    z = Math.min(end, b + rate.day.end);
    if (z > a) total += Math.min(Math.ceil((z - a) / rate.day.unit) * rate.day.price, rate.day.cap);
  }
  return total;
}

/** Fee from opening to closing time ("HH:MM"). A closing time at or before the opening time is the next day. */
export function windowFee(open, close, rate = PARTNER_RATE) {
  const o = parseTime(open);
  const c = parseTime(close);
  if (Number.isNaN(o) || Number.isNaN(c)) return NaN;
  const minutes = c > o ? c - o : c + 1440 - o;
  return stayFee(o, minutes, rate);
}

/** Daytime minutes that a validation value covers (400円 → 60 minutes at 100円 / 15分). */
export const minutesForValue = (yen, rate = PARTNER_RATE) => (yen / rate.day.price) * rate.day.unit;

/** Validation value for a daytime stay of `minutes` (60 minutes → 400円 at 100円 / 15分). No cap applied. */
export const valueForMinutes = (minutes, rate = PARTNER_RATE) => Math.ceil(minutes / rate.day.unit) * rate.day.price;

/**
 * Monthly cost estimate for the application form (owner, 2026-11-30): customers per month × validation
 * value. Under rule B the shop is billed only what each QR ticket actually took off the fee, so this is
 * the most the month can cost (every customer's fee at or above the value).
 */
export function monthlyEstimate(customers, value) {
  const n = Number(customers);
  if (!Number.isInteger(n) || n < 1 || !(value > 0)) return null;
  return n * value;
}

/**
 * Longest stay, in minutes from `start`, whose fee (with the per-band maximums) is at most `yen`
 * (owner, 2026-12-02: buttons show the time a value really covers, e.g. from 15:00 1,200円 covers until 22:00).
 * Searched up to 14 days.
 */
export function coveredMinutes(start, yen, rate = PARTNER_RATE) {
  if (Number.isNaN(start) || !(yen > 0)) return 0;
  let lo = 0;
  let hi = 14 * 1440;
  if (stayFee(start, hi, rate) <= yen) return hi;
  while (hi - lo > 1) {
    const mid = Math.floor((lo + hi) / 2);
    if (stayFee(start, mid, rate) <= yen) lo = mid;
    else hi = mid;
  }
  return lo;
}

/**
 * The whole hours from `start` that a value pays in full, as [first, last] (owner, 2026-12-06: the
 * simulator lists read "1時間（400円）"). Several hours share a value under a maximum: from 10:00,
 * 1,200円 is [3, 12]. [0, 0] when the value covers no whole hour.
 */
export function hoursForValue(start, yen, rate = PARTNER_RATE) {
  const last = Math.floor(coveredMinutes(start, yen, rate) / 60);
  if (last < 1) return [0, 0];
  let first = last;
  while (first > 1 && stayFee(start, (first - 1) * 60, rate) >= yen) first -= 1;
  return [first, last];
}
