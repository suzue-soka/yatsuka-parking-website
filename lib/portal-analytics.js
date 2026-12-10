// Partner portal dashboard figures (owner, 2026-12-10), worked out from the shop's own QR tickets
// (public.my_validations: entered_at, paid_at, quantity, discount_yen, discount_label, unit_yen, store_no).
// Parking cost = what the QR tickets actually took off the parking fee: a discount for the customer,
// a cost for the shop (rule B, owner 2026-11-30). paid_at is the payment at the exit pay machine.
// Everything is in JST.

const JST = 9 * 3600 * 1000;
const DAY = 86400 * 1000;

/** JST wall clock of an ISO time, as a Date whose UTC fields read the JST date and time. */
const wall = (iso) => new Date(new Date(iso).getTime() + JST);
export const jstDay = (iso) => wall(iso).toISOString().slice(0, 10);
const ymOf = (day) => day.slice(0, 7);
const addDays = (day, n) => new Date(Date.parse(`${day}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);
export function addMonths(ym, n) {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return d.toISOString().slice(0, 7);
}

const qty = (r) => r.quantity || 1;
const sum = (rows, f) => rows.reduce((s, r) => s + f(r), 0);

/** Tickets and parking cost of a set of rows. avg = cost per ticket (whole yen), null without tickets. */
export function totals(rows) {
  const tickets = sum(rows, qty);
  const cost = sum(rows, (r) => r.discount_yen || 0);
  return { tickets, cost, avg: tickets ? Math.round(cost / tickets) : null };
}

/** Change in percent (whole number), null when there is nothing to compare with. */
export function change(now, before) {
  if (now == null || before == null || before === 0) return null;
  return Math.round((now / before - 1) * 100);
}

/**
 * This month from day 1 to today against last month from day 1 to the same day (the shorter month
 * stops at its last day). today = 'YYYY-MM-DD' (JST).
 */
export function monthToDate(rows, today) {
  const ym = ymOf(today);
  const prevYm = addMonths(ym, -1);
  const dayNo = Number(today.slice(8, 10));
  const cur = rows.filter((r) => jstDay(r.paid_at).startsWith(ym) && jstDay(r.paid_at) <= today);
  const prev = rows.filter((r) => {
    const d = jstDay(r.paid_at);
    return d.startsWith(prevYm) && Number(d.slice(8, 10)) <= dayNo;
  });
  const a = totals(cur);
  const b = totals(prev);
  return {
    ym,
    prevYm,
    now: a,
    before: b,
    change: { tickets: change(a.tickets, b.tickets), cost: change(a.cost, b.cost), avg: change(a.avg, b.avg) },
  };
}

/** Points for the chart: '30d' = one per day for the last 30 days, '6m' / '1y' = one per month. */
export function series(rows, today, range) {
  if (range === '30d') {
    const days = Array.from({ length: 30 }, (_, i) => addDays(today, i - 29));
    const by = new Map(days.map((d) => [d, []]));
    for (const r of rows) by.get(jstDay(r.paid_at))?.push(r);
    return days.map((d) => ({ key: d, ...totals(by.get(d)) }));
  }
  const n = range === '1y' ? 12 : 6;
  const ym = ymOf(today);
  const months = Array.from({ length: n }, (_, i) => addMonths(ym, i - (n - 1)));
  const by = new Map(months.map((m) => [m, []]));
  for (const r of rows) by.get(ymOf(jstDay(r.paid_at)))?.push(r);
  return months.map((m) => ({ key: m, ...totals(by.get(m)) }));
}

/** Rows paid in the last `days` days up to today (JST). */
export function lastDays(rows, today, days) {
  const from = addDays(today, -(days - 1));
  return rows.filter((r) => {
    const d = jstDay(r.paid_at);
    return d >= from && d <= today;
  });
}

/** Tickets per weekday, Monday first. */
export function byWeekday(rows) {
  const out = [0, 0, 0, 0, 0, 0, 0];
  for (const r of rows) out[(wall(r.paid_at).getUTCDay() + 6) % 7] += qty(r);
  return out;
}

/** Tickets per 2-hour band of the day (0-2, 2-4 … 22-24) by entry time or by payment (exit) time. */
export function byTwoHours(rows, field) {
  const out = Array(12).fill(0);
  for (const r of rows) out[Math.floor(wall(r[field]).getUTCHours() / 2)] += qty(r);
  return out;
}

/** Tickets by parking duration (entry to payment): under 1 h, 1-2 h, 2-3 h, 3 h or more. */
export function byDuration(rows) {
  const out = [0, 0, 0, 0];
  for (const r of rows) {
    const min = (Date.parse(r.paid_at) - Date.parse(r.entered_at)) / 60000;
    out[min < 60 ? 0 : min < 120 ? 1 : min < 180 ? 2 : 3] += qty(r);
  }
  return out;
}

/** Index of the largest value, null when all are 0. */
export function peak(values) {
  let best = null;
  values.forEach((v, i) => {
    if (v > 0 && (best == null || v > values[best])) best = i;
  });
  return best;
}

/** Share of tickets per button value (discount label), largest first. */
export function byButton(rows) {
  const m = new Map();
  for (const r of rows) {
    const k = `${r.unit_yen ?? ''}|${r.discount_label ?? ''}`;
    const cur = m.get(k) || { label: r.discount_label, unitYen: r.unit_yen, tickets: 0 };
    cur.tickets += qty(r);
    m.set(k, cur);
  }
  const all = sum([...m.values()], (x) => x.tickets);
  return [...m.values()]
    .sort((a, b) => b.tickets - a.tickets)
    .map((x) => ({ ...x, share: all ? Math.round((x.tickets / all) * 100) : 0 }));
}

/** Invoice state for the list: paid, unpaid, overdue (unpaid after the due date) or cancelled. */
export function invoiceState(inv, today) {
  if (inv.status === 'paid') return 'paid';
  if (inv.status === 'cancelled') return 'cancelled';
  if (inv.due_on && inv.due_on < today) return 'overdue';
  return 'unpaid';
}

/**
 * Bell events from what the shop can already read: invoices issued, inquiries answered, requests
 * decided. seenAt = when the shop last opened the bell (null = never).
 */
export function notices({ invoices = [], inquiries = [], machineRequests = [], changeRequests = [] }, seenAt) {
  const out = [];
  for (const i of invoices) if (i.published_at && i.status !== 'cancelled') out.push({ kind: 'invoice', at: i.published_at, href: `/portal/invoices/${i.id}`, no: i.invoice_no });
  for (const q of inquiries) if (q.status === 'closed' && q.closed_at) out.push({ kind: 'inquiry', at: q.closed_at, href: '/portal/inquiries', subject: q.subject });
  for (const r of machineRequests)
    if (['approved', 'rejected'].includes(r.status) && r.decided_at) out.push({ kind: 'request', at: r.decided_at, href: '/portal/billing', request: r.kind, status: r.status });
  for (const r of changeRequests)
    if (['approved', 'rejected'].includes(r.status) && r.reviewed_at) out.push({ kind: 'request', at: r.reviewed_at, href: '/portal/company', request: 'info', status: r.status });
  out.sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
  return out.map((n) => ({ ...n, unread: !seenAt || Date.parse(n.at) > Date.parse(seenAt) }));
}
