import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readActiveRows, combine } from '../lib/parkdirect-daily.js';
import { findFaults } from '../lib/parkdirect-faults.js';
import { buildMail, faultText, isDue } from '../lib/parkdirect-fault-mail.js';
import { planUpload, parseCustomerList, COL } from '../lib/parkdirect-customers.js';

const car = (o) => ({
  source: 'parkdirect', status: 'active', customer_name: 'A', customer_kana: 'エー', contract_code: 'X1', space_no: '1',
  plate_office: '足立', plate_class: '331', plate_kana: 'ら', plate_number: '1507', start_date: '2026-07-01', end_date: '2027-06-30', ...o,
});

test('tab rows: space number, plate and dates are read; a row without space is a problem', () => {
  const { rows, problems } = readActiveRows([
    { space: '区画 033', plate: '足立 331 ら 1507', start: '2027/02/01', end: '2028/01/31' },
    { space: '', plate: '' },
    { space: '36', plate: '不特定多数' },
  ]);
  assert.deepEqual(problems, ['space:2']);
  assert.equal(rows[0].space, '33');
  assert.deepEqual(rows[0].plate, { office: '足立', cls: '331', kana: 'ら', number: '1507' });
  assert.equal(rows[0].start, '2027-02-01');
  assert.equal(rows[1].plate, null);
});

test('switched customer: 申込者 row joined by space, tab dates win, never cancelled for being absent', () => {
  const active = readActiveRows([
    { space: '1', plate: '足立 331 ら 1507', start: '2026/07/01', end: '2027/06/30' },
    { space: '33', plate: '春日部 580 ほ 3722', start: '2027/02/01', end: '2028/01/31' },
  ]).rows;
  const parsed = {
    cars: [car({ external_ref: 'PD 1111-1111-1111' })],
    applicants: [car({ external_ref: 'PD 2222-2222-2222', space_no: '33', start_date: null, end_date: null, contract_code: null, plate_office: null, plate_class: null, plate_kana: null, plate_number: null })],
  };
  const stored = [car({ id: 1, external_ref: 'PD 1111-1111-1111' }), car({ id: 2, external_ref: 'PD 9999-9999-9999', space_no: '50' })];
  const { cars, inFile, report } = combine({ active, parsed, stored });
  const sw = cars.find((c) => c.external_ref === 'PD 2222-2222-2222');
  assert.equal(sw.start_date, '2027-02-01');
  assert.equal(sw.plate_office, '春日部');
  assert.ok(inFile.has('PD 2222-2222-2222'));
  assert.deepEqual(report.storedNotOnList, ['50']);
  assert.ok(!cars.some((c) => c.external_ref === 'PD 9999-9999-9999'));
});

test('a contract older than the export keeps its stored data; the tab still clears its plate', () => {
  const active = readActiveRows([{ space: '7', plate: '', start: '2025/01/01', end: '2027/12/31' }]).rows;
  const stored = [car({ id: 3, external_ref: 'PD 3333-3333-3333', space_no: '7', customer_kana: 'ビー' })];
  const { cars, inFile } = combine({ active, parsed: { cars: [], applicants: [] }, stored });
  assert.equal(cars[0].customer_kana, 'ビー');
  assert.equal(cars[0].end_date, '2027-12-31');
  assert.equal(cars[0].plate_number, null);
  assert.ok(!inFile.has('PD 3333-3333-3333'));
});

test('Park Direct overwrites ours, empty fields too; katakana kept only while Park Direct has none and the name is the same', () => {
  const old = car({ id: 1, external_ref: 'r', phone: '0489000000', customer_kana: 'エー', kana_auto: true });
  const u1 = planUpload([car({ external_ref: 'r', phone: null, plate_number: null, customer_kana: null })], [old]).updates[0];
  assert.equal(u1.patch.phone, null);
  assert.equal(u1.patch.plate_number, null);
  assert.ok(!('customer_kana' in u1.patch));
  const u2 = planUpload([car({ external_ref: 'r', customer_kana: 'エービー' })], [old]).updates[0];
  assert.equal(u2.patch.customer_kana, 'エービー');
  assert.equal(u2.patch.kana_auto, false);
  const u3 = planUpload([car({ external_ref: 'r', customer_name: 'B', customer_kana: null })], [old]).updates[0];
  assert.equal(u3.patch.customer_kana, null);
  const u4 = planUpload([car({ external_ref: 'r', contract_code: undefined })], [car({ id: 1, external_ref: 'r', contract_code: 'Z9' })]);
  assert.equal(u4.updates.length, 0);
});

test('export: name, address and phone of the 利用者; a company gives its contact, without reading', () => {
  const head = [COL.role, COL.app, COL.space, COL.start, COL.end, COL.userKind, COL.userName, COL.userKana, COL.userCorp, COL.userPerson, COL.userPostal, COL.userAddress, COL.userPhoneHome, COL.userPhoneMobile];
  const rest = Object.values(COL).filter((h) => !head.includes(h));
  const row = (v) => [...v, ...rest.map(() => '')].map((x) => `"${x}"`).join(',');
  const csv = [
    [...head, ...rest].join(','),
    row(['契約者', '1', '5', '2026/07/01', '2027/06/30', '個人', '山田 太郎', 'ヤマダ タロウ', '', '', '340-0001', '草加市1', '0489000000', '09000000000']),
    row(['契約者', '2', '6', '2026/07/01', '2027/06/30', '法人', '', '', '株式会社A', '佐藤 花子', '340-0002', '草加市2', '', '08000000000']),
  ].join('\n');
  const { cars } = parseCustomerList(csv, '2026-12-23');
  assert.equal(cars[0].customer_name, '山田 太郎');
  assert.equal(cars[0].customer_kana, 'ヤマダ タロウ');
  assert.equal(cars[0].phone, '09000000000');
  assert.equal(cars[0].address, '草加市1');
  assert.equal(cars[1].customer_name, '佐藤 花子');
  assert.equal(cars[1].customer_kana, null);
  assert.equal(cars[1].phone, '08000000000');
});

test('faults: file-only fields judged only when the row was in the file; katakana never asked', () => {
  const a = car({ external_ref: 'a', contract_code: null, customer_kana: null, phone: null });
  const b = car({ external_ref: 'b', space_no: '2', contract_code: null, plate_number: '1508', phone: null, postal_code: null, address: null });
  const f = findFaults([a, b], { inFile: new Set(['a']) });
  assert.deepEqual(f.filter((x) => x.external_ref === 'a').map((x) => x.field).sort(), ['address', 'contractCode', 'phone', 'postal']);
  assert.equal(f.filter((x) => x.external_ref === 'b').length, 0);
});

test('faults: missing, wrong and repeated plate, repeated space, end before start', () => {
  const f = findFaults([
    car({ external_ref: 'a', plate_number: null }),
    car({ external_ref: 'f', space_no: '6', plate_office: null, plate_class: null, plate_kana: null, plate_number: null }),
    car({ external_ref: 'b', space_no: '2', plate_class: 'ABC' }),
    car({ external_ref: 'c', space_no: '3' }),
    car({ external_ref: 'd', space_no: '3' }),
    car({ external_ref: 'e', space_no: '5', plate_number: '9', end_date: '2026-01-01' }),
  ]);
  const has = (ref, field, problem) => f.some((x) => x.external_ref === ref && x.field === field && x.problem === problem);
  assert.ok(has('a', 'plate', 'partial'));
  assert.ok(has('f', 'plate', 'missing'));
  assert.ok(has('b', 'plate', 'wrong'));
  assert.ok(has('c', 'plate', 'duplicate') && has('d', 'plate', 'duplicate'));
  assert.ok(has('c', 'space', 'duplicate'));
  assert.ok(has('e', 'end', 'dates'));
});

test('email: summary, a table for what the Control Monitor needs and one for the rest; new and unresolved', () => {
  const cars = new Map([['PD 2', { contract_code: 'AB12CD34', plate_office: '春日部', plate_class: '', plate_kana: 'も', plate_number: '58' }]]);
  const m = buildMail([
    { external_ref: 'PD 1', space_no: '12', field: 'plate', problem: 'missing', first_seen: '2026-12-20T21:05:00Z', asked_at: '2026-12-21T01:00:00Z' },
    { external_ref: 'PD 1', space_no: '12', field: 'contractCode', problem: 'missing', first_seen: '2026-12-20T21:05:00Z', asked_at: '2026-12-21T01:00:00Z' },
    { external_ref: 'PD 2', space_no: '41', field: 'plate', problem: 'partial', first_seen: '2026-12-23T21:05:00Z' },
    { external_ref: 'PD 3', space_no: '7', field: 'start', problem: 'missing', first_seen: '2026-12-23T21:05:00Z' },
  ], { cars, downloadedAt: '2026-12-23T21:05:00Z', mode: 'manual' });
  assert.equal(m.subject, '【自動通知・要対応】谷塚駅東口共同駐車場（NL-0001）｜契約データ不備：新規2件・未解消2件');
  assert.deepEqual(m.counts, { contracts: 3, items: 4, fresh: 2, open: 2 });
  assert.match(m.text, /・データ取得日時：2026年12月24日 06:05\n・対象契約数：3件\n・不備項目数：4件（新規 2件・未解消 2件）\n━/);
  const [need, rest] = m.text.split('■ その他の項目（1件）');
  assert.match(need, /■ 車番チケットレスの契約者登録に必須の項目（3件）/);
  assert.match(need, /7｜—｜契約開始日未入力｜12\/24｜新規\n12｜—｜車両ナンバー未入力｜12\/21｜未解消\n41｜AB12CD34｜車両ナンバーの一部未入力（分類番号）｜12\/24｜新規/);
  assert.match(rest, /12｜—｜契約番号未入力｜12\/21｜未解消/);
  assert.match(m.text, /自動作成しています。/);
  assert.match(m.html, /<table/);
  assert.doesNotMatch(m.html, /PD 1/);
  const auto = buildMail([{ external_ref: 'PD 1', space_no: '12', field: 'plate', problem: 'missing', asked_at: '2026-12-21T01:00:00Z' }], { mode: 'auto' });
  assert.equal(auto.subject, '【自動リマインド】谷塚駅東口共同駐車場（NL-0001）｜契約データ不備：未解消1件');
  assert.match(auto.text, /自動作成し、自動送信しています。/);
  assert.equal(buildMail([]), null);
  assert.equal(faultText({ field: 'space', problem: 'duplicate' }), '同じ区画番号の契約がほかにもあります');
  const now = new Date('2026-12-26T21:00:00Z'); // 12/27 06:00 JST
  assert.equal(isDue({}, now), true);
  assert.equal(isDue({ asked_at: '2026-12-26T01:00:00Z' }, now), true); // sent 12/26 JST, run 12/27
  assert.equal(isDue({ asked_at: '2026-12-26T20:00:00Z' }, now), false); // sent 12/27 05:00 JST, same day
  assert.equal(isDue({ asked_at: '2026-12-20T01:00:00Z', reminded_at: '2026-12-26T20:00:00Z' }, now), false);
});
