// Monthly contract cars (owner, 2026-12-01).
import test from 'node:test';
import assert from 'node:assert/strict';
import { parsePlate, plateKey, plateText, summarize } from '../lib/monthly-cars.js';

test('plates as Park Direct shows them', () => {
  assert.deepEqual(parsePlate('足立 331 ら 1507'), { office: '足立', cls: '331', kana: 'ら', number: '1507' });
  assert.deepEqual(parsePlate('石川 332 や 163'), { office: '石川', cls: '332', kana: 'や', number: '163' });
  assert.deepEqual(parsePlate('大宮 348 つ 0020'), { office: '大宮', cls: '348', kana: 'つ', number: '0020' });
  assert.deepEqual(parsePlate('春日部 33C ろ 3'), { office: '春日部', cls: '33C', kana: 'ろ', number: '3' });
  assert.deepEqual(parsePlate('品川 34M ゆ 88'), { office: '品川', cls: '34M', kana: 'ゆ', number: '88' });
});

test('plates as 鈴江’s list writes them: full-width digits, line breaks, dots', () => {
  assert.deepEqual(parsePlate('春日部\n３００　に\n５３０７'), { office: '春日部', cls: '300', kana: 'に', number: '5307' });
  assert.deepEqual(parsePlate('足立 432 そ ・666'), { office: '足立', cls: '432', kana: 'そ', number: '666' });
  assert.deepEqual(parsePlate('春日部 588 そ 3-25'), { office: '春日部', cls: '588', kana: 'そ', number: '325' });
});

test('text that is not a plate', () => {
  assert.equal(parsePlate(''), null);
  assert.equal(parsePlate('トヨタ RAV4 白'), null);
  assert.equal(parsePlate('足立 331 ら 15070'), null);
});

const car = (id, source, status, plate) => {
  const p = plate ? parsePlate(plate) : null;
  return { id, source, status, plate_office: p?.office, plate_class: p?.cls, plate_kana: p?.kana, plate_number: p?.number };
};

test('the same plate with or without leading zeros is one key', () => {
  assert.equal(plateKey(car(1, 'suzue', 'active', '大宮 348 つ 0020')), plateKey(car(2, 'parkdirect', 'active', '大宮 348 つ 20')));
  assert.equal(plateKey(car(1, 'parkdirect', 'active', null)), null);
  assert.equal(plateText(car(1, 'suzue', 'active', '足立 331 ら 1507')), '足立 331 ら 1507');
});

test('active monthly contracts = active Park Direct cars + active 鈴江 cars (not Times or 鈴江 own car)', () => {
  const s = summarize([
    car(1, 'parkdirect', 'active', '足立 331 ら 1507'),
    car(2, 'parkdirect', 'active', null),
    car(3, 'suzue', 'active', '春日部 300 に 5307'),
    car(4, 'times', 'active', '春日部 330 つ 2812'),
    car(5, 'suzue', 'cancelled', '春日部 302 せ 4826'),
    car(6, 'parkdirect', 'cancelled', '品川 303 ち 4669'),
  ]);
  assert.equal(s.activeParkDirect, 2);
  assert.equal(s.activeSuzue, 1);
  assert.equal(s.active, 3);
  assert.equal(s.cancelled, 2);
  assert.deepEqual(s.noPlate, [2]);
  assert.equal(s.duplicateIds.size, 0);
});

test('a plate on two active rows is flagged; a cancelled row is not', () => {
  const both = summarize([car(1, 'parkdirect', 'active', '足立 331 ら 1507'), car(2, 'suzue', 'active', '足立 331 ら 1507')]);
  assert.deepEqual([...both.duplicateIds].sort(), [1, 2]);
  const moved = summarize([car(1, 'parkdirect', 'active', '足立 331 ら 1507'), car(2, 'suzue', 'cancelled', '足立 331 ら 1507')]);
  assert.equal(moved.duplicateIds.size, 0);
  assert.equal(moved.active, 1);
});
