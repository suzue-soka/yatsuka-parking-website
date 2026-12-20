// Park Direct 既契約の切替 contract page (owner, 2026-12-10). Synthetic data in the layout seen on the
// real page on 2026-12-10 (label line, value on the next line).
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseContractPage, samePlate, addressKey } from '../lib/parkdirect-switch.js';
import { planMoves, sameName } from '../lib/monthly-moves.js';
import { composeReading, toKatakana } from '../lib/kana-auto.js';
import { classifyNotice } from '../lib/parkdirect-mail.js';

const page = `株式会社鈴江 谷塚駅東口共同駐車場
NL-0001 谷塚駅東口共同駐車場 区画: 16
ご契約中
既契約切替

切替

申込番号

1234-5678-9012

契約期間

2027/02/01 - 2028/01/31

指定区画

16

契約者情報
お名前

山田 太郎

お名前(フリガナ)

ヤマダ タロウ

住所

〒3400022
埼玉県草加市瀬崎一丁目8-1 テスト 403号
緊急連絡先のお名前

山田 花子
車情報
契約車両
所有車
ダイハツ コペン 青
春日部 580 ほ 3722
トラック（軽トラック含む）利用有無`;

test('reads the contract page', () => {
  assert.deepEqual(parseContractPage(page), {
    app: '1234-5678-9012',
    space: '16',
    name: '山田 太郎',
    kana: 'ヤマダ タロウ',
    postal: '340-0022',
    address: '埼玉県草加市瀬崎一丁目8-1 テスト 403号',
    phones: [],
    vehicle: 'ダイハツ コペン 青',
    plate: { office: '春日部', cls: '580', kana: 'ほ', number: '3722' },
    plateText: null,
    start: '2027-02-01',
    end: '2028-01-31',
  });
});

test('no plate without the car section', () => {
  assert.equal(parseContractPage(page.replace('車情報', '')).plate, null);
});

test('plate match ignores leading zeros and width', () => {
  const plate = { office: '足立', cls: '33C', kana: 'ら', number: '20' };
  assert.ok(samePlate({ plate_office: '足立', plate_class: '３３c', plate_kana: 'ら', plate_number: '0020' }, plate));
  assert.ok(!samePlate({ plate_office: '足立', plate_class: '33C', plate_kana: 'る', plate_number: '20' }, plate));
});

test('switchover email is counted', () => {
  const n = classifyNotice('【要確認】新着の既契約の切替がありました。', '自社区画管理番号：16\nhttps://mgt.park-direct.jp/manage/detail_contract?contract_id=1850181\n');
  assert.deepEqual(n, { kind: 'switch', space: '16', url: 'https://mgt.park-direct.jp/manage/detail_contract?contract_id=1850181', date: null });
});

test('reads address and phones of the contract holder', () => {
  const t = page.replace('住所\n\n〒3400022\n埼玉県草加市瀬崎一丁目8-1 テスト 403号', '住所\n\n〒3400022\n埼玉県草加市瀬崎一丁目8-1 テスト 403号\n\n電話番号\n自宅\t0489999999\n携帯\t09011112222\nメールアドレス\n\nx@example.com');
  const p = parseContractPage(t);
  assert.equal(p.postal, '340-0022');
  assert.equal(p.address, '埼玉県草加市瀬崎一丁目8-1 テスト 403号');
  assert.deepEqual(p.phones, ['0489999999', '09011112222']);
});

test('address key: kanji 丁目 and full-width dashes', () => {
  assert.equal(addressKey('埼玉県草加市瀬崎一丁目8-1 テスト 403号'), '草加市瀬崎1-8-1');
  assert.equal(addressKey('埼玉県草加市瀬崎１－８－１'), '草加市瀬崎1-8-1');
});

// Company switchover pages seen on 2026-12-18 (synthetic names): heading holds the name, 車情報 has
// 不特定多数 or an incomplete plate.
const company = (car) => `申込・契約管理へ戻る
法人
テスト工業株式会社 山田 太郎
NL-0001 谷塚駅東口共同駐車場 区画: 9
申込番号

2010-0000-0000

指定区画

9

契約者情報
法人名

テスト工業株式会社

法人名(フリガナ)

テストコウギョウカブシキガイシャ

担当者名

山田 太郎

車情報
${car}
トラック（軽トラック含む）利用有無`;

test('company page: name from the heading, no plate kept as text', () => {
  const p = parseContractPage(company('契約車両\n不特定多数'));
  assert.equal(p.name, 'テスト工業株式会社 山田 太郎');
  assert.equal(p.plate, null);
  assert.equal(p.plateText, '不特定多数');
  assert.equal(p.kana, 'テストコウギョウカブシキガイシャ');
  const q = parseContractPage(company('契約車両\n所有車\nBMW 430i 白\n春日部 も 58'));
  assert.equal(q.plate, null);
  assert.equal(q.plateText, '春日部 も 58');
  assert.equal(q.vehicle, 'BMW 430i 白');
  assert.equal(parseContractPage(company('契約車両\n\n')).plateText, null);
});

test('reads the フリガナ on the page', () => {
  assert.equal(parseContractPage(page).kana, 'ヤマダ タロウ');
});

test('same name: person, or company whatever the contact', () => {
  assert.ok(sameName('山田　太郎', '山田太郎'));
  assert.ok(sameName('テスト工業株式会社 （担当 鈴木 一郎）', 'テスト工業株式会社 山田 太郎'));
  assert.ok(sameName('株式会社TMS', '株式会社ＴＭＳ 山田 花子'));
  assert.ok(!sameName('山田 太郎', '山田 次郎'));
  assert.ok(!sameName('テスト工業株式会社', 'テスト商事株式会社 山田 太郎'));
});

const pd = (id, name, plate, extra = {}) => ({ id, customer_name: name, ...plate, ...extra });
const P = (n) => ({ plate_office: '春日部', plate_class: '500', plate_kana: 'あ', plate_number: n });

test('moves: plate, name, one Suzue car per Park Direct contract', () => {
  const suzue = [pd(1, '山田 太郎', P('1')), pd(2, '鈴木 一郎', P('2')), pd(3, '原 義夫', P('3')), pd(4, '原 義夫', P('4')), pd(5, '佐藤 花子', P('5'))];
  const park = [
    pd(10, '別人 名前', P('0002')), // same plate, other name (car sold or a relative): moved
    pd(11, '山田 太郎', P('9')), // same name, new car: moved
    pd(12, '原 義夫', P('7')), // two Suzue cars with this name: only one is taken
    pd(13, '高橋 三郎', P('8')), // nobody
  ];
  const moves = planMoves(park, suzue).map((m) => [m.pd.id, m.suzue.id, m.by]);
  assert.deepEqual(moves, [
    [10, 2, 'plate'],
    [11, 1, 'name'],
    [12, 3, 'name'],
  ]);
});

test('moves: name with the same phone is preferred over name alone', () => {
  const suzue = [pd(1, '原 義夫', P('3'), { phone: '0481111111' }), pd(2, '原 義夫', P('4'), { phone: '0482222222' })];
  const moves = planMoves([pd(10, '原 義夫', P('7'), { phone: '048-222-2222' })], suzue);
  assert.deepEqual(moves.map((m) => [m.suzue.id, m.by]), [[2, 'client']]);
});

test('automatic reading: dictionary readings, kana, Latin letters', () => {
  const tokens = [
    { surface_form: '株式会社', reading: 'カブシキガイシャ' },
    { surface_form: 'TMS', reading: undefined },
    { surface_form: ' ' },
    { surface_form: 'ぴお' },
    { surface_form: '鑢', reading: undefined },
  ];
  assert.equal(composeReading(tokens), 'カブシキガイシャティーエムエス ピオ');
  assert.equal(composeReading([{ surface_form: '鑢' }]), null);
  assert.equal(toKatakana('やまだ'), 'ヤマダ');
});
