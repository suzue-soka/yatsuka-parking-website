// Park Direct 顧客リスト出力 (customer list export), owner 2026-12-01. Synthetic data only.
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseCsv, parseCustomerList, planUpload, isoDate, todayJst, COL } from '../lib/parkdirect-customers.js';

const H = ['ID', ...Object.values(COL)];
const q = (v) => `"${String(v).replace(/"/g, '""')}"`;
function file(rows) {
  const lines = [H.map(q).join(',')];
  for (const r of rows) lines.push(H.map((h) => q(r[h] ?? '')).join(','));
  return '﻿' + lines.join('\r\n') + '\r\n';
}
const person = (app, role, extra = {}) => ({
  [COL.app]: app,
  [COL.role]: role,
  [COL.userKind]: '個人',
  [COL.userName]: '山田 太郎',
  [COL.userKana]: 'ヤマダ タロウ',
  [COL.userAddress]: '埼玉県草加市\n瀬崎1-1',
  [COL.userPhoneMobile]: '090-0000-0000',
  [COL.space]: '61',
  [COL.maker]: 'トヨタ',
  [COL.model]: 'カムリ',
  [COL.color]: '白',
  [COL.office]: '足立',
  [COL.cls]: '331',
  [COL.plateKana]: 'ら',
  [COL.number]: '0020',
  [COL.start]: '2026/7/1',
  [COL.end]: '2027-06-30',
  ...extra,
});

test('CSV records with line breaks and quotes inside fields', () => {
  assert.deepEqual(parseCsv('a,"b\nc","d""e"\r\nf,g,h\n'), [['a', 'b\nc', 'd"e'], ['f', 'g', 'h']]);
});

test('dates in the formats the export uses', () => {
  assert.equal(isoDate('2026/7/8'), '2026-07-08');
  assert.equal(isoDate('2026-07-12'), '2026-07-12');
  assert.equal(isoDate('2026/02/30'), null);
  assert.equal(isoDate(''), null);
  assert.equal(todayJst(new Date('2026-11-30T15:30:00Z')), '2026-12-01');
});

test('one car per 契約者 row; other roles are not cars', () => {
  const text = file([person('A1', '申込者'), person('A1', '契約者'), person('B2', '申込者')]);
  const { cars, problems, summary } = parseCustomerList(text, '2026-12-01');
  assert.deepEqual(problems, []);
  assert.equal(cars.length, 1);
  assert.deepEqual(summary, { contracts: 1, active: 1, cancelled: 0, cancelling: 0 });
  const c = cars[0];
  assert.equal(c.external_ref, 'PD A1');
  assert.equal(c.customer_name, '山田 太郎');
  assert.equal(c.address, '埼玉県草加市 瀬崎1-1');
  assert.deepEqual([c.plate_office, c.plate_class, c.plate_kana, c.plate_number], ['足立', '331', 'ら', '0020']);
  assert.equal(c.vehicle, 'トヨタ カムリ 白');
  assert.equal(c.start_date, '2026-07-01');
  assert.equal(c.end_date, '2027-06-30');
});

test('company 利用者: the contact (担当者名), with no reading from the file (owner, 2026-12-23)', () => {
  const r = person('C3', '契約者', { [COL.userKind]: '法人', [COL.userName]: '', [COL.userKana]: '', [COL.userCorp]: '株式会社テスト', [COL.userPerson]: '佐藤' });
  const { cars } = parseCustomerList(file([r]), '2026-12-01');
  assert.equal(cars[0].customer_name, '佐藤');
  assert.equal(cars[0].customer_kana, null);
});

test('cancelled once 解約日 is today or earlier; before that active with the date kept', () => {
  const text = file([
    person('D4', '契約者', { [COL.cancelDate]: '2026/09/30' }),
    person('D4', '解約者', { [COL.cancelDate]: '2026/09/30' }),
    person('E5', '契約者', { [COL.space]: '62', [COL.number]: '1507' }),
    person('E5', '解約申請者', { [COL.cancelWish]: '2027/01/31' }),
  ]);
  const { cars, summary } = parseCustomerList(text, '2026-12-01');
  assert.equal(cars[0].status, 'cancelled');
  assert.equal(cars[0].cancel_date, '2026-09-30');
  assert.equal(cars[1].status, 'active');
  assert.equal(cars[1].cancel_date, '2027-01-31');
  assert.deepEqual(summary, { contracts: 2, active: 1, cancelled: 1, cancelling: 1 });
});

test('no plate stays empty; wrong files and duplicates are refused', () => {
  const np = person('F6', '契約者', { [COL.office]: '', [COL.cls]: '', [COL.plateKana]: '', [COL.number]: '' });
  assert.equal(parseCustomerList(file([np]), '2026-12-01').cars[0].plate_number, null);
  assert.deepEqual(parseCustomerList('a,b\n1,2\n', '2026-12-01').problems, ['header']);
  assert.deepEqual(parseCustomerList(file([person('G7', '申込者')]), '2026-12-01').problems, ['empty']);
  assert.deepEqual(parseCustomerList(file([person('H8', '契約者'), person('H8', '契約者')]), '2026-12-01').problems, ['duplicate:3']);
});

test('upload plan: insert new, update changed, report missing, never touch missing', () => {
  const { cars } = parseCustomerList(file([person('A1', '契約者'), person('B2', '契約者', { [COL.space]: '70' })]), '2026-12-01');
  const stored = { ...cars[0], id: 1 };
  const old = { ...cars[1], id: 2, space_no: '69', status: 'cancelled' };
  const gone = { ...cars[0], id: 3, external_ref: 'PD Z9' };
  const plan = planUpload(cars, [stored, old, gone]);
  assert.equal(plan.inserts.length, 0);
  assert.equal(plan.unchanged, 1);
  assert.deepEqual(plan.updates, [{ id: 2, patch: { space_no: '70', status: 'active' }, statusChanged: true }]);
  assert.deepEqual(plan.missing.map((m) => m.id), [3]);
  assert.equal(planUpload(cars, []).inserts.length, 2);
});

test('upload plan: an empty フリガナ in the file keeps the stored one; Park Direct’s replaces it', () => {
  const { cars } = parseCustomerList(file([person('A1', '契約者')]), '2026-12-01');
  const stored = { ...cars[0], id: 1, customer_kana: 'テスト' };
  assert.equal(planUpload([{ ...cars[0], customer_kana: null }], [stored]).unchanged, 1);
  assert.deepEqual(planUpload([{ ...cars[0], customer_kana: 'ヤマダ' }], [stored]).updates, [
    { id: 1, patch: { customer_kana: 'ヤマダ', kana_auto: false }, statusChanged: false },
  ]);
});
