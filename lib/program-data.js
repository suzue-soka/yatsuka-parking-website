// Partner program figures (tax included). Must match the discount_types and volume_tiers tables.
export const DISCOUNT_TYPES = [
  { code: '1h', hours: 1, yen: 300 },
  { code: '2h', hours: 2, yen: 600 },
  { code: '3h', hours: 3, yen: 900 },
  { code: '4h', hours: 4, yen: 1200 },
  { code: 'y1400', hours: null, yen: 1400 }, // money value without an hour equivalent (owner, 2026-11-17)
  { code: '24h', hours: 24, yen: 2700 },
];

// Values the admin can assign but partners cannot choose (not in the public price list; none at the moment).
// Validation values are amounts of money; hours is only the daytime equivalent and is null when there is none.
export const EXTRA_DISCOUNT_TYPES = [];

/** Any discount value by code (public list first, then admin-only values). */
export const discountType = (code) =>
  DISCOUNT_TYPES.find((d) => d.code === code) || EXTRA_DISCOUNT_TYPES.find((d) => d.code === code);

// Volume discount by validations per month (owner, 2026-11-17; was 5/7/10/20% at 50/100/200).
export const VOLUME_TIERS = [
  { min: 1, max: 600, rate: 10 },
  { min: 601, max: 800, rate: 20 },
  { min: 801, max: null, rate: 30 },
];

export const CATEGORIES = ['retail', 'food', 'medical', 'beauty', 'service', 'hotel', 'leisure', 'finance', 'other'];
// Expected monthly validations, matched to the volume tiers (owner, 2026-11-17; old codes u1-50…u201+ kept in the labels for saved applications).
export const USAGE = ['u1-200', 'u201-600', 'u601-800', 'u801+', 'unknown'];

// Validations used for the application-form estimate: the top of each range (201 for "201 or more").
export const USAGE_COUNT = { 'u1-200': 200, 'u201-600': 600, 'u601-800': 800, 'u801+': 801 };

// Monthly invoice estimate, tax included: count × unit price, less the volume discount, yen rounded down.
export function estimateMonthly(count, unitYen) {
  const tier = VOLUME_TIERS.find((t) => count >= t.min && (t.max === null || count <= t.max));
  const gross = count * unitYen;
  return { count, gross, rate: tier.rate, total: Math.floor((gross * (100 - tier.rate)) / 100) };
}
// Sole proprietors may also send the first page of the tax return or a business permit (owner, 2026-12-07)
export const DOC_KINDS = ['registry', 'kaigyo', 'tax_return', 'permit'];
export const MAX_DOC_BYTES = 4 * 1024 * 1024;
