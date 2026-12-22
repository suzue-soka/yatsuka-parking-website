import test from 'node:test';
import assert from 'node:assert/strict';
import { postcodeDigits, normalizePostcode } from '../lib/postcode.js';

test('postcode with or without hyphen, half or full width', () => {
  for (const v of ['3400022', '340-0022', '３４０－００２２', '〒340-0022', ' 340ー0022 ']) assert.equal(postcodeDigits(v), '3400022');
  for (const v of ['', '340-002', '34000222', 'abc', '340--0022']) assert.equal(postcodeDigits(v), null);
});

test('saved as 340-0022; other text kept as typed', () => {
  assert.equal(normalizePostcode('3400022'), '340-0022');
  assert.equal(normalizePostcode('３４０００２２'), '340-0022');
  assert.equal(normalizePostcode(''), null);
  assert.equal(normalizePostcode('unknown'), 'unknown');
});
