import { test } from 'node:test';
import assert from 'node:assert/strict';
import { periods } from '../scripts/parkingweb-download/periods.mjs';

test('previous month complete and current month to today, in JST', () => {
  assert.deepEqual(periods(new Date('2027-02-15T03:00:00Z')), [
    { from: '2027-01-01', to: '2027-01-31' },
    { from: '2027-02-01', to: '2027-02-15' },
  ]);
});

test('January: previous month is December of the year before', () => {
  assert.deepEqual(periods(new Date('2027-01-01T00:30:00+09:00')), [
    { from: '2026-12-01', to: '2026-12-31' },
    { from: '2027-01-01', to: '2027-01-01' },
  ]);
});

test('JST date is used, not UTC (00:30 JST on 1 March is still 28 Feb in UTC)', () => {
  assert.deepEqual(periods(new Date('2027-03-01T00:30:00+09:00')), [
    { from: '2027-02-01', to: '2027-02-28' },
    { from: '2027-03-01', to: '2027-03-01' },
  ]);
});
