// Park Direct notification emails (owner, 2026-12-02). Bodies follow the emails received 2026-07 to 2026-11.
import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyNotice } from '../lib/parkdirect-mail.js';

const head = '株式会社鈴江 谷塚駅東口共同駐車場様\n\n──────────────\n■駐車場情報■\n拠点名：谷塚駅東口共同駐車場\n自社拠点管理番号：NL-0001\n';

test('new contract', () => {
  const n = classifyNotice('【要確認】新着のご契約がありました。（初回費用支払い完了＆契約締結）',
    head + '自社区画管理番号：68\n──────────────\n★管理システムサイトURL★\nhttps://mgt.park-direct.jp/manage/detail_contract?contract_id=1793978\n');
  assert.deepEqual(n, { kind: 'contract', space: '68', url: 'https://mgt.park-direct.jp/manage/detail_contract?contract_id=1793978', date: null });
  assert.equal(classifyNotice('【要確認】新着のご契約がありました。初期費用支払い完了＆契約締結', head).kind, 'contract');
});

test('cancellation request and completion', () => {
  const r = classifyNotice('【要確認】新規の解約申請がありました。',
    head + '自社区画管理番号：68\n解約予定日：2026年9月30日\n──────────────\nhttps://mgt.park-direct.jp/manage/detail_contract?contract_id=1456513\n');
  assert.equal(r.kind, 'cancel_request');
  assert.equal(r.date, '2026年9月30日');
  const c = classifyNotice('【要確認】解約手続きが完了しました。',
    head + '自社区画管理番号：68\n\n■解約完了日■\n09月30日\n\nhttps://mgt.park-direct.jp/manage/detail_cancellation?cancellation_id=1456513\n');
  assert.equal(c.kind, 'cancelled');
  assert.equal(c.date, '09月30日');
  assert.equal(c.url, 'https://mgt.park-direct.jp/manage/detail_cancellation?cancellation_id=1456513');
  assert.equal(classifyNotice('【要確認】ご契約キャンセルのお知らせ', head + '自社区画管理番号：７４\n').space, '74');
});

test('emails that do not change a contract', () => {
  for (const s of [
    '【要確認】新着のお申込がありました。',
    '【要確認】申込みキャンセルのお知らせ',
    '【要確認】申込URL期限切れによるキャンセルのお知らせ',
    '【要確認】保証審査通過のお知らせ',
    '【要確認】新着の空車お問い合わせがありました。',
    '【Park Direct】2026年11月送金レポート',
    '【重要】パスワード再設定URLのご送付',
  ]) assert.equal(classifyNotice(s, head), null, s);
});
