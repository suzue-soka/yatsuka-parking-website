import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DISCOUNT_TYPES, VOLUME_TIERS } from '../lib/program-data.js';

test('program figures match the database seed', () => {
  assert.deepEqual(DISCOUNT_TYPES.map((d) => [d.code, d.yen]), [['1h', 300], ['2h', 600], ['3h', 900], ['4h', 1200], ['y1400', 1400], ['24h', 2700]]);
  assert.deepEqual(VOLUME_TIERS.map((t) => [t.min, t.max, t.rate]), [[1, 600, 10], [601, 800, 20], [801, null, 30]]);
});

test('published example: 80 × 1h at 10% = 21,600', () => {
  const tier = VOLUME_TIERS.find((t) => 80 >= t.min && (t.max === null || 80 <= t.max));
  assert.equal(Math.floor(300 * 80 * (1 - tier.rate / 100)), 21600);
});

test('application estimate uses the top of the usage range and its volume discount', async () => {
  const { estimateMonthly, USAGE_COUNT } = await import('../lib/program-data.js');
  assert.deepEqual(estimateMonthly(USAGE_COUNT['u1-200'], 300), { count: 200, gross: 60000, rate: 10, total: 54000 });
  assert.equal(estimateMonthly(USAGE_COUNT['u201-600'], 600).total, 324000);
  assert.equal(estimateMonthly(USAGE_COUNT['u601-800'], 1200).total, 768000);
  assert.equal(estimateMonthly(USAGE_COUNT['u801+'], 2700).total, 1513890);
});

// The hotel's guest fee question in the language of the page; the card itself stays Japanese (owner, 2026-12-25)
test('the hotel fee choices and the price box are translated on the form; the card text stays Japanese', async () => {
  const { programText } = await import('../lib/content/program.js');
  const form = (lang) => { const s = programText(lang).sign; return [s.stayFree, s.stayPaid, ...s.nightBox]; };
  assert.deepEqual(form('ja'), ['駐車料金無料', '有料', '1泊', '円（税込）']);
  assert.deepEqual(form('en'), ['Free parking', 'Paid', '¥', 'a night (incl. tax)']);
  assert.deepEqual(form('zh'), ['免费停车', '收费', '每晚', '日元（含税）']);
  for (const lang of ['ja', 'en', 'zh']) {
    const s = programText(lang).sign;
    assert.deepEqual([s.free, s.guests, s.night('4,800')], ['駐車料金無料', 'ご宿泊のお客様', '1泊4,800円（税込）'], lang);
  }
});

// A clinic's card starts on 施設ご来院患者様 (owner, 2026-12-25)
test('a clinic card names its patients until the clinic picks the other heading', async () => {
  const { clinicWho, CLINIC_WHO } = await import('../lib/content/card-lines.js');
  assert.equal(clinicWho(''), '施設ご来院患者様');
  assert.equal(clinicWho(undefined), '施設ご来院患者様');
  assert.equal(clinicWho('施設ご来店お客様'), '施設ご来店お客様');
  assert.deepEqual(CLINIC_WHO, ['施設ご来店お客様', '施設ご来院患者様']);
});
