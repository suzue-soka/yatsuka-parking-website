// Park Direct 送金明細 (transfer detail) file, owner 2026-12-06. Synthetic data only.
import test from 'node:test';
import assert from 'node:assert/strict';
import { deflateRawSync } from 'node:zlib';
import { readXlsx } from '../lib/xlsx-read.js';
import { parseRemittance, wantedMonths, COL } from '../lib/parkdirect-remittance.js';

// A minimal zip writer (no CRC check on our reader's side) to build an .xlsx for the test.
function zip(entries) {
  const parts = [];
  const dir = [];
  let off = 0;
  for (const [name, textBody, deflate] of entries) {
    const n = Buffer.from(name);
    const raw = Buffer.from(textBody);
    const body = deflate ? deflateRawSync(raw) : raw;
    const h = Buffer.alloc(30);
    h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(deflate ? 8 : 0, 8);
    h.writeUInt32LE(body.length, 18); h.writeUInt32LE(raw.length, 22); h.writeUInt16LE(n.length, 26);
    const c = Buffer.alloc(46);
    c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(deflate ? 8 : 0, 10);
    c.writeUInt32LE(body.length, 20); c.writeUInt32LE(raw.length, 24); c.writeUInt16LE(n.length, 28); c.writeUInt32LE(off, 42);
    parts.push(h, n, body);
    dir.push(c, n);
    off += 30 + n.length + body.length;
  }
  const d = Buffer.concat(dir);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(entries.length, 8); end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(d.length, 12); end.writeUInt32LE(off, 16);
  return Buffer.concat([...parts, d, end]);
}
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const colName = (i) => String.fromCharCode(65 + i);
function sheetXml(rows) {
  const xr = rows.map((row, r) => `<row r="${r + 1}">${row.map((v, c) => v == null ? '' :
    typeof v === 'number' ? `<c r="${colName(c)}${r + 1}" t="n"><v>${v}</v></c>` : `<c r="${colName(c)}${r + 1}" s="1" t="inlineStr"><is><t>${esc(v)}</t></is></c>`).join('')}</row>`).join('');
  return `<worksheet><sheetData>${xr}</sheetData></worksheet>`;
}
function xlsx(sheets) {
  const wb = `<workbook><sheets>${sheets.map(([name], i) => `<sheet name="${name}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`;
  const rels = `<Relationships>${sheets.map((_, i) => `<Relationship Type="x" Target="/xl/worksheets/sheet${i + 1}.xml" Id="rId${i + 1}"/>`).join('')}</Relationships>`;
  return zip([['xl/workbook.xml', wb, true], ['xl/_rels/workbook.xml.rels', rels, false], ...sheets.map(([, rows], i) => [`xl/worksheets/sheet${i + 1}.xml`, sheetXml(rows), true])]);
}

const H = Object.values(COL);
const row = (o) => H.map((h) => o[h] ?? null);
const rent = (no, space, item, yen) => row({ 'No.': no, 拠点名: 'テスト駐車場', 区画番号: space, 契約番号: `C${no}`, 契約者氏名: '山田 太郎', 契約区分: '通常', 原契約開始日: '2026/07/01', 解約日: 'ー', 送金タイプ: '送金', 送金費目: item, '課税／非課税': '課税', [COL.billed]: yen, [COL.adjust]: 0, [COL.sent]: yen });
const summary = (total) => [
  ['Park Direct 送金レポート'],
  [null, 'テスト株式会社 テスト駐車場　御中'],
  [null, null, null, null, '発行日', '2026年11月30日'],
  [null, null, null, null, '送金予定日', '2026年12月7日'],
  [null, '2026年11月決済分送金明細'],
  [null, '詳細', null, null, null, '金額小計（税込）'],
  [null, '送金（預かり金）'],
  [null, '2026年12月分賃料合計', null, null, null, 33000],
  [null, '2026年12月分以外の賃料合計', null, null, null, 16500],
  [null, '送金相殺'],
  [null, '保管場所使用承諾証明書代行発行料', null, null, null, -3300],
  [null, '合計', null, null, null, '金額 (税込)'],
  [null, '合計送金額 (税込)', null, null, null, total],
];
const detail = [
  H,
  rent(1, '61', '2026年12月分賃料', 16500),
  rent(2, '62', '2026年11月分賃料', 16500),
  rent(3, '62', '2026年12月分賃料', 16500),
  row({ 'No.': 4, 拠点名: 'ー', 区画番号: 'ー', 契約番号: 'ー', 契約者氏名: 'ー', 送金タイプ: '送金相殺', 送金費目: '保管場所使用承諾証明書代行発行料', '課税／非課税': '課税', [COL.billed]: -3300, [COL.adjust]: 0, [COL.sent]: -3300, 備考: '発行手数料 1件分' }),
];
const book = (total = 46200) => xlsx([['サマリレポート', summary(total)], ['拠点別集計', [['x']]], ['契約単位明細', detail]]);

test('xlsx reader: sheet names, inline strings, numbers, empty cells', () => {
  const s = readXlsx(book());
  assert.deepEqual(s.map((x) => x.name), ['サマリレポート', '拠点別集計', '契約単位明細']);
  assert.equal(s[0].rows[1][1], 'テスト株式会社 テスト駐車場　御中');
  assert.equal(s[0].rows[7][5], 33000);
  assert.equal(s[0].rows[7][2], null);
  assert.equal(s[2].rows[4][11], -3300);
});

test('transfer file: month, dates, items, total and contract rows', () => {
  const r = parseRemittance(readXlsx(book()));
  assert.equal(r.error, undefined);
  assert.equal(r.month, '2026-11');
  assert.equal(r.issuedOn, '2026-11-30');
  assert.equal(r.transferOn, '2026-12-07');
  assert.equal(r.addressee, 'テスト株式会社 テスト駐車場');
  assert.equal(r.total, 46200);
  assert.deepEqual(r.items.map((i) => [i.group, i.yen]), [['送金（預かり金）', 33000], ['送金（預かり金）', 16500], ['送金相殺', -3300]]);
  assert.equal(r.rows.length, 4);
  assert.deepEqual({ ...r.rows[1] }, { space: '62', contract: 'C2', name: '山田 太郎', start: '2026-07-01', end: null, type: '送金', item: '2026年11月分賃料', taxed: true, billed: 16500, adjust: 0, yen: 16500, note: null });
  assert.equal(r.rows[3].space, null);
  assert.equal(r.rows[3].note, '発行手数料 1件分');
});

test('transfer file: refused when the rows do not add up to the total, or a sheet is missing', () => {
  assert.equal(parseRemittance(readXlsx(book(50000))).error, 'itemSum');
  assert.equal(parseRemittance([{ name: 'サマリレポート', rows: [] }]).error, 'sheets');
  assert.throws(() => readXlsx(Buffer.from('not a zip file at all, just text')));
});

test('wanted months: issued on the last day of the month, Japan date', () => {
  assert.deepEqual(wantedMonths([], '2026-11-29', '2026-10'), ['2026-10']);
  assert.deepEqual(wantedMonths([], '2026-11-30', '2026-10'), ['2026-10', '2026-11']);
  assert.deepEqual(wantedMonths(['2026-10', '2026-11'], '2026-12-30', '2026-10'), []);
  assert.deepEqual(wantedMonths(['2026-11'], '2027-01-31', '2026-11'), ['2026-12', '2027-01']);
});
