// Period of each download (owner, 2026-12-02): the last 3 days, read as today and the two days
// before it, from 00:00 JST of the first day to today. A window that starts in the previous month
// crosses the month end, which is what lets the site draft that month's invoices.
const DAYS = 3;

/** { from: 'YYYY-MM-DD', to: 'YYYY-MM-DD' } in JST. */
export function period(now = new Date()) {
  const today = now.toLocaleDateString('sv-SE', { timeZone: 'Asia/Tokyo' });
  const d = new Date(`${today}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - (DAYS - 1));
  return { from: d.toISOString().slice(0, 10), to: today };
}
