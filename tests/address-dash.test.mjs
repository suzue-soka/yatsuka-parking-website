import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeAddressDash } from '../lib/address-dash.js';

test('dashes between digits become half-width hyphens (owner, 2026-12-26)', () => {
  assert.equal(normalizeAddressDash('谷塚町1ｰ2ｰ3'), '谷塚町1-2-3');
  assert.equal(normalizeAddressDash('瀬崎1ー7－20'), '瀬崎1-7-20');
  assert.equal(normalizeAddressDash('１‐２−３'), '１-２-３');
});

test('anything else is left as typed', () => {
  assert.equal(normalizeAddressDash('ライオンズタワー谷塚3F3B'), 'ライオンズタワー谷塚3F3B');
  assert.equal(normalizeAddressDash('メゾンー1'), 'メゾンー1');
  assert.equal(normalizeAddressDash('1-2-3'), '1-2-3');
  assert.equal(normalizeAddressDash(null), '');
});
