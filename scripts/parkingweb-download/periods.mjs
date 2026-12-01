// Period of each download (owner, 2026-12-02):
// - Normally the last 3 days, counted back from the time of the download (72 hours).
// - From the 1st of a month, the whole previous month up to now, until the site reports that the
//   previous month's invoices exist. The site drafts them when the file's 対象期間 reaches 07:00
//   on the 1st (lib/billing.js draftFrom), so normally the 01:00 and 07:00 runs of the 1st. The PC remembers that in state.json (invoicedMonths).
// Times are JST, as 'YYYY-MM-DDTHH:mm'.
const HOURS = 72;
const JST_MS = 9 * 3600 * 1000;

const jst = (d) => new Date(d.getTime() + JST_MS).toISOString().slice(0, 16);

/** The month before `now` (JST), as 'YYYY-MM'. */
export function previousMonth(now = new Date()) {
  const [y, m] = jst(now).slice(0, 7).split('-').map(Number);
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`;
}

/** invoicedMonths: months ('YYYY-MM') the site has reported as invoiced. Returns { from, to, fullMonth }. */
export function period(now = new Date(), invoicedMonths = []) {
  const to = jst(now);
  const prev = previousMonth(now);
  if (!invoicedMonths.includes(prev)) return { from: `${prev}-01T00:00`, to, fullMonth: prev };
  return { from: jst(new Date(now.getTime() - HOURS * 3600 * 1000)), to, fullMonth: null };
}

/** True when the site's answer to an import says the previous month's invoices exist. */
export const invoicesExist = (billing) => ['drafted', 'published', 'already'].includes(billing?.status);
