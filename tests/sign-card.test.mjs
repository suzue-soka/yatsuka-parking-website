import { test } from 'node:test';
import assert from 'node:assert/strict';
import { benefitItems, condLines, conditionText, emWidth, hoursLines, hoursRows, hoursSize, offerSizes } from '../lib/sign-card.js';

test('purchase condition is written tax included', () => {
  assert.equal(conditionText(1000), '税込1,000円以上お買い上げで');
});

test('benefit line splits into condition and discount', () => {
  assert.deepEqual(benefitItems('税込1,000円以上お買い上げで1時間割引／2時間割引'), [
    { cond: '税込1,000円以上お買い上げで', label: '1時間割引' },
    { cond: '', label: '2時間割引' },
  ]);
  assert.deepEqual(benefitItems(''), []);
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
  assert.equal(h, 4.5);
});
