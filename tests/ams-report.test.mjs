// AMS 対応報告書 emails and the HENNGE personal-data file (owner, 2026-12-02). Synthetic data only.
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseSubject, parseReport, parsePersonal, kindOf, jstStamp, splitName, splitAddress, canInvoice, henngeUrl, parseHenngeCode, personalColumns } from '../lib/ams-report.js';

test('subject: reception number, time, categories, flags', () => {
  const s = parseSubject('【至急・重要】対応報告書＿02776669＿202612021000＿事故・盗難＿谷塚駅東口共同駐車場');
  assert.deepEqual(s, { receptionNo: '02776669', at: '2026-12-02T10:00', categories: ['事故・盗難'], urgent: true, important: true });
  const u = parseSubject('【重要】対応報告書＿02732938＿202611211304＿料金請求、遠隔入出庫＿谷塚駅東口共同駐車場');
  assert.deepEqual(u.categories, ['料金請求', '遠隔入出庫']);
  assert.equal(u.urgent, false);
  assert.equal(parseSubject('受付票送付_202602091439_請求_谷塚駅東口共同駐車場'), null);
});

test('kind: 料金請求 → unpaid, 事故・盗難 → accident', () => {
  assert.equal(kindOf(['料金請求', '遠隔入出庫']), 'unpaid');
  assert.equal(kindOf(['事故・盗難']), 'accident');
  assert.equal(kindOf(['故障', '事故・盗難']), 'accident');
  assert.equal(kindOf(['故障']), 'other');
});

const BODY = [
  '（報告内容）',
  '受付No.：01234567(H)',
  '受付日時：2026/11/21 13:04',
  '発生日時：2026/11/21 13:04',
  '完了日時：2026/11/21 13:25',
  '駐車場名：谷塚駅東口共同駐車場',
  '設置場所名称：精算機②',
  '設置機器名称：GT-4700',
  '事象項目：料金請求、遠隔入出庫',
  '＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝＝',
  '対応1：入庫/出庫が出来ない',
  '＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿',
  '質問結果：',
  'コメント：料金400円に対してサービス券投入',
  '入庫11：55　料金100円',
  '車種：エスクァイア　色：黒　車番：1234',
  '',
  '●(株)鈴江　ご担当者様',
  '＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿',
].join('\r\n');

test('report body: fields, multi-line comment, plate and fee from the comment', () => {
  const r = parseReport(BODY);
  assert.equal(r.receptionNo, '01234567(H)');
  assert.equal(jstStamp(r.occurredAt), '2026-11-21T13:04');
  assert.equal(r.location, '精算機②');
  assert.deepEqual(r.categories, ['料金請求', '遠隔入出庫']);
  assert.match(r.comment, /入庫11：55/);
  assert.match(r.comment, /ご担当者様/);
  assert.equal(r.plateFromComment, '1234');
  assert.equal(r.feeFromComment, 400);
});

test('full plate in the comment', () => {
  const r = parseReport('コメント：バー折れ\n車種：トヨタ/ウィッシュ（黒）車番：姫路501　み　7326（担当）\n＿＿＿＿＿＿');
  assert.equal(r.plateFromComment, '姫路501 み 7326');
});

const PERSONAL = [
  '（利用者情報）',
  '利用者名1:谷塚　太郎（ヤツカ　タロウ）様',
  '電話番号1:09000000000',
  '住所1:〒340-0000 埼玉県草加市瀬崎9-9-9 テストハイツ101号',
  '領収証宛名1:',
  '事業者登録番号1:',
  '入庫日時1:2026/11/21 11:55',
  '出庫日時1:2026/11/21 13:20',
  '駐車料金1:400',
  '請求金額1:100',
  '返金金額1:0',
  '利用車室1:',
  '車両番号1:',
  '備考1:',
].join('\r\n');

test('HENNGE personal data: name and reading, phone, postal code and address, amounts', () => {
  const [p, ...rest] = parsePersonal(PERSONAL);
  assert.equal(rest.length, 0);
  assert.equal(p.name, '谷塚 太郎');
  assert.equal(p.kana, 'ヤツカ タロウ');
  assert.equal(p.phone, '09000000000');
  assert.equal(p.postal, '340-0000');
  assert.equal(p.address, '埼玉県草加市瀬崎9-9-9 テストハイツ101号');
  assert.equal(p.enteredAt, '2026/11/21 11:55');
  assert.equal(p.parkingFee, 400);
  assert.equal(p.claim, 100);
  assert.equal(p.refund, 0);
  assert.equal(p.receiptName, null);
  assert.equal(p.plate, null);
});

test('address over several lines (layout of a real HENNGE file, 2026-12-03)', () => {
  const text = [
    '（対応内容）',
    'コメント：テスト',
    '入庫11： 13 時刻',
    '',
    '（利用者情報）',
    '利用者名1:谷塚　太郎　（ヤツカ　タロウ）　様',
    '電話番号1:09000000000',
    '住所1:340-0000',
    '埼玉県草加市瀬崎9999-9',
    'テストハイツ9号101',
    '領収証宛名1:',
    '駐車料金1:0',
    '車両番号1:草加500 あ1234',
    '備考1:',
    '',
  ].join('\r\n');
  const [p, ...rest] = parsePersonal(text);
  assert.equal(rest.length, 0);
  assert.equal(p.postal, '340-0000');
  assert.equal(p.address, '埼玉県草加市瀬崎9999-9 テストハイツ9号101');
  assert.equal(p.receiptName, null);
  assert.equal(p.plate, '草加500 あ1234');
  assert.equal(canInvoice({ user_name: p.name, address: p.address }), true);
});

test('empty address stays empty when the next line has a label', () => {
  const [p] = parsePersonal('利用者名1:谷塚 太郎\n電話番号1:09000000000\n住所1:\n領収証宛名1:\n入庫日時1:2026/11/21 11:55');
  assert.equal(p.address, null);
  assert.equal(p.postal, null);
});

test('incomplete data: phone only', () => {
  const [p] = parsePersonal('利用者名1:\n電話番号1:080-0000-0000\n住所1:\n駐車料金1:\n請求金額1:');
  assert.equal(p.name, null);
  assert.equal(p.phone, '080-0000-0000');
  assert.equal(p.address, null);
  assert.equal(p.claim, null);
  assert.equal(canInvoice({ user_name: p.name, address: p.address }), false);
  assert.equal(canInvoice({ user_name: '谷塚 太郎', address: '埼玉県…' }), true);
});

test('name and address helpers', () => {
  assert.deepEqual(splitName('山田 花子 様'), { name: '山田 花子', kana: null });
  assert.deepEqual(splitAddress('埼玉県草加市'), { postal: null, address: '埼玉県草加市' });
  assert.deepEqual(splitAddress('〒3400000 埼玉県'), { postal: '340-0000', address: '埼玉県' });
});

test('the report block of the HENNGE file is read the same way', () => {
  const r = parseReport(BODY + '\r\n\r\n' + PERSONAL);
  assert.equal(r.location, '精算機②');
  assert.doesNotMatch(r.comment, /利用者名/);
});

import { PARTS, partLines, parkingLine, totals } from '../lib/driver-invoice.js';

test('accident invoice: ticked parts, 10% added', () => {
  const f = { part_baseBar: '1', part_install: '1', part_alarm: '0', part_mountBar: '' };
  const lines = partLines((k) => f[k]);
  assert.deepEqual(lines.map((l) => l.unit_yen), [20900, 6000]);
  assert.deepEqual(totals(lines, 'exclusive'), { subtotal: 26900, tax: 2690, total: 29590 });
  assert.equal(PARTS.length, 5);
});

test('past invoice check: bar 27,000 + installation 6,000 → 36,300 with tax', () => {
  assert.deepEqual(totals([{ quantity: 1, unit_yen: 27000 }, { quantity: 1, unit_yen: 6000 }], 'exclusive'), { subtotal: 33000, tax: 3300, total: 36300 });
});

test('unpaid exit: parking fee with tax included', () => {
  const l = parkingLine(100, '2026/11/21 11:55', '2026/11/21 13:20');
  assert.deepEqual(l.sub, ['入庫 2026/11/21 11:55', '出庫 2026/11/21 13:20']);
  assert.deepEqual(totals([l], 'inclusive'), { subtotal: 91, tax: 9, total: 100 });
});

test('HENNGE link and verification code', () => {
  assert.equal(henngeUrl('本文\nhttps://download.transfer.hennge.com/AbCd123XyZ_-9q\n以上'), 'https://download.transfer.hennge.com/AbCd123XyZ_-9q');
  assert.equal(henngeUrl('no link'), null);
  const body = 'この認証コードは Chrome (Windows) により、2026/12/02 17:02 (Asia/Tokyo) に IP アドレス 192.0.2.1 からリクエストされました。\n【認証コード】123456';
  assert.deepEqual(parseHenngeCode('【ファイルダウンロード】認証コードのお知らせ: 123456', body), { code: '123456', requestedAt: '2026-12-02T17:02' });
  assert.deepEqual(parseHenngeCode('件名なし', body), { code: '123456', requestedAt: '2026-12-02T17:02' });
  assert.equal(parseHenngeCode('お知らせ', 'なし'), null);
});

test('personal columns: accident keeps 0 claim out', () => {
  const p = { name: 'テスト 太郎', kana: null, phone: '0000000000', postal: '000-0000', address: 'テスト県', receiptName: null, enteredAt: null, exitedAt: null, parkingFee: 0, claim: 0, plate: null };
  const row = personalColumns(p, 'accident');
  assert.equal(row.user_name, 'テスト 太郎');
  assert.equal('claim_yen' in row, false);
  assert.equal(personalColumns(p, 'unpaid').claim_yen, 0);
});
