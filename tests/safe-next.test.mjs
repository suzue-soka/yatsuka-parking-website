import test from 'node:test';
import assert from 'node:assert/strict';
import { safeNext } from '../lib/safe-next.js';

test('same-site paths pass', () => {
  for (const p of ['/portal', '/portal/invoices/12', '/admin/hourly?x=1&y=2', '/portal#top']) assert.equal(safeNext(p), p);
});

test('other sites and odd values are refused (audit finding 3)', () => {
  for (const p of ['//evil.example', '/\\evil.example', '/\t/evil.example', '/\n/evil.example', 'https://evil.example', 'evil', '', null, undefined, '/ok\\x'])
    assert.equal(safeNext(p), null, String(p));
});
