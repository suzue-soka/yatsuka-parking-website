import test from 'node:test';
import assert from 'node:assert/strict';
import { machinesOf, amanoMachineLine, buttonValue, two } from '../lib/button-ids.js';
import { amanoOrderMail } from '../lib/content/mail.js';

const rows = [
  { store_no: 4, machine_no: 2, button: 2, value: null, valid_to: null },
  { store_no: 1, machine_no: 1, button: 1, value: '400', valid_to: null },
  { store_no: 3, machine_no: 2, button: 1, value: 'full', valid_to: null },
  { store_no: 2, machine_no: 1, button: 2, value: '1200', valid_to: null },
  { store_no: 12, machine_no: null, button: null, value: null, valid_to: null }, // a number from before
];

test('Btn. IDs: machines in order, two buttons each, old numbers left out', () => {
  const m = machinesOf(rows);
  assert.deepEqual(m.map((x) => [x.no, x.buttons.map((b) => b.store_no)]), [[1, [1, 2]], [2, [3, 4]]]);
});

test('Btn. IDs: the line for Amano names each button by its 店No.', () => {
  const [m1, m2] = machinesOf(rows);
  assert.equal(amanoMachineLine(m1), '店No.01：400円、店No.02：1,200円');
  assert.equal(amanoMachineLine(m2), '店No.03：全額無料、店No.04：未使用');
  assert.equal(two(7), '07');
  assert.equal(buttonValue({ value: null }, String, 'F'), null);
});

test('Amano email: 店No. per button, no Partner ID, no 店舗ID sentence', () => {
  const base = { name: 'テスト店', representative: 'a', contact: 'b', address: 'c', phone: 'd', email: 'e@example.com', hours: '10:00〜20:00' };
  for (const extra of [{}, { additional: true }, { change: true, target: 'すべてのQR割引発券機', start: '2027-03-01' }]) {
    const mail = amanoOrderMail({ ...base, ...extra, machines: [['QR割引発券機1', '店No.01：400円、店No.02：1,200円']] });
    assert.match(mail.text, /QR割引発券機1：店No\.01：400円、店No\.02：1,200円/);
    assert.doesNotMatch(mail.subject + mail.text + mail.html, /店舗ID|P0\d\d/);
  }
});
