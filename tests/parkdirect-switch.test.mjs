// Park Direct 既契約の切替 contract page (owner, 2026-12-10). Synthetic data in the layout seen on the
// real page on 2026-12-10 (label line, value on the next line).
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseContractPage, samePlate, sameClient, addressKey } from '../lib/parkdirect-switch.js';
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
    postal: '340-0022',
    address: '埼玉県草加市瀬崎一丁目8-1 テスト 403号',
    phones: [],
    vehicle: 'ダイハツ コペン 青',
    plate: { office: '春日部', cls: '580', kana: 'ほ', number: '3722' },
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

test('same client: name plus phone or address', () => {
  const p = { name: '山田 太郎', phones: ['09011112222'], address: '埼玉県草加市瀬崎一丁目8-1 テスト 403号' };
  assert.ok(sameClient({ customer_name: '山田　太郎', phone: '090-1111-2222', address: '' }, p));
  assert.ok(sameClient({ customer_name: '山田太郎', phone: '0480000000', address: '埼玉県草加市瀬崎１－８－１' }, p));
  assert.ok(!sameClient({ customer_name: '山田太郎', phone: '0480000000', address: '埼玉県草加市瀬崎１－８－２' }, p));
  assert.ok(!sameClient({ customer_name: '山田 次郎', phone: '09011112222', address: '' }, p));
});
