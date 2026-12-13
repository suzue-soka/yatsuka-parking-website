import test from 'node:test';
import assert from 'node:assert/strict';
import { stillOpen } from '../lib/machine-requests.js';

const app = { id: 1, kind: 'application' };
const extra = { id: 2, kind: 'additional' };
const change = { id: 3, kind: 'change', start_on: '2026-12-20' };
const buttons = [{ store_no: 3, request_id: 2 }, { store_no: 4, request_id: 2 }];
const ids = (l) => l.map((r) => r.id);

test('a shop that is not in service yet sees every approved request', () => {
  assert.deepEqual(ids(stillOpen([app, extra], { active: false, today: '2026-12-13' })), [1, 2]);
});
test('extra machines stay open until one of their buttons gives a ticket', () => {
  const o = { active: true, today: '2026-12-13', buttons };
  assert.deepEqual(ids(stillOpen([app, extra], { ...o, tickets: [{ store_no: 1 }] })), [2]);
  assert.deepEqual(ids(stillOpen([app, extra], { ...o, tickets: [{ store_no: 4 }] })), []);
});
test('a settings change is open up to its start date', () => {
  assert.deepEqual(ids(stillOpen([change], { active: true, today: '2026-12-20' })), [3]);
  assert.deepEqual(ids(stillOpen([change], { active: true, today: '2026-12-21' })), []);
  assert.deepEqual(ids(stillOpen([{ ...change, start_on: null }], { active: true, today: '2026-12-21' })), []);
});
