// Opening hours by period (owner, 2026-12-06): lunch break, weekdays, public holidays; the simulator
// calculates with the longest period.
import test from 'node:test';
import assert from 'node:assert/strict';
import { longestPeriod, cleanSchedule, scheduleText, closedDaysText, periodMinutes } from '../lib/schedule.js';
import { hoursForValue, parseTime } from '../lib/partner-rate.js';

const wk = ['mon', 'tue', 'wed', 'thu', 'fri'];
const clinic = [
  { days: wk, open: '09:00', close: '12:30' },
  { days: wk, open: '15:00', close: '20:00' },
  { days: ['sat'], open: '09:00', close: '14:00' },
];

test('the longest period is used; the first one wins a tie', () => {
  assert.deepEqual(longestPeriod(clinic), clinic[1]);
  assert.equal(periodMinutes({ open: '17:00', close: '02:00' }), 540);
  assert.equal(periodMinutes({ open: '10:00', close: '10:00' }), 1440);
  assert.equal(longestPeriod([{ days: ['mon'], open: '', close: '10:00' }]), null);
});

test('text for the record and the closed days', () => {
  assert.equal(scheduleText('ja', clinic), '月〜金 09:00〜12:30／15:00〜20:00、土 09:00〜14:00');
  assert.equal(closedDaysText('ja', clinic), '日・祝');
  const every = [{ days: ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun', 'hol'], open: '10:00', close: '20:00' }];
  assert.equal(scheduleText('ja', every), '10:00〜20:00');
  assert.equal(closedDaysText('ja', every), '');
});

test('incomplete or unknown periods are refused', () => {
  assert.equal(cleanSchedule('x'), null);
  assert.equal(cleanSchedule([{ days: [], open: '10:00', close: '20:00' }]), null);
  assert.equal(cleanSchedule([{ days: ['mon'], open: '10:00', close: '' }]), null);
  assert.deepEqual(cleanSchedule(JSON.stringify([{ days: ['hol', 'mon', 'x'], open: '10:00', close: '20:00' }])), [{ days: ['mon', 'hol'], open: '10:00', close: '20:00' }]);
});

test('hours a value pays, from opening', () => {
  const ten = parseTime('10:00');
  assert.deepEqual(hoursForValue(ten, 400), [1, 1]);
  assert.deepEqual(hoursForValue(ten, 800), [2, 2]);
  assert.deepEqual(hoursForValue(ten, 1200), [3, 12]);
  assert.deepEqual(hoursForValue(ten, 1300), [13, 13]);
});
