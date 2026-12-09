import test from 'node:test';
import assert from 'node:assert/strict';
import { retentionCutoffs } from '../lib/document-retention.js';

test('approved documents are kept 1 year, rejected 3 months', () => {
  const c = retentionCutoffs(new Date('2027-06-15T00:00:00Z'));
  assert.equal(c.approvedBefore, '2026-06-15T00:00:00.000Z');
  assert.equal(c.rejectedBefore, '2027-03-15T00:00:00.000Z');
});
