// Full-sign count management (owner, 2026-12-01).
import test from 'node:test';
import assert from 'node:assert/strict';
import { occupancy, parseCount, TOTAL_SPACES, MONTHLY_CAP, ALWAYS_ENTER_TOTAL } from '../lib/occupancy.js';

test('the fixed numbers', () => {
  assert.equal(TOTAL_SPACES, 300);
  assert.equal(MONTHLY_CAP, 128);
  assert.equal(ALWAYS_ENTER_TOTAL, 3);
});

test('hourly capacity = 300 − 3 − monthly contracts', () => {
  assert.equal(occupancy({ contracts: 128 }).hourlyCapacity, 169);
  assert.equal(occupancy({ contracts: 110 }).hourlyCapacity, 187);
  assert.equal(occupancy({ contracts: 0 }).hourlyCapacity, 297);
});

test('hourly spaces left and the full sign', () => {
  assert.deepEqual(pick(occupancy({ contracts: 128, hourlyInside: 100 })), { hourlyLeft: 69, full: false });
  assert.deepEqual(pick(occupancy({ contracts: 128, hourlyInside: 168 })), { hourlyLeft: 1, full: false });
  assert.deepEqual(pick(occupancy({ contracts: 128, hourlyInside: 169 })), { hourlyLeft: 0, full: true });
  assert.deepEqual(pick(occupancy({ contracts: 128, hourlyInside: 171 })), { hourlyLeft: -2, full: true });
});

test('monthly cars inside do not change the result', () => {
  const a = occupancy({ contracts: 120, hourlyInside: 150, monthlyInside: 0 });
  const b = occupancy({ contracts: 120, hourlyInside: 150, monthlyInside: 120 });
  assert.equal(a.hourlyLeft, 27);
  assert.equal(b.hourlyLeft, 27);
  assert.equal(a.monthlyAway, 120);
  assert.equal(b.monthlyAway, 0);
});

test('warnings: above 128 contracts, more monthly cars inside than contracts', () => {
  assert.equal(occupancy({ contracts: 128 }).overCap, false);
  const over = occupancy({ contracts: 129, hourlyInside: 0 });
  assert.equal(over.overCap, true);
  assert.equal(over.hourlyCapacity, 168); // still calculated
  assert.equal(occupancy({ contracts: 100, monthlyInside: 101 }).monthlyOverContracts, true);
  assert.equal(occupancy({ contracts: 100, monthlyInside: 100 }).monthlyOverContracts, false);
});

test('nothing entered yet: no result, no full sign', () => {
  assert.deepEqual(pick(occupancy({})), { hourlyLeft: null, full: null });
  assert.deepEqual(pick(occupancy({ contracts: 128 })), { hourlyLeft: null, full: null });
  assert.equal(occupancy({ hourlyInside: 10 }).hourlyCapacity, null);
});

test('counts typed in the form', () => {
  assert.equal(parseCount('128'), 128);
  assert.equal(parseCount(' 0 '), 0);
  assert.equal(parseCount(''), null);
  assert.equal(parseCount('-1'), null);
  assert.equal(parseCount('12.5'), null);
  assert.equal(parseCount('abc'), null);
});

function pick(r) {
  return { hourlyLeft: r.hourlyLeft, full: r.full };
}
