import { test } from 'node:test';
import assert from 'node:assert/strict';
import { period, previousMonth, invoicesExist } from '../scripts/parkingweb-download/periods.mjs';

test('last 72 hours, JST, once the previous month is invoiced', () => {
  assert.deepEqual(period(new Date('2027-02-15T13:00:00+09:00'), ['2027-01']), { from: '2027-02-12T13:00', to: '2027-02-15T13:00', fullMonth: null });
});

test('from the 1st: whole previous month up to now until it is invoiced', () => {
  assert.deepEqual(period(new Date('2027-03-01T01:00:00+09:00'), ['2027-01']), { from: '2027-02-01T00:00', to: '2027-03-01T01:00', fullMonth: '2027-02' });
  assert.deepEqual(period(new Date('2027-03-02T07:00:00+09:00'), ['2027-01']), { from: '2027-02-01T00:00', to: '2027-03-02T07:00', fullMonth: '2027-02' });
});

test('January: previous month is December; JST date, not UTC', () => {
  assert.equal(previousMonth(new Date('2027-01-01T01:00:00+09:00')), '2026-12');
  assert.equal(previousMonth(new Date('2027-03-01T00:30:00+09:00')), '2027-02');
});

test('invoices exist when the site drafted, published or already had them', () => {
  for (const s of ['drafted', 'published', 'already']) assert.equal(invoicesExist({ status: s }), true);
  for (const s of ['incomplete', 'error']) assert.equal(invoicesExist({ status: s }), false);
  assert.equal(invoicesExist(null), false);
});
