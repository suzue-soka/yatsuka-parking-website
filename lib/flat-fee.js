// Flat-fee partners (owner, 2026-12-02): a fixed monthly fee instead of rule B.
// Same arithmetic as the database (private.flat_fee_for): fee before tax = monthly_yen, or spaces × unit_yen;
// tax included = fee + 10%, cut down to the yen.

/** Fee before tax of a flat_fee_contracts row. */
export const flatFee = (c) => (c ? (c.monthly_yen ?? (c.spaces || 0) * (c.unit_yen || 0)) : 0);

/** Fee tax included. */
export const flatTotal = (c) => Math.floor((flatFee(c) * 11) / 10);

/** 'YYYY-MM-01' → 'YYYY-MM' (for <input type="month">); null stays null. */
export const toMonthInput = (d) => (d ? d.slice(0, 7) : '');

const month1 = (d) => `${String(d).slice(0, 7)}-01`;
const addMonths = (m, k) => {
  const [y, mo] = m.split('-').map(Number);
  return new Date(Date.UTC(y, mo - 1 + k, 1)).toISOString().slice(0, 10);
};

/** Last day to declare the end of a term whose last month is `end` ('YYYY-MM-01'):
 *  the last day of the month `notice` months before the term ends (2028-01, 3 months → 2027-10-31). */
export function noticeDeadline(end, notice = 3) {
  const first = addMonths(end, 1 - notice);
  return new Date(Date.parse(`${first}T00:00:00Z`) - 86400000).toISOString().slice(0, 10);
}

/**
 * Last month in force of a contract after automatic renewals (owner, 2026-12-16; contract Art. 7-2), or null for
 * no end. Same rule as the database (private.flat_fee_end): without auto-renew, to_month. With it, the term moves on
 * one year once its notice deadline has passed with no end declared; an end declared on or before a term's deadline
 * ends the contract with that term.
 */
export function effectiveTo(c, today) {
  if (!c?.to_month || !c.auto_renew) return c?.to_month ?? null;
  const by = c.end_notice_on || today;
  let end = month1(c.to_month);
  for (let k = 0; k < 200 && noticeDeadline(end, c.notice_months || 3) < by; k++) end = addMonths(end, 12);
  return end;
}

/** The term in force (or next) of an auto-renewing contract: its last month and its notice deadline. */
export function termInfo(c, today) {
  const end = effectiveTo(c, today);
  return { end, deadline: end && c.auto_renew ? noticeDeadline(end, c.notice_months || 3) : null, ending: Boolean(c.end_notice_on) };
}

/** The contract covering a month ('YYYY-MM-01' or any day of it), or null. `today` = JST today (renewals). */
export function contractFor(contracts, day, today) {
  const m = month1(day);
  return (contracts || []).find((c) => c.from_month <= m && (!effectiveTo(c, today) || effectiveTo(c, today) >= m)) || null;
}

/**
 * The shop is a flat-fee shop (owner, 2026-12-16) while it has a contract whose last month, after renewals, is this
 * month or later, or that has no end: the contract in force, else the next one to start. Otherwise null (per use).
 */
export function flatShop(contracts, today) {
  const m = month1(today);
  const list = [...(contracts || [])].filter((c) => !effectiveTo(c, today) || effectiveTo(c, today) >= m).sort((a, b) => (a.from_month < b.from_month ? -1 : 1));
  return list.find((c) => c.from_month <= m) || list[0] || null;
}
