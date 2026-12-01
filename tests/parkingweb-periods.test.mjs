import { test } from 'node:test';
import assert from 'node:assert/strict';
import { period } from '../scripts/parkingweb-download/periods.mjs';

test('today and the two days before, in JST', () => {
  assert.deepEqual(period(new Date('2027-02-15T03:00:00Z')), { from: '2027-02-13', to: '2027-02-15' });
});

test('01:00 JST on the 1st crosses the month end (JST date, not UTC)', () => {
  assert.deepEqual(period(new Date('2027-03-01T01:00:00+09:00')), { from: '2027-02-27', to: '2027-03-01' });
  assert.deepEqual(period(new Date('2027-01-01T01:00:00+09:00')), { from: '2026-12-30', to: '2027-01-01' });
});
