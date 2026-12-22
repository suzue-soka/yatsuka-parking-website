import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizePhone } from '../lib/phone.js';

test('full-width and bracketed numbers become half width with hyphens', () => {
  assert.equal(normalizePhone('０４８（１１１）２２２２'), '048-111-2222');
  assert.equal(normalizePhone('048(111)2222'), '048-111-2222');
  assert.equal(normalizePhone('(048)111-2222'), '048-111-2222');
  assert.equal(normalizePhone('０４８ー１１１ー２２２２'), '048-111-2222');
  assert.equal(normalizePhone('048 111 2222'), '048-111-2222');
  assert.equal(normalizePhone('　048－111－2222　'), '048-111-2222');
});

test('numbers already written well stay as they are', () => {
  assert.equal(normalizePhone('048-924-2401'), '048-924-2401');
  assert.equal(normalizePhone('0489242401'), '0489242401');
  assert.equal(normalizePhone('+81 48 924 2401'), '+81-48-924-2401');
  assert.equal(normalizePhone(''), '');
  assert.equal(normalizePhone(null), '');
});
