// Full-sign count management (owner, 2026-12-01).
import test from 'node:test';
import assert from 'node:assert/strict';
import { occupancy, parseCount, TOTAL_SPACES, MONTHLY_CAP, DEFAULT_TIMES_CARS, DEFAULT_OWN_CARS } from '../lib/occupancy.js';

test('the fixed numbers', () => {
  assert.equal(TOTAL_SPACES, 300);
  assert.equal(MONTHLY_CAP, 128);
  assert.equal(DEFAULT_TIMES_CARS, 2);
  assert.equal(DEFAULT_OWN_CARS, 1);
});

test('hourly capacity = 300 − 3 − monthly contracts', () => {
  assert.equal(occupancy({ contracts: 128 }).hourlyCapacity, 169);
  assert.equal(occupancy({ contracts: 110 }).hourlyCapacity, 187);
  assert.equal(occupancy({ contracts: 0 }).hourlyCapacity, 297);
});

test('hourly cars inside = all cars inside − monthly, Times and 鈴江 cars inside', () => {
  const r = occupancy({ contracts: 128, totalInside: 200, reservedInside: 100 });
  assert.equal(r.hourlyInside, 100);
  assert.deepEqual(pick(r), { hourlyLeft: 69, full: false });
  assert.equal(r.reservedAway, 31); // 128 + 3 − 100
});

test('the full sign', () => {
  assert.deepEqual(pick(occupancy({ contracts: 128, totalInside: 268, reservedInside: 100 })), { hourlyLeft: 1, full: false });
  assert.deepEqual(pick(occupancy({ contracts: 128, totalInside: 269, reservedInside: 100 })), { hourlyLeft: 0, full: true });
  assert.deepEqual(pick(occupancy({ contracts: 128, totalInside: 271, reservedInside: 100 })), { hourlyLeft: -2, full: true });
  // every reserved car inside and every hourly space taken: 300 cars
  assert.deepEqual(pick(occupancy({ contracts: 128, totalInside: 300, reservedInside: 131 })), { hourlyLeft: 0, full: true });
});

test('the same total with more monthly cars inside leaves more hourly spaces', () => {
  assert.equal(occupancy({ contracts: 120, totalInside: 200, reservedInside: 50 }).hourlyLeft, 27);
  assert.equal(occupancy({ contracts: 120, totalInside: 200, reservedInside: 120 }).hourlyLeft, 97);
});

test('warnings', () => {
  assert.equal(occupancy({ contracts: 128 }).overCap, false);
  const over = occupancy({ contracts: 129 });
  assert.equal(over.overCap, true);
  assert.equal(over.hourlyCapacity, 168); // still calculated
  assert.equal(occupancy({ contracts: 100, reservedInside: 103 }).reservedOver, false);
  assert.equal(occupancy({ contracts: 100, reservedInside: 104 }).reservedOver, true);
  assert.equal(occupancy({ contracts: 100, totalInside: 50, reservedInside: 60 }).inconsistent, true);
});

test('nothing entered yet: no result, no full sign', () => {
  assert.deepEqual(pick(occupancy({})), { hourlyLeft: null, full: null });
  assert.deepEqual(pick(occupancy({ contracts: 128 })), { hourlyLeft: null, full: null });
  assert.deepEqual(pick(occupancy({ contracts: 128, totalInside: 200 })), { hourlyLeft: null, full: null });
  assert.equal(occupancy({ totalInside: 10, reservedInside: 5 }).hourlyCapacity, null);
});

test('Times Car Share cars and 鈴江 cars are separate numbers', () => {
  const today = occupancy({ contracts: 128, timesCars: 2, ownCars: 1 });
  assert.equal(today.reserved, 131);
  assert.equal(today.hourlyCapacity, 169);
  assert.equal(occupancy({ contracts: 128, timesCars: 4, ownCars: 1 }).hourlyCapacity, 167);
  assert.equal(occupancy({ contracts: 128, timesCars: 0, ownCars: 0 }).hourlyCapacity, 172);
  assert.equal(occupancy({ contracts: 128, timesCars: null, ownCars: 1 }).hourlyCapacity, null);
  // the 128 limit is on the Park Direct contracts only
  assert.equal(occupancy({ contracts: 128, timesCars: 5, ownCars: 1 }).overCap, false);
  assert.equal(occupancy({ contracts: 100, timesCars: 4, ownCars: 1, reservedInside: 105 }).reservedOver, false);
  assert.equal(occupancy({ contracts: 100, timesCars: 4, ownCars: 1, reservedInside: 106 }).reservedOver, true);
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
