import { test } from 'node:test';
import assert from 'node:assert/strict';
import { noticeDeadline, effectiveTo, contractFor, flatShop } from '../lib/flat-fee.js';

// Same cases as the rolled-back test of private.flat_fee_end (2026-12-16).
const c = { from_month: '2027-02-01', to_month: '2028-01-01', auto_renew: true, notice_months: 3 };

test('notice deadline is the last day of the month 3 months before the end', () => {
  assert.equal(noticeDeadline('2028-01-01', 3), '2027-10-31');
});

test('renewal follows the notice deadline', () => {
  assert.equal(effectiveTo({ ...c, auto_renew: false }, '2027-12-01'), '2028-01-01');
  assert.equal(effectiveTo(c, '2027-10-31'), '2028-01-01');
  assert.equal(effectiveTo(c, '2027-11-01'), '2029-01-01');
  assert.equal(effectiveTo({ ...c, end_notice_on: '2027-10-31' }, '2029-06-01'), '2028-01-01');
  assert.equal(effectiveTo({ ...c, end_notice_on: '2027-11-15' }, '2029-06-01'), '2029-01-01');
  assert.equal(effectiveTo(c, '2031-03-10'), '2032-01-01');
  assert.equal(effectiveTo({ ...c, to_month: null, auto_renew: false }, '2031-03-10'), null);
});

test('contract covering a month after renewals', () => {
  const old = { from_month: '2025-01-01', to_month: '2025-12-01', auto_renew: true, notice_months: 3 };
  assert.ok(contractFor([old], '2026-12-15', '2026-12-16'));
  assert.ok(contractFor([old], '2027-12-15', '2026-12-16'));
  assert.equal(contractFor([old], '2028-01-15', '2026-12-16'), null);
  const ended = { ...old, end_notice_on: '2026-09-30', end_notice_by: 'partner' };
  assert.ok(contractFor([ended], '2026-12-15', '2026-12-16'));
  assert.equal(contractFor([ended], '2027-01-15', '2026-12-16'), null);
});

test('flat-fee shop: contract in force or upcoming, not after it ended', () => {
  assert.equal(flatShop([c], '2026-12-16'), c);
  assert.equal(flatShop([{ ...c, auto_renew: false }], '2028-02-01'), null);
  assert.equal(flatShop([], '2026-12-16'), null);
});
