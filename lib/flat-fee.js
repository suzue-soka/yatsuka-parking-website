// Flat-fee partners (owner, 2026-12-02): a fixed monthly fee instead of rule B.
// Same arithmetic as the database (private.flat_fee_for): fee before tax = monthly_yen, or spaces × unit_yen;
// tax included = fee + 10%, cut down to the yen.

/** Fee before tax of a flat_fee_contracts row. */
export const flatFee = (c) => (c ? (c.monthly_yen ?? (c.spaces || 0) * (c.unit_yen || 0)) : 0);

/** Fee tax included. */
export const flatTotal = (c) => Math.floor((flatFee(c) * 11) / 10);

/** 'YYYY-MM-01' → 'YYYY-MM' (for <input type="month">); null stays null. */
export const toMonthInput = (d) => (d ? d.slice(0, 7) : '');

/** The contract covering a month ('YYYY-MM-01' or any day of it), or null. */
export function contractFor(contracts, day) {
  const m = `${String(day).slice(0, 7)}-01`;
  return (contracts || []).find((c) => c.from_month <= m && (!c.to_month || c.to_month >= m)) || null;
}

/** The contract in force this month, else the next one to start, else the last one. */
export function currentOrNext(contracts, today) {
  const list = [...(contracts || [])].sort((a, b) => (a.from_month < b.from_month ? -1 : 1));
  return contractFor(list, today) || list.find((c) => c.from_month > today) || list[list.length - 1] || null;
}
