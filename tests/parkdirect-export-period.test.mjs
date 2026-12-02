// Period of the automatic Park Direct customer list export (owner, 2026-12-02): last 12 months, JST.
import test from 'node:test';
import assert from 'node:assert/strict';
import { exportPeriod } from '../scripts/parkdirect-sync/park-direct-site.mjs';

test('last 12 months up to today in Japan time', () => {
  assert.deepEqual(exportPeriod(new Date('2026-12-02T10:00:00Z')), { from: '2025/12/03', to: '2026/12/02' });
  // 2026-12-02 15:30 UTC is already 2026-12-03 00:30 in Japan
  assert.deepEqual(exportPeriod(new Date('2026-12-02T15:30:00Z')), { from: '2025/12/04', to: '2026/12/03' });
  assert.deepEqual(exportPeriod(new Date('2028-02-29T01:00:00Z')), { from: '2027/03/02', to: '2028/02/29' });
});
