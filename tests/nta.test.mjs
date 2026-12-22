import test from 'node:test';
import assert from 'node:assert/strict';
import { checkDigit, parseRegNumber, normAddress, normName, compare, prefectureCode, parseHoujinXml, checkApplicant } from '../lib/nta.js';

test('check digit: the NTA example 700110005901 gives 8', () => {
  assert.equal(checkDigit('700110005901'), 8);
});

test('number typed by a corporation: 12 digits from the certificate, 13 digits, or T + 13', () => {
  assert.deepEqual(parseRegNumber('7001-10-005901', true), { kind: 'houjin', number: '8700110005901' });
  assert.deepEqual(parseRegNumber('８７００１１０００５９０１', true), { kind: 'houjin', number: '8700110005901' });
  assert.deepEqual(parseRegNumber('T8700110005901', true), { kind: 'houjin', number: '8700110005901' });
  assert.deepEqual(parseRegNumber('1700110005901', true), { error: true }); // wrong check digit
  assert.equal(parseRegNumber('  ', true), null);
});

test('number typed by a sole proprietor: invoice number T + 13', () => {
  assert.deepEqual(parseRegNumber('t8700110005901', false), { kind: 'invoice', number: 'T8700110005901' });
  assert.deepEqual(parseRegNumber('700110005901', false), { error: true });
});

test('names and addresses compared without width, legal form or block-number spelling', () => {
  assert.equal(compare('株式会社鈴江', '（株）鈴江', normName), 'match');
  assert.equal(compare('埼玉県草加市谷塚町１丁目２番３号', '草加市谷塚町1-2-3 ビル2F', normAddress), 'match');
  assert.equal(compare('埼玉県草加市谷塚町一丁目２番地３', '埼玉県草加市谷塚町1-2-3', normAddress), 'match');
  assert.equal(compare('埼玉県草加市瀬崎１丁目２番３号', '草加市谷塚町1-2-3', normAddress), 'mismatch');
  assert.equal(prefectureCode('埼玉県草加市'), '11');
  assert.equal(prefectureCode('草加市'), null);
});

const xml = (rows) => `<?xml version="1.0" encoding="UTF-8"?><corporations><count>${rows.length}</count>${rows
  .map((r) => `<corporation><corporateNumber>${r.n}</corporateNumber><name>${r.name}</name><prefectureName>埼玉県</prefectureName><cityName>草加市</cityName><streetNumber>${r.street}</streetNumber><closeDate>${r.close || ''}</closeDate><closeCause>${r.cause || ''}</closeCause><successorCorporateNumber>${r.succ || ''}</successorCorporateNumber><latest>1</latest></corporation>`)
  .join('')}</corporations>`;
const fake = (body, seen = []) => async (url) => {
  seen.push(url);
  return { ok: true, status: 200, text: async () => body, json: async () => body };
};

test('closed company: date, cause and successor are read', () => {
  const [r] = parseHoujinXml(xml([{ n: '8700110005901', name: '株式会社テスト', street: '谷塚町１丁目２番３号', close: '2025-04-01', cause: '11', succ: '1234567890123' }]));
  assert.deepEqual([r.closeDate, r.closeCause, r.successor, r.address], ['2025-04-01', '11', '1234567890123', '埼玉県草加市谷塚町１丁目２番３号']);
});

test('lookup by number: official data and match marks', async () => {
  const seen = [];
  const r = await checkApplicant(
    { name: '株式会社テスト', address: '草加市谷塚町1-2-3', corporation: true, reg: { kind: 'houjin', number: '8700110005901' } },
    { appId: 'X', fetchImpl: fake(xml([{ n: '8700110005901', name: '株式会社テスト', street: '谷塚町１丁目２番３号' }]), seen) },
  );
  assert.equal(r.status, 'found');
  assert.equal(r.nameMatch, 'match');
  assert.equal(r.addressMatch, 'match');
  assert.match(seen[0], /^https:\/\/api\.houjin-bangou\.nta\.go\.jp\/4\/num\?id=X&number=8700110005901&type=12/);
});

test('no number: name search in the prefecture, at most 5 candidates', async () => {
  const seen = [];
  const rows = Array.from({ length: 7 }, (_, i) => ({ n: String(i), name: `株式会社テスト${i}`, street: `谷塚町${i}` }));
  const r = await checkApplicant({ name: '株式会社テスト', address: '埼玉県草加市谷塚町5', corporation: true, reg: null }, { appId: 'X', fetchImpl: fake(xml(rows), seen) });
  assert.equal(r.status, 'candidates');
  assert.equal(r.total, 7);
  assert.equal(r.candidates.length, 5);
  assert.match(seen[0], /\/name\?id=X&name=%E3%83%86%E3%82%B9%E3%83%88&type=12&mode=2&target=1&close=1&address=11$/);
});

test('invoice number of a sole proprietor', async () => {
  const body = { announcement: [{ registratedNumber: 'T8700110005901', kind: '1', latest: '1', name: '鈴木一郎', tradeName: 'すずき整骨院', address: '', addressRequest: '', registrationDate: '2023-10-01', disposalDate: '', expireDate: '' }] };
  const seen = [];
  const r = await checkApplicant({ name: 'すずき整骨院', address: '草加市', corporation: false, reg: { kind: 'invoice', number: 'T8700110005901' } }, { appId: 'X', fetchImpl: fake(body, seen) });
  assert.equal(r.status, 'found');
  assert.equal(r.official.kind, 'individual');
  assert.equal(r.nameMatch, 'match');
  assert.equal(r.addressMatch, null);
  assert.match(seen[0], /^https:\/\/web-api\.invoice-kohyo\.nta\.go\.jp\/1\/num\?id=X&number=T8700110005901&type=21/);
});

test('without the application ID, or sole proprietor without a number', async () => {
  assert.equal((await checkApplicant({ name: 'a', address: 'b', corporation: true, reg: null }, { appId: '' })).status, 'no_id');
  assert.equal((await checkApplicant({ name: 'a', address: 'b', corporation: false, reg: null }, { appId: 'X' })).status, 'no_number');
  const r = await checkApplicant({ name: 'a', address: 'b', corporation: true, reg: null }, { appId: 'X', fetchImpl: async () => ({ ok: false, status: 500 }) });
  assert.deepEqual([r.status, r.error], ['error', 'HTTP 500']);
});

test('the check is saved every time, the registered address only when found', async () => {
  const { saveRegistryCheck } = await import('../lib/nta.js');
  const rows = [];
  const admin = { from: (t) => ({ upsert: async (row) => (rows.push([t, row]), { error: null }) }) };
  const found = { status: 'found', at: '2026-12-22T00:00:00Z', official: { address: '東京都足立区神明１丁目１番７号' } };
  await saveRegistryCheck(admin, 'p1', found);
  await saveRegistryCheck(admin, 'p1', { status: 'error', at: 'x' });
  assert.deepEqual(rows, [
    ['partner_registry', { partner_id: 'p1', registry_check: found, address: '東京都足立区神明１丁目１番７号', checked_at: '2026-12-22T00:00:00Z' }],
    ['partner_registry', { partner_id: 'p1', registry_check: { status: 'error', at: 'x' } }],
  ]);
});
