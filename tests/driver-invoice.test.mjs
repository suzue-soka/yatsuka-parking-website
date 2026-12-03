import { test } from 'node:test';
import assert from 'node:assert/strict';
import { freeLines, toInt, totals } from '../lib/driver-invoice.js';

const fd = (o) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.append(k, v);
  return f;
};

test('general invoice lines: typed rows, empty rows skipped, commas and 円 accepted', () => {
  const lines = freeLines(fd({ desc_0: '看板修理費用', unit_0: '15,000円', qty_0: '1', desc_3: '', unit_3: '', qty_3: '', desc_2: '手数料', unit_2: '500', qty_2: '2' }));
  assert.deepEqual(lines, [
    { description: '看板修理費用', quantity: 1, unit_yen: 15000 },
    { description: '手数料', quantity: 2, unit_yen: 500 },
  ]);
});

test('general invoice lines: a row with a missing price is kept so the action can refuse it', () => {
  const [l] = freeLines(fd({ desc_0: '項目', unit_0: '', qty_0: '1' }));
  assert.equal(l.unit_yen, -1);
  assert.ok(Number.isNaN(toInt('1.5')));
});

test('totals: before tax adds 10%, tax included shows the tax inside', () => {
  assert.deepEqual(totals([{ quantity: 1, unit_yen: 15000 }, { quantity: 2, unit_yen: 500 }], 'exclusive'), { subtotal: 16000, tax: 1600, total: 17600 });
  assert.deepEqual(totals([{ quantity: 1, unit_yen: 2400 }], 'inclusive'), { subtotal: 2182, tax: 218, total: 2400 });
});
