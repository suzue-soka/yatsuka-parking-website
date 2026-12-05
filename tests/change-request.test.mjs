import test from 'node:test';
import assert from 'node:assert/strict';
import { changeStartMin, validChangeStart } from '../lib/change-request.js';

test('a settings change may start from today, never in the past', () => {
  assert.equal(changeStartMin('2026-12-06'), '2026-12-06');
  assert.equal(validChangeStart('2026-12-06', '2026-12-06'), true);
  assert.equal(validChangeStart('2026-12-05', '2026-12-06'), false);
  assert.equal(validChangeStart('', '2026-12-06'), false);
  assert.equal(validChangeStart('2027-13-40', '2026-12-06'), false);
});
