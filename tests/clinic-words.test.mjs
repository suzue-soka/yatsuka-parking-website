import test from 'node:test';
import assert from 'node:assert/strict';
import { applyValuesText } from '../lib/content/apply-values.js';

// Step 2 in a clinic's words (owner, 2026-12-25): what a business of the 業種 病院・クリニック reads, whatever
// it prints on its map sign card
const LANGS = ['ja', 'en', 'zh'];
const KEYS = ['longVisit', 'badCustomers', 'needVisit', 'needCustomers', 'estTitle', 'maxNote'];
const SHOP_WORDS = { ja: /当店|お店|ご来店|お客様|店内/, en: /\b(shop|store|customers?)\b/i, zh: /贵店|本店|来店|在店|顾客/ };
// Every text of step 2 with those words, the ones built from a value too
const texts = (t) =>
  [...Object.entries(t.q).map(([k, v]) => [`q.${k}`, v]), ...KEYS.map((k) => [k, t[k]])].map(([k, v]) => [k, typeof v === 'function' ? v('1', '¥400', '¥400') : v]);

test('a clinic reads the sentences the owner approved, in Japanese', () => {
  const t = applyValuesText('ja', 'apply', 'clinic');
  assert.equal(t.q.sAllCome, '当院は、|ご来院の患者様の|駐車料金を|全額負担します。');
  assert.equal(t.q.hSame(1), '患者様が院内にいる時間は、|{h} 時間ほどです。');
  assert.equal(t.q.vAll, '月に {n} 人ほど|ご来院になります。');
});

test('the titles, choices, sentences and hints of step 2 change the five words', () => {
  const t = applyValuesText('ja', 'apply', 'clinic');
  assert.deepEqual(
    [t.q.part1, t.q.part2, t.q.condCome, t.q.condBuy, t.q.time, t.q.timeDiff],
    ['貴院について', 'ご来院の見込み', 'ご来院の患者様', '一定額以上お支払いの患者様', '院内にいる時間', '患者様によって違う'],
  );
  // A clinic's condition is a payment, with no 税込 (owner, 2026-12-25: 「お支払いが3,000円以上の患者様」)
  assert.equal(t.q.sPartBuy, '当院は、|お支払いが {buy} 円以上の|患者様の|駐車料金を|{amount} まで|負担します。');
  assert.equal(t.q.vBuy('3,000'), 'お支払いが3,000円以上の|患者様は、|月に {n} 人ほどです。');
  assert.equal(t.q.sPartComeMore, '院内にいる時間が長い|患者様には、|{amount} まで|負担します。');
  assert.equal(t.q.sPartStayFirst(1), '当院は、|院内にいる時間が|1時間ほどの患者様の|駐車料金を、|{amount} まで|負担します。');
  assert.equal(t.q.vStay('3'), '院内にいる時間が|3時間ほどの患者様は、|月に {n} 人ほどです。');
  assert.equal(t.buyCond('3000'), '3,000円以上のお支払いで ');
  // The hints name the two parts by their titles
  assert.equal(t.needVisit, '「2. 割引サービスの内容」の「貴院について」を入力してください。');
  assert.equal(t.needCustomers, '「2. 割引サービスの内容」の「ご来院の見込み」に、患者様の人数を入力してください。');
  assert.equal(t.badCustomers, '患者様の人数は、1〜99,999の整数で入力してください。');
  assert.equal(t.longVisit, 'ご来院時間が営業時間より長くなっています。入力内容をご確認ください。');
});

test('no shop word is left in a clinic\'s step 2, in the three languages', () => {
  for (const lang of LANGS) {
    const left = texts(applyValuesText(lang, 'apply', 'clinic')).filter(([, v]) => SHOP_WORDS[lang].test(v));
    assert.deepEqual(left, [], lang);
  }
});

test('English and Chinese say clinic and patients in the same sentences; "visitors" stays', () => {
  const en = applyValuesText('en', 'apply', 'clinic');
  assert.equal(en.q.sAllCome, 'Our clinic pays the whole parking fee of its patients.');
  assert.equal(en.q.hAny, 'My patients stay any length of time while we’re open.');
  assert.equal(en.q.vAll, 'My clinic receives approximately |{n} visitors| in total per month.');
  assert.equal(en.q.vStay('1'), '{n} visitors| a month stay about 1 hour');
  assert.equal(en.needVisit, 'Complete “About your clinic” in “2. Your discount service”.');
  const zh = applyValuesText('zh', 'apply', 'clinic');
  assert.equal(zh.q.sAllCome, '本院为来院患者|全额承担停车费。');
  assert.equal(zh.q.hSame(1), '患者在院时间|约 {h} 小时。');
  assert.equal(zh.needVisit, '请填写「2. 优惠服务内容」中的「关于贵院」。');
});

test('a shop reads the same texts whether or not a clinic was served before it', () => {
  for (const lang of LANGS) {
    const before = texts(applyValuesText(lang, 'apply'));
    applyValuesText(lang, 'apply', 'clinic');
    assert.deepEqual(texts(applyValuesText(lang, 'apply')), before, lang);
    assert.deepEqual(texts(applyValuesText(lang, 'apply', 'shop')), before, lang);
  }
  assert.equal(applyValuesText('ja', 'apply').q.sAllCome, '当店は、|ご来店のお客様の|駐車料金を|全額負担します。');
  assert.equal(applyValuesText('ja').q.part1, 'お店について');
});

test('for a clinic, nothing outside step 2\'s titles, choices, sentences and hints changes', () => {
  for (const lang of LANGS) {
    for (const mode of ['apply', undefined]) {
      const shop = applyValuesText(lang, mode);
      const clinic = applyValuesText(lang, mode, 'clinic');
      const changed = Object.keys(shop).filter((k) => shop[k] !== clinic[k]);
      // A text without a shop word stays as it is (the English hint for the visitors)
      assert.ok(changed.includes('q'), `${lang} ${mode}`);
      // The condition in front of a button's value in the review window follows the same words
      // and so does the estimate box (owner, 2026-12-25): its four lines on the application form
      assert.deepEqual(changed.filter((k) => k !== 'q' && k !== 'buyCond' && k !== 'est' && !KEYS.includes(k)), [], `${lang} ${mode}`);
      if (shop.est) assert.deepEqual(Object.keys(shop.est).filter((k) => String(shop.est[k]) !== String(clinic.est[k]) && !['estimate', 'bill', 'example', 'note'].includes(k)), [], `${lang} ${mode}`);
    }
  }
  // The help lines under the step title keep お客様
  assert.match(applyValuesText('ja', 'apply', 'clinic').valueHelp, /お客様/);
});

test('a clinic\'s estimate box says ご来院 and 患者様 (owner, 2026-12-25)', () => {
  const t = applyValuesText('ja', 'apply', 'clinic');
  assert.deepEqual(t.est.estimate('80'), ['月80人のご来院による', '月額の目安']);
  assert.equal(t.est.bill, 'ご請求額は、患者様ごとに実際に割り引かれた金額の合計です。');
  assert.equal(t.est.example, '例：認証金額400\u2060円で、駐車料金が200\u2060円の患者様は、200\u2060円のご請求です。');
  assert.equal(t.est.note, 'ご来院人数が見込みより増えた場合は、この目安を上回ることがあります。');
  assert.equal(applyValuesText('ja', undefined, 'clinic').estTitle('80'), '月80人のご来院による月額の目安（税込）');
  // The other lines of the estimate, and a shop's box, stay as they are
  assert.equal(t.est.tax, applyValuesText('ja', 'apply').est.tax);
  assert.deepEqual(applyValuesText('ja', 'apply').est.estimate('80'), ['月80人のご来店による', '月額の目安']);
  const en = applyValuesText('en', 'apply', 'clinic');
  assert.equal(en.est.bill, 'Your invoice is the total of the discounts actually given to each patient.');
  assert.equal(applyValuesText('zh', 'apply', 'clinic').est.note, '来院人数超过预估时，可能会高于此参考金额。');
  for (const lang of LANGS) {
    const c = applyValuesText(lang, 'apply', 'clinic');
    const box = [c.est.estimate('80').join(''), c.est.bill, c.est.example, c.est.note, c.estTitle('80'), c.maxNote];
    assert.deepEqual(box.filter((v) => SHOP_WORDS[lang].test(v)), [], lang);
  }
});

// The words of the purchase condition by 業種 (owner, 2026-12-25)
test('a salon, a restaurant, leisure and real estate read ご利用; a shop keeps お買い上げ', () => {
  const use = applyValuesText('ja', 'apply', 'use');
  assert.equal(use.q.sPartBuy, '当店は、|税込 {buy} 円以上|ご利用のお客様の|駐車料金を|{amount} まで|負担します。');
  assert.equal(use.q.vBuy('4,500'), '税込4,500円以上|ご利用のお客様は、|月に {n} 人ほどです。');
  assert.equal(use.buyCond('4500'), '税込4,500円以上のご利用で ');
  const shop = applyValuesText('ja', 'apply');
  assert.equal(shop.q.vBuy('1,000'), '税込1,000円以上|お買い上げのお客様は、|月に {n} 人ほどです。');
  assert.equal(shop.q.vStay('3'), '3時間ほど|ご利用のお客様は、|月に {n} 人ほどです。');
  // Both amounts say whose they are when the stays differ
  assert.equal(shop.q.sPartStayFirst(1), '当店は、|1時間ほど|ご利用のお客様の|駐車料金を、|{amount} まで|負担します。');
  assert.equal(shop.q.sPartStayMore(3), '3時間ほど|ご利用のお客様には、|{amount} まで|負担します。');
  assert.equal(shop.q.sPartComeMore, '長時間ご利用のお客様には、|{amount} まで|負担します。');
});

test('a hotel reads its own two parts: one button for a night, and the nights a month', () => {
  const t = applyValuesText('ja', 'apply', 'hotel');
  assert.deepEqual([t.q.part1, t.q.part2], ['ホテルについて', 'ご宿泊の見込み']);
  assert.equal(t.q.sHotel, '当ホテルは、|ご宿泊のお客様の|駐車料金を|1泊ごとに|負担します。');
  assert.equal(t.q.vHotel, 'ご宿泊のお客様のご利用は、|月に合計 {n} 泊ほどです。');
  assert.equal(t.nights(1), '1泊');
});
