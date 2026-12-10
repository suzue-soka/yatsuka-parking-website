// Partner portal dashboard figures (owner, 2026-12-10). Synthetic data only.
import test from 'node:test';
import assert from 'node:assert/strict';
import { totals, change, monthToDate, series, byWeekday, byTwoHours, byDuration, peak, byButton, invoiceState, notices, addMonths } from '../lib/portal-analytics.js';

// JST wall clock → ISO (UTC)
const at = (d, hm) => new Date(Date.parse(`${d}T${hm}:00+09:00`)).toISOString();
const row = (d, inHm, outHm, yen, extra = {}) => ({ entered_at: at(d, inHm), paid_at: at(d, outHm), quantity: 1, discount_yen: yen, discount_label: '1時間', unit_yen: 400, ...extra });

test('totals: tickets, parking cost, average cost per ticket', () => {
  assert.deepEqual(totals([row('2027-03-01', '10:00', '11:00', 400), row('2027-03-01', '10:00', '11:00', 300)]), { tickets: 2, cost: 700, avg: 350 });
  assert.deepEqual(totals([]), { tickets: 0, cost: 0, avg: null });
  assert.equal(totals([row('2027-03-01', '10:00', '11:00', 800, { quantity: 2 })]).avg, 400);
});

test('change: percent, none without a base', () => {
  assert.equal(change(112, 100), 12);
  assert.equal(change(5, 0), null);
  assert.equal(change(null, 3), null);
});

test('month to date compares with the same days of last month', () => {
  const rows = [
    row('2027-03-01', '10:00', '11:00', 400),
    row('2027-03-05', '10:00', '11:00', 400),
    row('2027-03-06', '10:00', '11:00', 400), // after today: not counted
    row('2027-02-03', '10:00', '11:00', 400),
    row('2027-02-06', '10:00', '11:00', 400), // after the same day: not counted
  ];
  const m = monthToDate(rows, '2027-03-05');
  assert.equal(m.now.tickets, 2);
  assert.equal(m.before.tickets, 1);
  assert.equal(m.change.tickets, 100);
  assert.equal(m.prevYm, '2027-02');
});

test('a payment just after midnight JST belongs to the new day', () => {
  const rows = [row('2027-03-01', '23:00', '00:10', 400)];
  rows[0].paid_at = at('2027-03-02', '00:10');
  const s = series(rows, '2027-03-02', '30d');
  assert.equal(s.at(-1).key, '2027-03-02');
  assert.equal(s.at(-1).tickets, 1);
});

test('series: 30 days, 6 and 12 months', () => {
  assert.equal(series([], '2027-07-20', '30d').length, 30);
  const six = series([row('2027-02-10', '10:00', '11:00', 400)], '2027-07-20', '6m');
  assert.deepEqual(six.map((p) => p.key), ['2027-02', '2027-03', '2027-04', '2027-05', '2027-06', '2027-07']);
  assert.equal(six[0].tickets, 1);
  assert.equal(series([], '2027-07-20', '1y')[0].key, '2026-08');
  assert.equal(addMonths('2027-01', -1), '2026-12');
});

test('patterns: weekday, entry and exit bands, duration', () => {
  // 2027-03-06 is a Saturday
  const rows = [row('2027-03-06', '13:10', '14:40', 400), row('2027-03-06', '09:00', '12:30', 800), row('2027-03-08', '19:59', '20:30', 400)];
  assert.deepEqual(byWeekday(rows), [1, 0, 0, 0, 0, 2, 0]);
  assert.equal(byTwoHours(rows, 'entered_at')[6], 1); // 13:10 → 12-14
  assert.equal(byTwoHours(rows, 'paid_at')[7], 1); // 14:40 → 14-16
  assert.equal(byTwoHours(rows, 'entered_at')[9], 1); // 19:59 → 18-20
  assert.deepEqual(byDuration(rows), [1, 1, 0, 1]);
  assert.equal(peak(byWeekday(rows)), 5);
  assert.equal(peak([0, 0]), null);
});

test('buttons: share per value, largest first', () => {
  const b = byButton([row('2027-03-06', '10:00', '11:00', 400), row('2027-03-06', '10:00', '11:00', 400), row('2027-03-06', '10:00', '12:00', 800, { unit_yen: 800, discount_label: '2時間' })]);
  assert.equal(b[0].unitYen, 400);
  assert.equal(b[0].share, 67);
  assert.equal(b[1].share, 33);
});

test('invoice state: overdue only when unpaid after the due date', () => {
  assert.equal(invoiceState({ status: 'published', due_on: '2027-03-25' }, '2027-03-25'), 'unpaid');
  assert.equal(invoiceState({ status: 'published', due_on: '2027-03-25' }, '2027-03-26'), 'overdue');
  assert.equal(invoiceState({ status: 'paid', due_on: '2027-03-25' }, '2027-04-30'), 'paid');
  assert.equal(invoiceState({ status: 'cancelled' }, '2027-04-30'), 'cancelled');
});

test('bell: issued invoices, answered inquiries, decided requests; unread after last open', () => {
  const n = notices({
    invoices: [{ id: 'a', invoice_no: 'PKY-PS-202703-000001', status: 'published', published_at: '2027-03-01T00:00:00Z' }, { id: 'b', status: 'draft', published_at: null }],
    inquiries: [{ status: 'closed', closed_at: '2027-03-03T00:00:00Z', subject: 'ロール紙' }, { status: 'open', closed_at: null }],
    machineRequests: [{ kind: 'change', status: 'approved', decided_at: '2027-03-02T00:00:00Z' }, { kind: 'additional', status: 'pending', decided_at: null }],
    changeRequests: [{ status: 'rejected', reviewed_at: '2027-02-27T00:00:00Z' }],
  }, '2027-03-01T12:00:00Z');
  assert.deepEqual(n.map((x) => x.kind), ['inquiry', 'request', 'invoice', 'request']);
  assert.deepEqual(n.map((x) => x.unread), [true, true, false, false]);
  assert.equal(notices({ invoices: [{ id: 'a', status: 'paid', published_at: '2027-03-01T00:00:00Z' }] }, null)[0].unread, true);
});
