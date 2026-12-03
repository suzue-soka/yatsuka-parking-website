// Rule B application values (owner, 2026-11-29): opening hours → fee, 1–2 values per machine in yen.
import test from 'node:test';
import assert from 'node:assert/strict';
import { windowFee, stayFee, minutesForValue } from '../lib/partner-rate.js';
import { valueItems, hasValues, itemLabel } from '../lib/value-items.js';

const fd = (o) => ({ get: (k) => (k in o ? o[k] : null) });

test('fee from opening to closing at the planned rate', () => {
  assert.equal(windowFee('10:00', '19:00'), 1200); // day cap
  assert.equal(windowFee('15:00', '10:00'), 2600); // 1,200 + 600 + 800
  assert.equal(windowFee('09:00', '23:30'), 1400);
  assert.equal(stayFee(10 * 60, 60), 400); // 1 hour by day
  assert.equal(minutesForValue(400), 60);
});

test('accepts one or two values per machine, from the fee after each whole hour from opening', () => {
  const r = valueItems(fd({ open_time: '10:00', close_time: '19:00', count: '2', v_0_0: '400', v_0_1: '1200', v_1_0: '800' }));
  assert.deepEqual(r, { open: '10:00', close: '19:00', total: 1200, items: [{ values: [400, 1200] }, { values: [800] }] });
  assert.equal(hasValues(r.items), true);
  assert.equal(itemLabel(r.items[0], (v) => `${v}円`, (c) => c), '400円・1200円');
});

test('same value on both buttons is kept once', () => {
  const r = valueItems(fd({ open_time: '9:00', close_time: '18:00', count: '1', v_0_0: '400', v_0_1: '400' }));
  assert.deepEqual(r.items, [{ values: [400] }]);
  assert.equal(r.open, '09:00');
});

test('rejects off-step values, missing hours and bad counts', () => {
  const base = { open_time: '10:00', close_time: '19:00', count: '1' };
  assert.notEqual(valueItems(fd({ ...base, v_0_0: '1300' })), null); // 10:00 → 23:00: 1,200 + 1 night hour
  assert.equal(valueItems(fd({ ...base, v_0_0: '450' })), null);
  assert.equal(valueItems(fd({ ...base, v_0_0: '300' })), null); // not a whole hour
  assert.equal(valueItems(fd({ ...base, v_0_0: '1000' })), null);
  assert.equal(valueItems(fd({ ...base, v_0_0: '0' })), null);
  assert.notEqual(valueItems(fd({ ...base, v_0_0: '12000' })), null); // no fixed maximum (owner, 2026-12-03)
  assert.equal(valueItems(fd({ ...base, v_0_0: '2000' })), null); // not on the fee curve from 10:00
  assert.equal(valueItems(fd({ ...base })), null);
  assert.equal(valueItems(fd({ open_time: '', close_time: '19:00', count: '1', v_0_0: '400' })), null);
  assert.equal(valueItems(fd({ ...base, count: '6', v_0_0: '400' })), null);
});

test('older requests with discount codes still read', () => {
  assert.equal(hasValues([{ discounts: ['1h'] }]), false);
  assert.equal(itemLabel({ discounts: ['1h', '3h'] }, (v) => v, (c) => c.toUpperCase()), '1H・3H');
});

test('cost estimate: customers × validation value; value from a daytime duration', async () => {
  const { monthlyEstimate, valueForMinutes } = await import('../lib/partner-rate.js');
  assert.equal(valueForMinutes(60), 400);
  assert.equal(valueForMinutes(180), 1200);
  assert.equal(valueForMinutes(30), 200);
  assert.equal(monthlyEstimate(200, 400), 80000);
  assert.equal(monthlyEstimate(0, 400), null);
  assert.equal(monthlyEstimate('', 400), null);
  assert.equal(monthlyEstimate(1.5, 400), null);
});

test('values above the opening-hours fee (hotel case, owner 2026-12-02)', async () => {
  const { coveredMinutes } = await import('../lib/partner-rate.js');
  const r = valueItems(fd({ open_time: '15:00', close_time: '11:00', count: '1', v_0_0: '3200', v_0_1: '8400' }));
  assert.equal(r.total, 3000); // 1,200 + 600 + 1,200
  assert.deepEqual(r.items, [{ values: [3200, 8400] }]);
  const from15 = 15 * 60;
  assert.equal(coveredMinutes(from15, 1200), 7 * 60); // until 22:00 (day maximum)
  assert.equal(coveredMinutes(from15, 1600), 11 * 60); // night 100円/60分 → until 02:00
  assert.equal(coveredMinutes(from15, 3000), 31 * 60); // the day maximum again: until 22:00 the next day
  assert.equal(coveredMinutes(from15, 3200), 33 * 60); // + 2 night hours: until 00:00
  assert.equal(stayFee(from15, 92 * 60), 8400); // four nights, until 11:00 on day 5
  assert.equal(coveredMinutes(from15, 8400) >= 92 * 60, true);
});

test('value steps follow the fee curve from opening (owner, 2026-12-02)', async () => {
  const { valueSteps } = await import('../lib/value-items.js');
  const hotel = valueSteps('15:00', '11:00');
  assert.deepEqual(hotel.slice(0, 12), [400, 800, 1200, 1300, 1400, 1500, 1600, 1700, 1800, 2200, 2600, 3000]);
  assert.equal(hotel.includes(2800), false);
  assert.equal(hotel.includes(8400), true);
  assert.equal(hotel[hotel.length - 1] > 8400, true); // no 8,400円 cap (owner, 2026-12-03)
  assert.deepEqual(valueSteps('10:00', '11:30').slice(0, 3), [400, 600, 800]); // the opening-hours fee is a choice
  assert.notEqual(valueItems(fd({ open_time: '15:00', close_time: '11:00', count: '1', v_0_0: '3000' })), null);
  assert.equal(valueItems(fd({ open_time: '15:00', close_time: '11:00', count: '1', v_0_0: '2800' })), null);
});

test('全額無料 is accepted as a button value and labelled (owner, 2026-12-02)', () => {
  const r = valueItems(fd({ open_time: '15:00', close_time: '11:00', count: '1', v_0_0: '3000', v_0_1: 'full' }));
  assert.deepEqual(r.items, [{ values: [3000, 'full'] }]);
  assert.equal(itemLabel(r.items[0], (v) => `${v}円`, (c) => c), '3000円・全額無料');
  assert.equal(valueItems(fd({ open_time: '15:00', close_time: '11:00', count: '1', v_0_0: 'FULL' })), null);
});
