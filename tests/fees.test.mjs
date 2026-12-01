import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calculateFee, toMinutes, formatDuration, formatDateTime } from '../lib/fees.js';

const fee = (a, b) => calculateFee(toMinutes(...a), toMinutes(...b));

test('daytime partial units round up', () => {
  assert.equal(fee(['2026-11-20', 10, 0], ['2026-11-20', 13, 30]).total, 1100);
  assert.equal(fee(['2026-11-20', 10, 0], ['2026-11-20', 10, 41]).total, 300);
});

test('daytime maximum 1,200円', () => {
  assert.equal(fee(['2026-11-20', 9, 0], ['2026-11-20', 21, 0]).total, 1200);
});

test('crossing 22:00: units continue from entry; each unit at the rate of the period it starts in', () => {
  const r = fee(['2026-11-20', 21, 50], ['2026-11-20', 22, 25]);
  assert.equal(r.day, 100); // 21:50-22:10
  assert.equal(r.night, 100); // 22:10-
  // 21:45-22:05 is one daytime unit (not 200円 as it would be if units restarted at 22:00).
  assert.equal(fee(['2026-11-20', 21, 45], ['2026-11-20', 22, 5]).total, 100);
});

// Rule A (owner, 2026-12-01): matches the current pay machine.
test('2:59 to 11:33 at today\'s rates is 1,400円, as the current machine charges', () => {
  const r = fee(['2026-11-20', 2, 59], ['2026-11-20', 11, 33]);
  assert.equal(r.night, 600); // 2:59-8:59, 6 units, max 600
  assert.equal(r.day, 800); // 8:59-11:33, 154 min, 8 units
  assert.equal(r.total, 1400);
  assert.equal(r.rows[0].end, toMinutes('2026-11-20', 8, 59));
  assert.equal(r.rows[1].start, toMinutes('2026-11-20', 8, 59));
});

test('rule A with the 15-minute daytime unit from 2027-02-02', () => {
  // night 2:59-8:59 600円 (max) + day 8:59-11:33, 154 min = 11 units of 15 min, 1,100円
  assert.equal(fee(['2027-03-02', 2, 59], ['2027-03-02', 11, 33]).total, 1700);
  // 21:45-22:00 one daytime unit + 22:00-22:10 one night unit
  assert.equal(fee(['2027-03-02', 21, 45], ['2027-03-02', 22, 10]).total, 200);
  // a night unit begun at 7:30 runs to 8:30; day units from 8:30
  const r = fee(['2027-03-02', 7, 30], ['2027-03-02', 9, 0]);
  assert.equal(r.night, 100);
  assert.equal(r.day, 200);
});

test('evening to next morning', () => {
  const r = fee(['2026-11-20', 20, 0], ['2026-11-21', 9, 0]);
  assert.equal(r.total, 1500);
  assert.equal(r.rows.length, 3);
  assert.equal(r.rows[1].capped, true);
});

test('night only, hourly units', () => {
  assert.equal(fee(['2026-11-20', 23, 0], ['2026-11-21', 2, 30]).total, 400);
});

test('night maximum across year end', () => {
  assert.equal(fee(['2026-12-31', 23, 30], ['2027-01-01', 7, 30]).total, 600);
});

test('two full days', () => {
  assert.equal(fee(['2026-11-20', 8, 0], ['2026-11-22', 8, 0]).total, 3600);
});

test('errors', () => {
  assert.equal(fee(['2026-11-20', 10, 0], ['2026-11-20', 9, 0]).error, 'order');
  // No upper limit (owner, 2026-11-26): any range is calculated; over 48 hours only adds a notice.
  const month = fee(['2026-11-01', 10, 0], ['2026-12-05', 9, 0]);
  assert.equal(month.error, undefined);
  assert.equal(month.long, true);
  assert.equal(fee(['2026-11-01', 10, 0], ['2026-11-03', 10, 0]).long, false);
  assert.equal(fee(['2026-11-01', 10, 0], ['2026-11-03', 10, 1]).long, true);
  const year = fee(['2026-01-01', 0, 0], ['2027-01-01', 0, 0]);
  assert.equal(year.error, undefined);
  assert.equal(year.total, 657200); // 365 days x 1,200 + 600 + 364 nights x 600 + 200 (22:00 to 0:00)
  assert.equal(fee(['0002-11-01', 10, 0], ['2026-11-01', 11, 0]).error, 'invalid');
  assert.equal(calculateFee(toMinutes('', 1, 1), 10).error, 'invalid');
  assert.ok(Number.isNaN(toMinutes('2026-11-20', 24, 0)));
});

test('duration format', () => {
  assert.equal(formatDuration(210), '3時間30分');
  assert.equal(formatDuration(2880), '2日');
  assert.equal(formatDuration(1), '1分');
});

test('durations and dates are localised', () => {
  assert.equal(formatDuration(210, 'en'), '3 h 30 min');
  assert.equal(formatDuration(1440, 'en'), '1 day');
  assert.equal(formatDuration(1500, 'zh'), '1天1小时');
  const t = toMinutes('2026-01-15', '10', '05');
  assert.equal(formatDateTime(t), '1/15（木）10:05');
  assert.equal(formatDateTime(t, 'en'), 'Thu 1/15 10:05');
  assert.equal(formatDateTime(t, 'zh'), '1/15（周四）10:05');
});

// 入庫後20分以内無料 (owner, 2026-11-17)
test('from 2027-02-02 stays of 20 minutes or less are free; longer stays are charged from the start', () => {
  assert.equal(fee(['2027-03-02', 10, 0], ['2027-03-02', 10, 20]).total, 0);
  assert.equal(fee(['2027-03-02', 10, 0], ['2027-03-02', 10, 21]).total, 200);
  assert.equal(fee(['2027-03-02', 23, 50], ['2027-03-03', 0, 10]).total, 0);
});

test('before 2027-02-02 only 5 minutes are free', () => {
  assert.equal(fee(['2026-12-02', 10, 0], ['2026-12-02', 10, 5]).total, 0);
  assert.equal(fee(['2026-12-02', 10, 0], ['2026-12-02', 10, 15]).total, 100);
  assert.equal(fee(['2027-02-01', 23, 55], ['2027-02-02', 0, 10]).total, 100);
});

// 昼間 15分100円 from 2027-02-02 (owner, 2026-12-01); caps and the night rate unchanged.
test('from 2027-02-02 the daytime unit is 15 minutes', () => {
  assert.equal(fee(['2027-02-02', 10, 0], ['2027-02-02', 11, 0]).total, 400);
  assert.equal(fee(['2027-02-02', 10, 0], ['2027-02-02', 13, 0]).total, 1200);
  assert.equal(fee(['2027-02-02', 9, 0], ['2027-02-02', 21, 0]).total, 1200);
  assert.equal(fee(['2027-02-02', 23, 0], ['2027-02-03', 2, 30]).total, 400);
  assert.equal(fee(['2027-02-01', 10, 0], ['2027-02-01', 11, 0]).total, 300);
});
