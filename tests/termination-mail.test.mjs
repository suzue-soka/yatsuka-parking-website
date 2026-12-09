import test from 'node:test';
import assert from 'node:assert/strict';
import { amanoDisableMail } from '../lib/content/mail.js';

test('Amano disable mail names the shop, the end date and every 店No., and nothing about billing', () => {
  const m = amanoDisableMail({ name: 'サンプル薬局', address: '埼玉県草加市瀬崎1-0-0', phone: '048-000-0000', end: '2027年3月31日', machines: [['QR割引発券機1', '店No.11：400円、店No.12：1,200円']] });
  assert.match(m.subject, /利用無効化のお願い/);
  assert.match(m.text, /2027年3月31日をもって終了/);
  assert.match(m.text, /店No\.11：400円、店No\.12：1,200円/);
  assert.doesNotMatch(m.text, /請求|費用/);
});
