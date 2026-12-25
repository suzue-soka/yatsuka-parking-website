import { test } from 'node:test';
import assert from 'node:assert/strict';
import { benefitItems, closedLabel, closedLine, condLines, conditionText, discountText, emWidth, hoursLines, hoursRows, hoursSize, offerSizes, wordsFor } from '../lib/sign-card.js';

test('purchase condition is written tax included', () => {
  assert.equal(conditionText(1000), '税込1,000円以上お買い上げで');
});

test('benefit line splits into condition, discount and its note', () => {
  assert.deepEqual(benefitItems('税込1,000円以上お買い上げで400円割引（1時間分）／1,200円割引／駐車料金無料'), [
    { cond: '税込1,000円以上お買い上げで', label: '400円割引', note: '（1時間分）' },
    { cond: '', label: '1,200円割引', note: '' },
    { cond: '', label: '駐車料金無料', note: '' },
  ]);
  assert.deepEqual(benefitItems('1泊1,100円（税込）'), [{ cond: '', label: '1泊1,100円', note: '（税込）' }]);
  assert.deepEqual(benefitItems(''), []);
});

test('discount in yen: hours under 1,200円, yen alone from 1,200円', () => {
  assert.equal(discountText(400), '400円割引（1時間分）');
  assert.equal(discountText(800), '800円割引（2時間分）');
  assert.equal(discountText(1200), '1,200円割引');
  assert.equal(discountText(1300), '1,300円割引');
  assert.equal(discountText(500), '500円割引');
});

test('hours: one line per day group, second period under the first', () => {
  assert.equal(hoursLines('月〜金 09:00〜12:30／15:00〜20:00、土 09:00〜14:00'), '月〜金 09:00〜12:30\n15:00〜20:00\n土 09:00〜14:00');
  assert.equal(hoursLines('11:00〜15:00／17:00〜22:00'), '11:00〜15:00\n17:00〜22:00');
  assert.equal(hoursLines(''), '');
});

test('hours rows: days and times, time alone, other lines', () => {
  assert.deepEqual(hoursRows('月〜金 09:00〜12:30\n15:00〜20:00\n月・水・金：9:00〜18:00\nパーマ最終受付は16時'), [
    { day: '月〜金', time: '09:00〜12:30' },
    { day: '', time: '15:00〜20:00' },
    { day: '月・水・金', time: '9:00〜18:00' },
    { wide: 'パーマ最終受付は16時' },
  ]);
});

test('discount sizes shrink for long conditions and many items', () => {
  const one = offerSizes([{ cond: '', label: '1時間割引' }]);
  const four = offerSizes([1, 2, 3, 4].map((h) => ({ cond: conditionText(h * 10000), label: `${h}時間割引` })));
  assert.ok(four.label < one.label);
  for (const t of condLines(conditionText(40000))) assert.ok(four.cond * emWidth(t) <= 30.01);
});

test('the discount is printed larger than the hours, the condition on two lines (owner, 2026-12-22)', () => {
  assert.deepEqual(condLines('税込4,500円以上お買い上げで'), ['税込4,500円以上', 'お買い上げで']);
  const s = offerSizes([{ cond: '税込4,500円以上お買い上げで', label: '1時間割引' }]);
  const h = hoursSize(hoursRows('月曜日〜日曜日\n09:00〜19:30'));
  assert.equal(s.label, 6);
  assert.equal(s.cond, 3);
  // One discount with its condition still fits at 11 px on a phone; two with conditions do not
  assert.equal(s.min, true);
  assert.equal(offerSizes([1, 2].map((h) => ({ cond: '税込3,000円以上のご利用で', label: `${h * 400}円割引`, note: `（${h}時間分）` }))).min, false);
  assert.equal(h, 4.5);
});

// Owner, 2026-12-25
test('the words of the condition follow the 業種', () => {
  assert.deepEqual(['retail', 'beauty', 'food', 'leisure', 'finance', 'service', 'other', 'medical', 'hotel', ''].map(wordsFor), ['shop', 'use', 'use', 'use', 'use', 'use', 'use', 'clinic', 'hotel', 'shop']);
  assert.equal(conditionText(4500, 'use'), '税込4,500円以上のご利用で');
  assert.equal(conditionText(3000, 'clinic'), '3,000円以上のお支払いで');
  assert.deepEqual(condLines('税込4,500円以上のご利用で'), ['税込4,500円以上の', 'ご利用で']);
  assert.deepEqual(condLines('3,000円以上のお支払いで'), ['3,000円以上の', 'お支払いで']);
  assert.deepEqual(benefitItems('税込4,500円以上のご利用で400円割引（1時間分）／3,000円以上のお支払いで1,200円割引'), [
    { cond: '税込4,500円以上のご利用で', label: '400円割引', note: '（1時間分）' },
    { cond: '3,000円以上のお支払いで', label: '1,200円割引', note: '' },
  ]);
});

test('closed days: no line when there is none or for a hotel, 休診日 for a clinic', () => {
  assert.equal(closedLine('retail', ''), '');
  assert.equal(closedLine('retail', '水曜日、第2・4火曜日'), '定休日：水曜日、第2・4火曜日');
  assert.equal(closedLine('medical', '日'), '休診日：日');
  assert.equal(closedLine('hotel', '日'), '');
  assert.equal(closedLabel('beauty'), '定休日');
});

test('hours that are the same every open day print without the list of days', () => {
  assert.equal(hoursLines('月・火・木〜日 10:00〜19:00'), '10:00〜19:00');
  assert.equal(hoursLines('月〜日 10:00〜13:00／14:30〜19:00'), '10:00〜13:00\n14:30〜19:00');
  assert.equal(hoursLines('月・水・金 09:00〜18:00、火・木・土 09:00〜16:00'), '月・水・金 09:00〜18:00\n火・木・土 09:00〜16:00');
});
