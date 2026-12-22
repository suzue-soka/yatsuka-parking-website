// New monthly applications, size check and Control Monitor rows (owner, 2026-12-21).
import test from 'node:test';
import assert from 'node:assert/strict';
import { sizeCheck, requestFlags, isClean, readVehicle, readField, findModel, isRealModel, approvalOn, reduction, monitorRow, splitAddress, yymmdd, missingFields } from '../lib/monthly-requests.js';

const plate = { plate_office: '足立', plate_class: '500', plate_kana: 'わ', plate_number: '16' };
const size = { length_mm: 4995, width_mm: 1850, height_mm: 1950, weight_kg: 500 };
const codes = (f) => f.map((x) => x.code);

test('size against the terms (owner, 2026-12-21): 5.2 m, 2.0 m, 2.10 m, 車両重量 3.0 t', () => {
  assert.deepEqual(sizeCheck(size), { over: [], missing: [] });
  assert.deepEqual(sizeCheck({ ...size, length_mm: 5201, height_mm: 2101 }).over, ['length_mm', 'height_mm']);
  assert.deepEqual(sizeCheck({ ...size, length_mm: 5200, width_mm: 2000, weight_kg: 3000 }).over, []);
  assert.deepEqual(sizeCheck({ ...size, width_mm: 2001, weight_kg: 3001 }).over, ['width_mm', 'weight_kg']);
  assert.deepEqual(sizeCheck({ ...size, weight_kg: '' }).missing, ['weight_kg']);
});

test('Park Direct: our length/width limits decide; PD result only without sizes; height and weight not flagged', () => {
  const r = { source: 'parkdirect', ...plate, customer_kana: 'ヤマダ', pd_status: '保証審査が承認されました', pd_fit: '収容可能', length_mm: 4995, width_mm: 1850 };
  assert.deepEqual(requestFlags(r), []);
  assert.ok(isClean(requestFlags(r)));
  // 5.0-5.2 m car: PD says 収容不可 (its 大型車・SUV category), our limits say it fits.
  assert.deepEqual(requestFlags({ ...r, pd_fit: '収容不可', length_mm: 5170, width_mm: 2000 }), []);
  assert.deepEqual(codes(requestFlags({ ...r, pd_fit: '収容不可', length_mm: 5400 })), ['sizeOver']);
  const noSize = { ...r, length_mm: null, width_mm: null };
  assert.deepEqual(requestFlags(noSize), []);
  assert.deepEqual(codes(requestFlags({ ...noSize, pd_fit: null })), ['sizeUnknown']);
  assert.deepEqual(codes(requestFlags({ ...noSize, pd_fit: '収容不可' })), ['sizePd']);
  assert.deepEqual(codes(requestFlags({ ...r, pd_status: '保証審査中' })), ['guarantee']);
  assert.deepEqual(codes(requestFlags({ ...r, customer_kana: null, plate_number: null })), ['plate', 'kana']);
});

test('a plate already active elsewhere is a red flag; the car being changed is not', () => {
  const activePlates = new Map([['足立|500|わ|16', 7]]);
  const r = { source: 'parkdirect', ...plate, customer_kana: 'ア', pd_status: '保証審査が承認されました', length_mm: 4995, width_mm: 1850 };
  assert.deepEqual(codes(requestFlags(r, { activePlates })), ['duplicate']);
  assert.deepEqual(requestFlags({ ...r, car_id: 7 }, { activePlates }), []);
});

test('car form (owner, 2026-12-22): 車検証 fields, sizes in cm and kg, a car over the limits is refused', () => {
  const form = { vehicle: 'トヨタ', model_code: '5ba－xx10', plate_office: '足立', plate_class: '３００', plate_kana: 'わ', plate_number: '0016', length_mm: '520', width_mm: '169', height_mm: '２１０', weight_kg: '3,000' };
  const { vehicle, errors } = readVehicle((k) => form[k]);
  assert.equal(errors, undefined);
  assert.deepEqual(vehicle, { vehicle: 'トヨタ', model_code: '5BA-XX10', plate_office: '足立', plate_class: '300', plate_kana: 'わ', plate_number: '0016', length_mm: 5200, width_mm: 1690, height_mm: 2100, weight_kg: 3000 });
  assert.deepEqual(readVehicle((k) => ({ ...form, plate_office: '', height_mm: '211' })[k]), { errors: { plate_office: 'empty', height_mm: 'over' } });
  assert.equal(readField('weight_kg', '3001').error, 'over');
  assert.equal(readField('height_mm', '1.43').error, 'bad');
  assert.equal(readField('plate_kana', 'わわ').error, 'bad');
});

test('a known 車名 + 型式 gives its sizes, however it is typed', () => {
  const m = { make: 'トヨタ', model_code: '5BA-XX10', length_mm: 3940 };
  assert.equal(findModel([m], ' ﾄﾖﾀ', '5ba-xx10'), m);
  assert.equal(findModel([m], 'トヨタ', '5BA-XX11'), null);
  assert.equal(findModel([m], 'トヨタ', ''), null);
  assert.ok(isRealModel('5BA-XX10'));
  assert.ok(!isRealModel('不明') && !isRealModel('-'));
});

test('the number of cars comes from the latest approval already started', () => {
  const list = [{ starts_on: '2027-04-01', cars: 1 }, { starts_on: '2026-09-01', cars: 3 }, { starts_on: '2026-06-01', cars: 2 }];
  assert.equal(approvalOn(list, '2026-05-31'), null);
  assert.equal(approvalOn(list, '2026-08-31').cars, 2);
  assert.equal(approvalOn(list, '2026-09-01').cars, 3);
  assert.equal(reduction(list, '2026-12-22', 1), null);
  assert.equal(reduction(list, '2026-12-22', 2).starts_on, '2027-04-01');
  assert.equal(reduction(list, '2027-05-01', 2).starts_on, '2027-04-01', 'still due when nothing was chosen in time');
});

test('Control Monitor row: Amano format', () => {
  assert.equal(yymmdd('2027-02-01'), '270201');
  assert.deepEqual(splitAddress('埼玉県草加市, 谷塚'), ['埼玉県草加市 谷塚', '']);
  const long = 'あ'.repeat(40);
  assert.deepEqual(splitAddress(long), ['あ'.repeat(32), 'あ'.repeat(8)]);
  const pd = { source: 'parkdirect', customer_name: '青砥 和弘', customer_kana: 'アオト', pass_no: 1101, start_date: '2026-07-10', end_date: '2027-07-31', cancel_date: '2027-01-31', contract_code: '4VD783D4', ...plate };
  const row = monitorRow(pd);
  assert.equal(row.end, '270131', 'a cancellation date replaces the lease end');
  assert.equal(row.passType, 1);
  assert.deepEqual(missingFields(pd), []);
  assert.deepEqual(missingFields({ ...pd, contract_code: null, customer_kana: null }), ['kana', 'contractCode']);
  const times = { source: 'times', customer_name: 'old', pass_no: 1001, contract_code: 'T1001', ...plate };
  const t = monitorRow(times, { contact_name: '担当', contact_kana: 'タントウ', start_date: '2027-02-01', end_date: '2028-01-31' });
  assert.equal(t.name, '担当');
  assert.equal(t.start, '270201');
});

test('Times / 鈴江 dates: 1-month term renewed until a cancellation date (owner, 2026-12-21)', async () => {
  const { termEnd, fleetEndDate } = await import('../lib/monthly-requests.js');
  assert.equal(termEnd('2027-02-01'), '2027-02-28');
  assert.equal(termEnd('2027-01-15'), '2027-02-28');
  assert.equal(termEnd('2027-02-01', 12), '2028-01-31'); // PD pattern with a 12-month term
  assert.equal(termEnd('2026-07-15', 12), '2027-07-31');
  assert.equal(termEnd(null), null);
  assert.equal(fleetEndDate('2027-02-01', null, '2027-02-10'), '2027-02-28');
  assert.equal(fleetEndDate('2027-02-01', null, '2027-03-01'), '2027-03-31');
  assert.equal(fleetEndDate('2027-02-01', null, '2027-12-31'), '2027-12-31');
  assert.equal(fleetEndDate('2027-02-01', '2027-05-31', '2027-03-01'), '2027-05-31');
});
