import test from 'node:test';
import assert from 'node:assert/strict';
import { applyValuesText } from '../lib/content/apply-values.js';

// Step 2 in a clinic's words (owner, 2026-12-25): what a clinic reads once it names its customers
// 「施設ご来院患者様」 on its map sign card
const LANGS = ['ja', 'en', 'zh'];
const KEYS = ['longVisit', 'badCustomers', 'needVisit', 'needCustomers'];
const SHOP_WORDS = { ja: /当店|お店|ご来店|お客様|店内/, en: /\b(shop|store|customers?)\b/i, zh: /贵店|本店|来店|在店|顾客/ };
// Every text of step 2 with those words, the ones built from a value too
const texts = (t) =>
  [...Object.entries(t.q).map(([k, v]) => [`q.${k}`, v]), ...KEYS.map((k) => [k, t[k]])].map(([k, v]) => [k, typeof v === 'function' ? v('1', '¥400', '¥400') : v]);

test('a clinic reads the sentences the owner approved, in Japanese', () => {
  const t = applyValuesText('ja', 'apply', true);
  assert.equal(t.q.sAllCome, '当院は、|ご来院の患者様の|駐車料金を|全額負担します。');
  assert.equal(t.q.hSame(1), '患者様が院内にいる時間は、|{h} 時間ほどです。');
  assert.equal(t.q.vAll, '月に {n} 人ほど|ご来院になります。');
});

test('the titles, choices, sentences and hints of step 2 change the five words', () => {
  const t = applyValuesText('ja', 'apply', true);
  assert.deepEqual(
    [t.q.part1, t.q.part2, t.q.condCome, t.q.condBuy, t.q.time, t.q.timeDiff],
    ['貴院について', 'ご来院の見込み', 'ご来院の患者様', 'お買い上げの患者様', '院内にいる時間', '患者様によって違う'],
  );
  assert.equal(t.q.sPartBuy, '当院は、|税込 {buy} 円以上|お買い上げの患者様の|駐車料金を|{amount} まで|負担します。');
  assert.equal(t.q.sPartComeMore, '患者様によっては、|{amount} まで|負担します。');
  assert.equal(t.q.vStay('3'), '3時間ほどの患者様は、|月に {n} 人ほど');
  // The hints name the two parts by their titles
  assert.equal(t.needVisit, '「2. 割引サービスの内容」の「貴院について」を入力してください。');
  assert.equal(t.needCustomers, '「2. 割引サービスの内容」の「ご来院の見込み」に、患者様の人数を入力してください。');
  assert.equal(t.badCustomers, '患者様の人数は、1〜99,999の整数で入力してください。');
  assert.equal(t.longVisit, 'ご来院時間が営業時間より長くなっています。入力内容をご確認ください。');
});

test('no shop word is left in a clinic\'s step 2, in the three languages', () => {
  for (const lang of LANGS) {
    const left = texts(applyValuesText(lang, 'apply', true)).filter(([, v]) => SHOP_WORDS[lang].test(v));
    assert.deepEqual(left, [], lang);
  }
});

test('English and Chinese say clinic and patients in the same sentences; "visitors" stays', () => {
  const en = applyValuesText('en', 'apply', true);
  assert.equal(en.q.sAllCome, 'Our clinic pays the whole parking fee of its patients.');
  assert.equal(en.q.hAny, 'My patients stay any length of time while we’re open.');
  assert.equal(en.q.vAll, 'My clinic receives approximately |{n} visitors| in total per month.');
  assert.equal(en.q.vStay('1'), '{n} visitors| a month stay about 1 hour');
  assert.equal(en.needVisit, 'Complete “About your clinic” in “2. Your discount service”.');
  const zh = applyValuesText('zh', 'apply', true);
  assert.equal(zh.q.sAllCome, '本院为来院患者|全额承担停车费。');
  assert.equal(zh.q.hSame(1), '患者在院时间|约 {h} 小时。');
  assert.equal(zh.needVisit, '请填写「2. 优惠服务内容」中的「关于贵院」。');
});

test('a shop, and a clinic that keeps 「施設ご来店お客様」, read the same texts as before', () => {
  for (const lang of LANGS) {
    const before = texts(applyValuesText(lang, 'apply'));
    applyValuesText(lang, 'apply', true);
    assert.deepEqual(texts(applyValuesText(lang, 'apply')), before, lang);
    assert.deepEqual(texts(applyValuesText(lang, 'apply', false)), before, lang);
  }
  assert.equal(applyValuesText('ja', 'apply').q.sAllCome, '当店は、|ご来店のお客様の|駐車料金を|全額負担します。');
  assert.equal(applyValuesText('ja').q.part1, 'お店について');
});

test('for a clinic, nothing outside step 2\'s titles, choices, sentences and hints changes', () => {
  for (const lang of LANGS) {
    for (const mode of ['apply', undefined]) {
      const shop = applyValuesText(lang, mode);
      const clinic = applyValuesText(lang, mode, true);
      const changed = Object.keys(shop).filter((k) => shop[k] !== clinic[k]);
      // A text without a shop word stays as it is (the English hint for the visitors)
      assert.ok(changed.includes('q'), `${lang} ${mode}`);
      assert.deepEqual(changed.filter((k) => k !== 'q' && !KEYS.includes(k)), [], `${lang} ${mode}`);
    }
  }
  // The help lines under the step title keep お客様
  assert.match(applyValuesText('ja', 'apply', true).valueHelp, /お客様/);
});
