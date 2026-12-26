// Lending screen (owner, 2026-12-26): which loaners a shop gets, what is missing, which buttons to cover.
import test from 'node:test';
import assert from 'node:assert/strict';
import { pickLoaners, valuesMissing, buttonsToCover, loanDays } from '../lib/loaner-order.js';

// The owner's order: machine 1 = 98 400円 / 99 800円, machine 2 = 96 1,200円 / 97 1,400円
const m1 = { store_no: 98, store_no2: 99, button1_yen: 400, button2_yen: 800 };
const m2 = { store_no: 96, store_no2: 97, button1_yen: 1200, button2_yen: 1400 };
const free = [m2, m1];

test('ROOP (400円) gets machine 1, button 99 covered', () => {
  assert.deepEqual(pickLoaners(['400'], free), [98]);
  assert.deepEqual(buttonsToCover(['400'], [m1]), [{ no: 99, value: '800' }]);
});

test('ZELE (400円, 800円) gets machine 1, nothing covered', () => {
  assert.deepEqual(pickLoaners(['400', '800'], free), [98]);
  assert.deepEqual(buttonsToCover(['400', '800'], [m1]), []);
});

test('彩の森 (400円, 1,200円) gets both machines, 99 and 97 covered', () => {
  assert.deepEqual(pickLoaners(['400', '1200'], free).sort(), [96, 98]);
  assert.deepEqual(buttonsToCover(['400', '1200'], [m2, m1]).map((b) => b.no).sort(), [97, 99]);
});

test('a value no loaner has: nothing picked, and it is named as missing', () => {
  assert.deepEqual(pickLoaners(['3000'], free), []);
  assert.deepEqual(valuesMissing(['400', '3000'], [m1]), ['3000']);
});

test('a lent machine is not offered', () => {
  assert.deepEqual(pickLoaners(['400', '1200'], [m2]), []);
});

test('days since lending', () => {
  assert.equal(loanDays('2027-03-01', null, '2027-03-01'), 0);
  assert.equal(loanDays('2027-03-01', null, '2027-03-31'), 30);
  assert.equal(loanDays('2027-02-20', null, '2027-03-24'), 32);
});
