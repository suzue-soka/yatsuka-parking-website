import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseReport, splitCsvLine, toIsoJst } from '../lib/parkingweb.js';

// Made-up sample in the same layout as the ParkingWeb export (two pages, two 店No.).
const PAGE_HEADER = [
  '掛売割引利用明細,,,,,,,',
  ',,,,,,,',
  '駐車場：谷塚駅東口共同駐車場,,,,,,,',
  '出力形式：割引毎の精算単位,,,,,,,',
  '対象期間：2026年01月01日 (木) 00:00 ～2026年01月31日 (土) 23:59,,,,,,,印刷日時：2026年02月02日 15:11',
  '券種別,,店No.,精算日時,入庫日時,,枚数／回数,割引額（円）',
];
const SAMPLE = [
  ...PAGE_HEADER,
  'テスト店A,,3,2026/1/2 12:32,2026/1/2 12:17,,1,100',
  'テスト店A,,3,2026/1/2 12:52,2026/1/2 12:24,,1,200',
  ',,,,小計,,2,300',
  ...PAGE_HEADER,
  'テスト店B,,9,2026/1/13 22:20,2026/1/13 10:43,,1,"1,300"',
  'テスト店B,,9,2026/1/13 22:20,2026/1/13 10:43,,1,"1,300"',
  ',,,,小計,,2,"2,600"',
  ',,,,,,,',
  '合計,,,,,,4,"2,900"',
].join('\r\n');

test('parses rows, skips repeated page headers, checks totals', () => {
  const r = parseReport(SAMPLE);
  assert.deepEqual(r.problems, []);
  assert.equal(r.rows.length, 4);
  assert.deepEqual(r.total, { count: 4, amount: 2900 });
  assert.equal(r.period.from, '2026-01-01T00:00:00+09:00');
  assert.equal(r.rows[2].discountYen, 1300);
  assert.equal(r.rows[0].paidAt, '2026-01-02T12:32:00+09:00');
});

test('keeps identical rows (no transaction ID in ParkingWeb)', () => {
  const r = parseReport(SAMPLE);
  const same = r.rows.filter((x) => x.storeNo === 9);
  assert.equal(same.length, 2);
});

test('reports a subtotal mismatch', () => {
  const bad = SAMPLE.replace(',,,,小計,,2,300', ',,,,小計,,2,400');
  const r = parseReport(bad);
  assert.ok(r.problems.some((p) => p.includes('店No.3')));
});

test('reports a missing total', () => {
  const r = parseReport(SAMPLE.replace('合計,,,,,,4,"2,900"', ''));
  assert.ok(r.problems.includes('合計 row missing'));
});

test('helpers', () => {
  assert.deepEqual(splitCsvLine('a,"1,308",b'), ['a', '1,308', 'b']);
  assert.equal(toIsoJst('2026/1/5 8:52'), '2026-01-05T08:52:00+09:00');
  assert.equal(toIsoJst('nonsense'), null);
});

// A copy saved again in Excel (owner, 2026-11-17): UTF-8 and US-style dates.
test('Excel copy: UTF-8 text and month/day/year dates are accepted', async () => {
  const { decodeReport } = await import('../lib/parkingweb.js');
  const excel = SAMPLE.replace(/2026\/1\/(\d{1,2}) /g, '1/$1/2026 ');
  const r = parseReport(decodeReport(new TextEncoder().encode('﻿' + excel)));
  assert.deepEqual(r.problems, []);
  assert.equal(r.rows.length, 4);
  assert.equal(r.rows[2].paidAt, '2026-01-13T22:20:00+09:00');
});

test('dates outside the 対象期間 block the import', () => {
  const r = parseReport(SAMPLE.replace('2026/1/2 12:32', '2026/2/2 12:32'));
  assert.ok(r.problems.some((p) => p.includes('outside the 対象期間')));
});

test('US-style and Japanese dates', () => {
  assert.equal(toIsoJst('3/1/2026 10:53'), '2026-03-01T10:53:00+09:00');
  assert.equal(toIsoJst('12/31/2026 23:59'), '2026-12-31T23:59:00+09:00');
  assert.equal(toIsoJst('13/1/2026 10:00'), null);
});

// ParkingWeb downloads of 2026 start every line with an empty column and pad numbers ("1 ").
test('reads files with a leading empty column (ParkingWeb download, 2026)', () => {
  const shifted = SAMPLE.split('\r\n').map((l) => ',' + l.replace(/,1,/g, ',1 ,')).join('\r\n');
  const r = parseReport(shifted);
  assert.deepEqual(r.problems, []);
  assert.equal(r.rows.length, 4);
  assert.deepEqual(r.total, { count: 4, amount: 2900 });
  assert.equal(r.rows[0].storeNo, 3);
});

test('real empty download of 2026-12-02 (period with hours and minutes)', async () => {
  const { readFileSync } = await import('node:fs');
  const { decodeReport } = await import('../lib/parkingweb.js');
  const r = parseReport(decodeReport(readFileSync(new URL('./fixtures/parkingweb-2026-12-02-empty.csv', import.meta.url))));
  assert.deepEqual(r.problems, []);
  assert.deepEqual(r.period, { from: '2026-11-01T00:00:00+09:00', to: '2026-12-02T01:00:00+09:00' });
  assert.deepEqual(r.total, { count: 0, amount: 0 });
  assert.equal(r.rows.length, 0);
});
