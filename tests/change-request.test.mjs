import test from 'node:test';
import assert from 'node:assert/strict';
import { changeStartMin, validChangeStart } from '../lib/change-request.js';

test('a settings change starts at least one month ahead', () => {
  assert.equal(changeStartMin('2026-12-06'), '2027-01-06');
  assert.equal(changeStartMin('2027-01-31'), '2027-02-28');
  assert.equal(changeStartMin('2027-11-30'), '2027-12-30');
  assert.equal(validChangeStart('2027-01-06', '2026-12-06'), true);
  assert.equal(validChangeStart('2027-01-05', '2026-12-06'), false);
  assert.equal(validChangeStart('', '2026-12-06'), false);
  assert.equal(validChangeStart('2027-13-40', '2026-12-06'), false);
});
