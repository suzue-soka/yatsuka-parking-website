import test from 'node:test';
import assert from 'node:assert/strict';
import { retentionCutoffs } from '../lib/document-retention.js';

test('approved documents are kept 1 year, rejected 3 months', () => {
  const c = retentionCutoffs(new Date('2027-06-15T00:00:00Z'));
  assert.equal(c.approvedBefore, '2026-06-15T00:00:00.000Z');
  assert.equal(c.rejectedBefore, '2027-03-15T00:00:00.000Z');
  // What is kept of a rejected application: 3 years (Jose 2026-12-22)
  assert.equal(c.rejectedRecordBefore, '2024-06-15T00:00:00.000Z');
});

test('rejected applicants older than 3 months are erased once, through the database function', async () => {
  const { runRejectedErasure } = await import('../lib/document-retention.js');
  const calls = [];
  const q = { select: () => q, eq: (...a) => (calls.push(['eq', ...a]), q), is: (...a) => (calls.push(['is', ...a]), q), lt: async (...a) => (calls.push(['lt', ...a]), { data: [{ id: 'r1' }, { id: 'r2' }], error: null }) };
  const admin = { from: () => q, rpc: async (fn, args) => (calls.push([fn, args.p_partner]), { data: args.p_partner === 'r1', error: null }) };
  const res = await runRejectedErasure(admin, new Date('2026-12-22T00:00:00Z'));
  assert.deepEqual(res, { erased: 1, failed: [] });
  assert.deepEqual(calls, [
    ['eq', 'status', 'rejected'],
    ['is', 'personal_data_erased_at', null],
    ['lt', 'rejected_at', '2026-09-22T00:00:00.000Z'],
    ['erase_rejected_applicant', 'r1'],
    ['erase_rejected_applicant', 'r2'],
  ]);
});
