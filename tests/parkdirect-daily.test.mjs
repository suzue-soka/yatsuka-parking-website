import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readActiveRows, combine } from '../lib/parkdirect-daily.js';
import { findFaults } from '../lib/parkdirect-faults.js';
import { buildMail, faultLine } from '../lib/parkdirect-fault-mail.js';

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

test('a contract older than the export keeps its stored data', () => {
  const active = readActiveRows([{ space: '7', plate: '', start: '2025/01/01', end: '2027/12/31' }]).rows;
  const stored = [car({ id: 3, external_ref: 'PD 3333-3333-3333', space_no: '7', customer_kana: 'ビー' })];
  const { cars, inFile } = combine({ active, parsed: { cars: [], applicants: [] }, stored });
  assert.equal(cars[0].customer_kana, 'ビー');
  assert.equal(cars[0].end_date, '2027-12-31');
  assert.ok(!inFile.has('PD 3333-3333-3333'));
});

test('faults: file-only fields judged only when the row was in the file', () => {
  const a = car({ external_ref: 'a', contract_code: null, customer_kana: null });
  const b = car({ external_ref: 'b', space_no: '2', contract_code: null, plate_number: '1508' });
  const f = findFaults([a, b], { inFile: new Set(['a']) });
  assert.deepEqual(f.filter((x) => x.external_ref === 'a').map((x) => x.field).sort(), ['contractCode', 'kana']);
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

test('email: space and field only, reminders under the date asked', () => {
  const m = buildMail([{ space_no: '12', field: 'plate', problem: 'missing' }], [{ space_no: '5', field: 'kana', problem: 'missing', asked_at: '2026-12-23T00:00:00Z' }]);
  assert.match(m.body, /・区画 12：車両の登録番号（ナンバー）が入っていません/);
  assert.match(m.body, /【12月23日にお願いし、まだ修正を確認できていないもの】\n・区画 5：お名前のフリガナが入っていません/);
  assert.equal(buildMail([], []), null);
  assert.match(buildMail([], [{ space_no: '5', field: 'kana', problem: 'missing', asked_at: '2026-12-23T00:00:00Z' }]).subject, /（再送）$/);
  assert.equal(faultLine({ space_no: '3', field: 'space', problem: 'duplicate' }), '・区画 3：同じ区画番号の契約がほかにもあります');
});
