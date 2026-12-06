// Admin revenue page figures (owner, 2026-12-06). Synthetic data only.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildRevenue, addMonths, fiscalStart, pct, remittanceItemKind } from '../lib/revenue.js';

test('months: arithmetic and fiscal year from April', () => {
  assert.equal(addMonths('2026-11', -11), '2025-12');
  assert.equal(addMonths('2026-12', 1), '2027-01');
  assert.equal(fiscalStart('2026-11'), '2026-04');
  assert.equal(fiscalStart('2027-03'), '2026-04');
  assert.equal(fiscalStart('2027-04'), '2027-04');
});

test('revenue: last complete month, 12 months, each source in its month', () => {
  const r = buildRevenue({
    remittances: [{ month: '2026-11', total_yen: 580800 }, { month: '2026-10', total_yen: 500000 }, { month: '2026-12', total_yen: 999 }],
    invoices: [{ period_month: '2026-11-01', total_yen: 12000 }, { period_month: '2025-11-01', total_yen: 10000 }],
    receipts: [{ period_month: '2026-11-01', amount_yen: 198000 }, { period_month: '2026-11-01', amount_yen: 165000 }, { period_month: '2026-03-01', amount_yen: 198000 }],
    fixed: [{ monthly_yen: 33000, from_month: '2026-09-01', to_month: null }, { monthly_yen: 1000, from_month: '2026-01-01', to_month: '2026-02-01' }],
  }, '2026-12-06');
  assert.equal(r.month, '2026-11');
  assert.equal(r.months.length, 12);
  assert.equal(r.months[0].ym, '2025-12');
  const nov = r.months[11];
  assert.deepEqual([nov.ym, nov.hourly, nov.pd, nov.qr, nov.flat, nov.other, nov.total], ['2026-11', 0, 580800, 12000, 363000, 33000, 988800]);
  assert.equal(nov.lastYear, 10000);
  assert.equal(r.prev, 500000 + 33000);
  assert.equal(r.lastYear, 10000);
  assert.equal(r.months.find((m) => m.ym === '2026-08').other, 0);
  assert.equal(r.months.find((m) => m.ym === '2026-02').other, 1000);
  // April to November 2026: Park Direct 2 months, invoice, flat-fee November, car share 3 months.
  assert.equal(r.fiscalFrom, '2026-04');
  assert.equal(r.fiscalTotal, 580800 + 500000 + 12000 + 363000 + 33000 * 3);
});

test('revenue: no rows gives zeros and no comparison', () => {
  const r = buildRevenue({}, '2027-01-15');
  assert.equal(r.month, '2026-12');
  assert.ok(r.months.every((m) => m.total === 0));
  assert.equal(pct(0, r.prev), '—');
  assert.equal(pct(110, 100), '+10.0%');
  assert.equal(pct(90, 100), '−10.0%');
});

test('transfer item labels from Park Direct\'s file', () => {
  assert.deepEqual(remittanceItemKind('2026年12月分賃料合計'), { kind: 'next', month: '2026-12' });
  assert.deepEqual(remittanceItemKind('2026年12月分以外の賃料合計'), { kind: 'other' });
  assert.deepEqual(remittanceItemKind('保管場所使用承諾証明書発行料合計'), { kind: 'cert' });
  assert.deepEqual(remittanceItemKind('保管場所使用承諾証明書代行発行料'), { kind: 'offset' });
  assert.deepEqual(remittanceItemKind('その他'), { kind: 'raw' });
});
