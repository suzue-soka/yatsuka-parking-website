import test from 'node:test';
import assert from 'node:assert/strict';
import { keptSign } from '../lib/sign-restore.js';

// The re-submission form keeps what the shop answered for its card; Suzue's correction wins (owner, 2026-12-25)
const sim = { open: '10:00', close: '19:00', periods: null, closedNote: '' };
const base = { fields: { store: '株式会社テスト', category: 'retail', public_phone: '048-000-0000' }, sim };
const sheet = { name: '株式会社テスト', line: '携帯電話販売', phone: '048-000-0000', hours: '営業期間：10:00〜19:00', closed: '毎月第3水曜日', heading: '施設ご来店お客様' };

test('nothing corrected: the business line and the shop\'s own hours and closed days stay', () => {
  const k = keptSign(sheet, base, { store: '株式会社テスト', public_phone: '048-000-0000', category: 'retail', sim });
  assert.equal(k.kind, '携帯電話販売');
  assert.deepEqual(k.edits, { hours: '営業期間：10:00〜19:00', closed: '毎月第3水曜日' });
});

test('corrected store name and phone win over the card the shop sent', () => {
  const k = keptSign({ ...sheet, name: '長い名前の店', phone: '048-111-1111' }, base, { store: 'テスト谷塚', public_phone: '048-222-2222', category: 'retail', sim });
  assert.equal(k.edits.name, undefined);
  assert.equal(k.edits.phone, undefined);
});

test('a name the shop wrote over stays while the store name is not corrected', () => {
  const k = keptSign({ ...sheet, name: 'テスト谷塚店' }, base, { store: '株式会社テスト', public_phone: '048-000-0000', category: 'retail', sim });
  assert.equal(k.edits.name, 'テスト谷塚店');
});

test('corrected hours drop the shop\'s hours and closed days', () => {
  const k = keptSign(sheet, base, { store: '株式会社テスト', public_phone: '048-000-0000', category: 'retail', sim: { ...sim, close: '20:00' } });
  assert.deepEqual(k.edits, {});
});

test('a corrected 業種 drops the business line', () => {
  const k = keptSign(sheet, base, { store: '株式会社テスト', public_phone: '048-000-0000', category: 'service', sim });
  assert.equal(k.kind, '');
});

test('a line not in the list comes back as その他 with its text; a clinic keeps its heading', () => {
  const k = keptSign({ ...sheet, line: '中古携帯買取' }, base, { store: '株式会社テスト', public_phone: '048-000-0000', category: 'retail', sim });
  assert.equal(k.kind, 'その他');
  assert.equal(k.edits.line, '中古携帯買取');
  const c = keptSign({ ...sheet, line: '歯科医院', heading: '施設ご来店お客様' }, { ...base, fields: { ...base.fields, category: 'medical' } }, { store: '株式会社テスト', public_phone: '048-000-0000', category: 'medical', sim });
  assert.equal(c.kind, '歯科医院');
  assert.equal(c.who, '施設ご来店お客様');
});

test('no card: nothing kept', () => {
  assert.deepEqual(keptSign(null, base, { category: 'retail', sim }), { kind: '', who: '', edits: {} });
});
