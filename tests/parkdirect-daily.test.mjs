import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readActiveRows, combine, runDaily } from '../lib/parkdirect-daily.js';
import { applyCustomerList } from '../lib/parkdirect-sync.js';
import { findFaults } from '../lib/parkdirect-faults.js';
import { buildMail, faultText, prepareMail, sendFaultMail, PD_MAIL } from '../lib/parkdirect-fault-mail.js';
import { ownAddress } from '../lib/mail.js';
import { fillMissingKana } from '../lib/kana-auto.js';
import { planUpload, parseCustomerList, COL } from '../lib/parkdirect-customers.js';

const car = (o) => ({
  source: 'parkdirect', status: 'active', customer_name: 'A', customer_kana: 'エー', contract_code: 'X1', space_no: '1',
  plate_office: '足立', plate_class: '331', plate_kana: 'ら', plate_number: '1507', start_date: '2026-07-01', end_date: '2027-06-30', ...o,
});

test('tab rows: space number, plate and dates are read; what the tab lacks is noted; dates written another way are a problem', () => {
  const { rows, problems } = readActiveRows([
    { space: '区画 033', plate: '足立 331 ら 1507', start: '2027/02/01', end: '2028/01/31' },
    { space: '', plate: '' },
    { space: '36', plate: '不特定多数' },
  ]);
  assert.deepEqual(problems, []);
  assert.deepEqual(rows.map((r) => r.lacks), [{}, { space: 'missing', start: 'missing', end: 'missing', plate: 'missing' }, { start: 'missing', end: 'missing' }]);
  assert.deepEqual(readActiveRows([{ space: '1', start: '令和9年2月1日' }, { space: '2', start: 'x' }]).problems, ['format:利用期間 開始']);
  const one = readActiveRows([{ space: '1', start: '2027/02/01' }, { space: '2', start: 'x' }]);
  assert.deepEqual([one.problems, one.rows[1].lacks.start], [[], 'wrong']);
  assert.equal(rows[0].space, '33');
  assert.deepEqual(rows[0].plate, { office: '足立', cls: '331', kana: 'ら', number: '1507' });
  assert.equal(rows[0].start, '2027-02-01');
  assert.equal(rows[2].plate, null);
});

test('switched customer: 申込者 row joined by space, tab dates win, never cancelled for being absent', () => {
  const active = readActiveRows([
    { space: '1', plate: '足立 331 ら 1507', start: '2026/07/01', end: '2027/06/30' },
    { space: '33', plate: '春日部 580 ほ 3722', start: '2027/02/01', end: '2028/01/31' },
  ]).rows;
  const parsed = {
    cars: [car({ external_ref: 'PD 1111-1111-1111' })],
    applicants: [car({ external_ref: 'PD 2222-2222-2222', space_no: '33', start_date: null, end_date: null, contract_code: null, plate_office: null, plate_class: null, plate_kana: null, plate_number: null })],
  };
  const stored = [car({ id: 1, external_ref: 'PD 1111-1111-1111' }), car({ id: 2, external_ref: 'PD 9999-9999-9999', space_no: '50' })];
  const { cars, inFile, report } = combine({ active, parsed, stored });
  const sw = cars.find((c) => c.external_ref === 'PD 2222-2222-2222');
  assert.equal(sw.start_date, '2027-02-01');
  assert.equal(sw.plate_office, '春日部');
  assert.ok(inFile.has('PD 2222-2222-2222'));
  assert.deepEqual(report.storedNotOnList, ['50']);
  assert.ok(!cars.some((c) => c.external_ref === 'PD 9999-9999-9999'));
});

test('a contract older than the export keeps its stored data; the tab still clears its plate', () => {
  const active = readActiveRows([{ space: '7', plate: '', start: '2025/01/01', end: '2027/12/31' }]).rows;
  const stored = [car({ id: 3, external_ref: 'PD 3333-3333-3333', space_no: '7', customer_kana: 'ビー' })];
  const { cars, inFile } = combine({ active, parsed: { cars: [], applicants: [] }, stored });
  assert.equal(cars[0].customer_kana, 'ビー');
  assert.equal(cars[0].end_date, '2027-12-31');
  assert.equal(cars[0].plate_number, null);
  assert.ok(!inFile.has('PD 3333-3333-3333'));
});

test('Park Direct overwrites ours, empty fields too; katakana kept only while Park Direct has none and the name is the same', () => {
  const old = car({ id: 1, external_ref: 'r', phone: '0489000000', customer_kana: 'エー', kana_auto: true });
  const u1 = planUpload([car({ external_ref: 'r', phone: null, plate_number: null, customer_kana: null })], [old]).updates[0];
  assert.equal(u1.patch.phone, null);
  assert.equal(u1.patch.plate_number, null);
  assert.ok(!('customer_kana' in u1.patch));
  const u2 = planUpload([car({ external_ref: 'r', customer_kana: 'エービー' })], [old]).updates[0];
  assert.equal(u2.patch.customer_kana, 'エービー');
  assert.equal(u2.patch.kana_auto, false);
  const u3 = planUpload([car({ external_ref: 'r', customer_name: 'B', customer_kana: null })], [old]).updates[0];
  assert.equal(u3.patch.customer_kana, null);
  const u4 = planUpload([car({ external_ref: 'r', contract_code: undefined })], [car({ id: 1, external_ref: 'r', contract_code: 'Z9' })]);
  assert.equal(u4.updates.length, 0);
});

test('export: name, address and phone of the 利用者; a company gives its contact, without reading', () => {
  const head = [COL.role, COL.app, COL.space, COL.start, COL.end, COL.userKind, COL.userName, COL.userKana, COL.userCorp, COL.userPerson, COL.userPostal, COL.userAddress, COL.userPhoneHome, COL.userPhoneMobile];
  const rest = Object.values(COL).filter((h) => !head.includes(h));
  const row = (v) => [...v, ...rest.map(() => '')].map((x) => `"${x}"`).join(',');
  const csv = [
    [...head, ...rest].join(','),
    row(['契約者', '1', '5', '2026/07/01', '2027/06/30', '個人', '山田 太郎', 'ヤマダ タロウ', '', '', '340-0001', '草加市1', '0489000000', '09000000000']),
    row(['契約者', '2', '6', '2026/07/01', '2027/06/30', '法人', '', '', '株式会社A', '佐藤 花子', '340-0002', '草加市2', '', '08000000000']),
    row(['契約者', '3', '8', '2026/07/01', '2027/06/30', '個人', '鈴木 一郎', '', '', '', '340-0003', '草加市3', '', '07000000000']),
  ].join('\n');
  const { cars, noKana } = parseCustomerList(csv, '2026-12-23');
  assert.equal(cars[0].customer_name, '山田 太郎');
  assert.equal(cars[0].customer_kana, 'ヤマダ タロウ');
  assert.equal(cars[0].phone, '09000000000');
  assert.equal(cars[0].address, '草加市1');
  assert.equal(cars[1].customer_name, '佐藤 花子');
  assert.equal(cars[1].customer_kana, null);
  assert.equal(cars[1].phone, '08000000000');
  assert.deepEqual([...noKana], ['PD 3']); // the private user without フリガナ, not the company's contact
});

test('faults: file-only fields judged only when the row was in the file; katakana asked only for a private user', () => {
  const a = car({ external_ref: 'a', contract_code: null, customer_kana: null, phone: null });
  const b = car({ external_ref: 'b', space_no: '2', contract_code: null, plate_number: '1508', phone: null, postal_code: null, address: null });
  const f = findFaults([a, b], { inFile: new Set(['a']) });
  assert.deepEqual(f.filter((x) => x.external_ref === 'a').map((x) => x.field).sort(), ['address', 'contractCode', 'phone', 'postal']);
  assert.equal(f.filter((x) => x.external_ref === 'b').length, 0);
  // Asked although the site still holds a reading: Park Direct's own field is empty.
  const k = findFaults([car({ external_ref: 'c', postal_code: '340-0001', address: '草加市1', phone: '0489000000' })], { inFile: new Set(['c']), noKana: new Set(['c']) });
  assert.deepEqual(k.map((x) => [x.field, x.problem]), [['kana', 'missing']]);
});

test('faults: missing, wrong and repeated plate, repeated space, end before start', () => {
  const f = findFaults([
    car({ external_ref: 'a', plate_number: null }),
    car({ external_ref: 'f', space_no: '6', plate_office: null, plate_class: null, plate_kana: null, plate_number: null }),
    car({ external_ref: 'b', space_no: '2', plate_class: 'ABC' }),
    car({ external_ref: 'c', space_no: '3' }),
    car({ external_ref: 'd', space_no: '3' }),
    car({ external_ref: 'e', space_no: '5', plate_number: '9', end_date: '2026-01-01' }),
  ]);
  const has = (ref, field, problem) => f.some((x) => x.external_ref === ref && x.field === field && x.problem === problem);
  assert.ok(has('a', 'plate', 'partial'));
  assert.ok(has('f', 'plate', 'missing'));
  assert.ok(has('b', 'plate', 'wrong'));
  assert.ok(has('c', 'plate', 'duplicate') && has('d', 'plate', 'duplicate'));
  assert.ok(has('c', 'space', 'duplicate'));
  assert.ok(has('e', 'end', 'dates'));
});

const fault = (o) => ({ external_ref: 'PD 1', space_no: '12', field: 'plate', problem: 'missing', first_seen: '2026-12-20T21:05:00Z', asked_at: null, resolved_at: null, ...o });

test('email: summary and one table per Park Direct list; contract number missing reads 未入力', () => {
  const cars = new Map([['PD 2', { contract_code: 'AB12CD34', plate_office: '春日部', plate_class: '', plate_kana: 'も', plate_number: '58' }]]);
  const m = buildMail([
    fault({ asked_at: '2026-12-21T01:00:00Z' }),
    fault({ field: 'contractCode', asked_at: '2026-12-21T01:00:00Z' }),
    fault({ external_ref: 'PD 2', space_no: '41', problem: 'partial', first_seen: '2026-12-23T21:05:00Z' }),
    fault({ external_ref: 'PD 2', space_no: '41', field: 'kana', first_seen: '2026-12-23T21:05:00Z' }),
    fault({ external_ref: 'PD 3', space_no: '7', field: 'start', first_seen: '2026-12-23T21:05:00Z' }),
  ], { cars, downloadedAt: '2026-12-23T21:05:00Z', mode: 'manual' });
  assert.equal(m.subject, '【自動通知・要対応】谷塚駅東口共同駐車場（NL-0001）｜契約データ不備：新規3件・未解消2件');
  assert.deepEqual(m.counts, { contracts: 3, items: 5, fresh: 3, open: 2 });
  assert.match(m.text, /・データ取得日時：2026年12月24日 06:05\n・対象契約数：3件\n・不備項目数：5件（新規 3件・未解消 2件）\n━/);
  const [first, second] = m.text.split('■ 対象リスト：顧客リスト出力（2件）');
  assert.match(first, /■ 対象リスト：利用顧客（3件）\n当駐車場では/);
  assert.match(first, /区画番号｜契約番号｜不備内容｜初回検出日\n7｜未入力｜契約開始日未入力｜12\/24\n12｜未入力｜車両ナンバー未入力｜12\/21\n41｜AB12CD34｜車両ナンバーの一部未入力（分類番号）｜12\/24\n/);
  assert.match(second, /12｜未入力｜契約番号未入力｜12\/21\n41｜AB12CD34｜利用者名のフリガナ未入力｜12\/24\n/);
  assert.match(m.text, /※本メールは月極契約データの定期チェックに基づき、自動作成されています。/);
  assert.doesNotMatch(m.text, /通知番号|対象データ|状況/);
  assert.equal(m.text.split('谷塚駅東口共同駐車場').length - 1, 1);
  assert.doesNotMatch(m.html, /PD 1/);
  const auto = buildMail([fault({ asked_at: '2026-12-21T01:00:00Z' })], { mode: 'auto' });
  assert.equal(auto.subject, '【自動リマインド】谷塚駅東口共同駐車場（NL-0001）｜契約データ不備：未解消1件');
  assert.match(auto.text, /自動作成・自動送信されています。/);
  assert.doesNotMatch(auto.text, /顧客リスト出力/);
  assert.equal(buildMail([]), null);
  assert.equal(faultText({ field: 'space', problem: 'duplicate' }), '同じ区画番号の契約がほかにもあります');
});

// A small in-memory stand-in for the Supabase client: the calls the mail and katakana code make.
function memoryDb(tables) {
  let nextId = 100;
  return {
    tables,
    from(name) {
      const rows = (tables[name] ||= []);
      const where = [];
      let op = 'select', payload, single = false, max = Infinity, sort = null;
      const q = {
        select: () => q,
        insert: (v) => ((op = 'insert'), (payload = v), q),
        update: (v) => ((op = 'update'), (payload = v), q),
        eq: (k, v) => (where.push((r) => r[k] === v), q),
        is: (k, v) => (where.push((r) => (r[k] ?? null) === v), q),
        in: (k, v) => (where.push((r) => v.includes(r[k])), q),
        gte: (k, v) => (where.push((r) => r[k] >= v), q),
        order: (k) => ((sort = k), q),
        limit: (n) => ((max = n), q),
        single: () => ((single = true), q),
        maybeSingle: () => ((single = true), q),
        then: (ok, bad) => Promise.resolve().then(() => {
          if (op === 'insert') {
            const made = [payload].flat().map((p) => ({ id: nextId++, state: 'draft', created_at: new Date(nextId).toISOString(), ...p }));
            rows.push(...made);
            return { data: single ? { ...made[0] } : made.map((r) => ({ ...r })), error: null };
          }
          let hit = rows.filter((r) => where.every((w) => w(r)));
          if (op === 'update') hit.forEach((r) => Object.assign(r, payload));
          if (sort) hit = [...hit].sort((a, b) => (a[sort] < b[sort] ? 1 : -1));
          const data = hit.slice(0, max).map((r) => ({ ...r }));
          return { data: single ? data[0] ?? null : data, error: null };
        }).then(ok, bad),
      };
      return q;
    },
  };
}
const mailDb = (mode, faults) => memoryDb({
  monthly_settings: [{ id: 1, pd_mail_mode: mode }],
  monthly_cars: [{ source: 'parkdirect', external_ref: 'PD 1', contract_code: 'AB12CD34' }],
  parkdirect_faults: faults,
  parkdirect_fault_mails: [],
  parkdirect_runs: [],
});
const at = (day, hour = '06:05') => new Date(`2026-12-${day}T${hour}:00+09:00`);

test('manual: one waiting email; a download adds new items, erases corrected ones and updates the date; never sent alone', async () => {
  const sent = [];
  const send = async (m) => sent.push(m);
  const db = mailDb('manual', [fault({ id: 1 }), fault({ id: 2, field: 'phone' })]);
  const mails = db.tables.parkdirect_fault_mails;
  const a = await prepareMail(db, { now: at(24), send });
  assert.match(mails[0].body, /データ取得日時：2026年12月24日 06:05/);
  assert.match(mails[0].body, /利用者の電話番号未入力/);

  db.tables.parkdirect_faults[1].resolved_at = 'x';
  db.tables.parkdirect_faults.push(fault({ id: 3, field: 'end', first_seen: '2026-12-24T21:05:00Z' }));
  const b = await prepareMail(db, { now: at(25), send });
  assert.equal(b.mail, a.mail);
  assert.equal(mails.length, 1);
  assert.match(mails[0].body, /データ取得日時：2026年12月25日 06:05/);
  assert.match(mails[0].body, /契約終了日未入力｜12\/25/);
  assert.doesNotMatch(mails[0].body, /電話番号/);
  assert.deepEqual(mails[0].fault_ids, [1, 3]);
  // The red date is the day each item was added.
  assert.equal(db.tables.parkdirect_faults[0].drafted_at, at(24).toISOString());
  assert.equal(db.tables.parkdirect_faults[2].drafted_at, at(25).toISOString());
  assert.equal(sent.length, 0);

  assert.deepEqual(await sendFaultMail(db, a.mail, 'admin', { now: at(25, '10:00'), send }), { ok: true });
  assert.equal(sent.length, 1);
  assert.match(sent[0].text, /自動作成されています/);
  assert.equal(db.tables.parkdirect_faults[0].asked_at, at(25, '10:00').toISOString());
  assert.equal(db.tables.parkdirect_faults[0].drafted_at, null);
});

test('manual: everything corrected empties the waiting email', async () => {
  const db = mailDb('manual', [fault({ id: 1 })]);
  await prepareMail(db, { now: at(24) });
  db.tables.parkdirect_faults[0].resolved_at = 'x';
  assert.deepEqual(await prepareMail(db, { now: at(25) }), { mail: null, added: 0, sent: false });
  assert.equal(db.tables.parkdirect_fault_mails[0].state, 'discarded');
});

test('automatic: only the 6:00 check sends, every day, once a day; other downloads update the waiting email', async () => {
  const sent = [];
  const send = async (m) => sent.push(m);
  const db = mailDb('auto', [fault({ id: 1 })]);
  const mails = db.tables.parkdirect_fault_mails;
  assert.equal((await prepareMail(db, { now: at(24, '03:00'), send })).sent, false); // before 6:00
  assert.equal(mails.length, 1);
  assert.equal((await prepareMail(db, { now: at(24), send, morning: true })).sent, true);
  assert.match(sent[0].subject, /新規1件$/);
  assert.match(sent[0].text, /自動作成・自動送信されています/);
  db.tables.parkdirect_faults.push(fault({ id: 2, field: 'end' }));
  assert.equal((await prepareMail(db, { now: at(24, '15:00'), send })).sent, false); // later download, same day
  assert.equal(sent.length, 1);
  assert.equal(mails.filter((m) => m.state === 'draft').length, 1);
  assert.equal((await prepareMail(db, { now: at(25), send, morning: true })).sent, true);
  assert.match(sent[1].subject, /新規1件・未解消1件$/);
  assert.equal((await prepareMail(db, { now: at(26), send, morning: true })).sent, true);
  assert.match(sent[2].subject, /^【自動リマインド】.*未解消2件$/);
  db.tables.parkdirect_faults.forEach((f) => (f.resolved_at = 'x'));
  assert.equal((await prepareMail(db, { now: at(27), send, morning: true })).sent, false);
  assert.equal(sent.length, 3);
});

test('manual: every download makes an email and each can be sent; switched to automatic, nothing more that day', async () => {
  const sent = [];
  const send = async (m) => sent.push(m);
  const db = mailDb('manual', [fault({ id: 1 })]);
  for (const hour of ['00:30', '02:00', '05:00']) {
    const r = await prepareMail(db, { now: at(24, hour), send });
    assert.deepEqual(await sendFaultMail(db, r.mail, 'admin', { now: at(24, hour), send }), { ok: true });
  }
  assert.equal(sent.length, 3);
  db.tables.monthly_settings[0].pd_mail_mode = 'auto';
  assert.equal((await prepareMail(db, { now: at(24), send, morning: true })).sent, false);
  assert.equal(sent.length, 3);
  assert.equal((await prepareMail(db, { now: at(25), send, morning: true })).sent, true);
});

test('automatic: a failed send tells admin@, stays waiting and goes the next morning', async () => {
  process.env.SMTP_USER ||= 'admin@example.test';
  const db = mailDb('auto', [fault({ id: 1 })]);
  const notices = [];
  const send = async (m) => {
    if (m.to === PD_MAIL) throw new Error('smtp down');
    notices.push(m);
  };
  const r = await prepareMail(db, { now: at(24), send, morning: true });
  assert.equal(r.error, 'send');
  assert.equal(db.tables.parkdirect_faults[0].asked_at, null);
  assert.equal(notices.length, 1);
  assert.equal(notices[0].to, ownAddress());
  assert.match(notices[0].text, /2026年12月24日 06:05.*送れませんでした[\s\S]*smtp down/);
  const sent = [];
  assert.equal((await prepareMail(db, { now: at(25), send: async (m) => sent.push(m), morning: true })).sent, true);
  assert.equal(sent.length, 1);
});

// Whole runs on the in-memory database.
const csvOf = (list) => {
  const heads = Object.values(COL);
  return [heads, ...list.map((o) => Object.entries(COL).map(([k]) => o[k] ?? ''))].map((r) => r.map((v) => `"${v}"`).join(',')).join('\n');
};
const contract = (o) => ({
  role: '契約者', app: '1', space: '5', spaceId: 'K1', contractNo: 'AB12CD34', start: '2026/07/01', end: '2027/06/30', userKind: '個人', userName: '山田 太郎', userKana: 'ヤマダ タロウ',
  userPostal: '340-0001', userAddress: '草加市1', userPhoneMobile: '09000000000', office: '足立', cls: '331', plateKana: 'ら', number: '1507', ...o,
});
const tabRow = (o) => ({ space: '5', spaceId: 'K1', plate: '足立 331 ら 1507', start: '2026/07/01', end: '2027/06/30', cancel: '', ...o });
const emptyDb = (mode = 'manual') => memoryDb({ monthly_settings: [{ id: 1, pd_mail_mode: mode }], monthly_cars: [], parkdirect_faults: [], parkdirect_fault_mails: [], parkdirect_runs: [], monthly_requests: [], audit_log: [] });
const run = (db, tab, csv) => runDaily(db, { kind: 'daily', csvText: csv, fileName: 'x.csv', active: { shownTotal: tab.length, rows: tab } });
const openFaults = (db) => db.tables.parkdirect_faults.filter((f) => !f.resolved_at).map((f) => `${f.space_no}/${f.field}/${f.problem}`).sort();

test('run: a missing name, space, plate or date is asked, the check goes on, and the export value is kept', async () => {
  const db = emptyDb();
  const tab = [tabRow({ plate: '', start: '' }), tabRow({ space: '', spaceId: 'K2', plate: '足立 331 ら 1508' }), tabRow({ space: '', spaceId: '', plate: '' })];
  const r = await run(db, tab, csvOf([contract({ userName: '', userKana: '' }), contract({ app: '2', space: '6', spaceId: 'K2', number: '1508' })]));
  assert.equal(r.error, undefined);
  assert.deepEqual(openFaults(db), ['5/kana/missing', '5/name/missing', '5/plate/missing', '5/start/missing', '6/space/missing', 'null/space/missing']);
  const c = db.tables.monthly_cars.find((x) => x.external_ref === 'PD 1');
  assert.deepEqual([c.customer_name, c.plate_number, c.start_date], ['', '1507', '2026-07-01']);
  assert.match(db.tables.parkdirect_fault_mails[0].body, /利用者名（法人は担当者名）未入力/);
});

test('run: a contract not in the export loses a date the tab no longer has', async () => {
  const db = emptyDb();
  db.tables.monthly_cars.push(car({ id: 1, external_ref: 'PD 9', space_no: '9' }));
  await run(db, [tabRow(), tabRow({ space: '9', spaceId: 'K9', plate: '足立 331 ら 1509', end: '' })], csvOf([contract()]));
  assert.equal(db.tables.monthly_cars[0].end_date, null);
  assert.deepEqual(openFaults(db), ['9/end/missing']);
});

test('run: headings without rows, a column gone or dates written another way stop it; nothing is marked solved', async () => {
  const db = emptyDb();
  await run(db, [tabRow()], csvOf([contract({ userPhoneMobile: '' })]));
  assert.deepEqual(openFaults(db), ['5/phone/missing']);
  const before = JSON.stringify(db.tables);
  const good = csvOf([contract()]);
  const cases = [
    [[tabRow()], csvOf([]), 'empty', /no contract rows/],
    [[tabRow()], good.replace('"契約番号"', '"番号"'), 'header', /契約番号/],
    [[tabRow()], good.replace('"区画管理番号"', '"番号"'), 'header', /区画管理番号/],
    [[tabRow()], csvOf([contract({ end: '令和9年6月30日' })]), 'format', /終了日/],
    [[tabRow({ start: '令和8年7月1日' })], good, 'format', /開始/],
  ];
  for (const [tab, csv, error, message] of cases) {
    const r = await run(db, tab, csv);
    assert.equal(r.error, error);
    assert.match(r.message, message);
  }
  assert.equal(JSON.stringify(db.tables), before);
});

test('CSV uploaded by hand: updates the waiting email from its own contracts; other open items stay', async () => {
  const db = emptyDb();
  await run(db, [tabRow({ plate: '' }), tabRow({ space: '6', spaceId: 'K2', plate: '足立 331 ら 1508' })], csvOf([contract({ userPhoneMobile: '' }), contract({ app: '2', space: '6', spaceId: 'K2', number: '1508', userAddress: '' })]));
  assert.deepEqual(openFaults(db), ['5/phone/missing', '5/plate/missing', '6/address/missing']);
  const r = await applyCustomerList(db, { text: csvOf([contract({ contractNo: '' })]), fileName: 'y.csv', actor: 'admin', now: at(26, '10:00') });
  assert.equal(r.error, undefined);
  assert.deepEqual(openFaults(db), ['5/contractCode/missing', '5/plate/missing', '6/address/missing']);
  assert.equal(db.tables.parkdirect_fault_mails.length, 1);
  assert.match(db.tables.parkdirect_fault_mails[0].body, /データ取得日時：2026年12月26日 10:00/);
});

test('katakana is generated for a company contact, not for a private user Park Direct has to complete', async () => {
  const base = { source: 'parkdirect', status: 'active', customer_kana: null };
  const db = memoryDb({
    monthly_cars: [
      { ...base, id: 1, external_ref: 'PD 1', customer_name: '佐藤 花子' },
      { ...base, id: 2, external_ref: 'PD 2', customer_name: '鈴木 一郎' },
      { ...base, id: 3, external_ref: 'PD 3', customer_name: '高橋 一郎' },
    ],
  });
  await fillMissingKana(db, new Set(['PD 1']));
  const [contact, asked, open] = db.tables.monthly_cars;
  assert.match(contact.customer_kana, /^[ァ-ヶー\s]+$/);
  assert.equal(asked.customer_kana, null);
  assert.equal(open.customer_kana, null);
});
