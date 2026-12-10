// Park Direct notification emails (from no-reply@park-direct.jp) that change the monthly contracts
// (owner, 2026-12-02: sync the list only when Park Direct sends a new contract or a cancellation).
// Subjects as received in suzue.soka@gmail.com, 2026-07 to 2026-11:
//   【要確認】新着のご契約がありました。初期費用支払い完了＆契約締結     (also written （初回費用支払い完了＆契約締結）)
//   【要確認】新規の解約申請がありました。                               (解約予定日 in the body)
//   【要確認】解約手続きが完了しました。                                 (解約完了日 in the body)
//   【要確認】ご契約キャンセルのお知らせ                                 (a contract cancelled before it started)
//   【要確認】新着の既契約の切替がありました。                           (a 鈴江 customer switched to Park Direct;
//                                                                       first seen 2026-12-09, owner 2026-12-10)
// Not counted: 新着のお申込 (application), 申込みキャンセル and 申込URL期限切れによるキャンセル (an application
// that never became a contract), 保証審査通過, 空車お問い合わせ, 送金レポート, password mails.
// The emails hold no plate number; the body has the space (自社区画管理番号) and a link to the
// management site (detail_contract / detail_cancellation / detail_application).

export const SENDER = 'no-reply@park-direct.jp';

const KINDS = [
  ['contract', /新着のご契約がありました/],
  ['cancel_request', /新規の解約申請がありました/],
  ['cancelled', /解約手続きが完了しました/],
  ['contract_cancelled', /ご契約キャンセルのお知らせ/],
  ['switch', /新着の既契約の切替がありました/],
];

const toHalf = (s) => String(s ?? '').replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0));

/** Returns { kind, space, url, date } or null when the email does not change the contracts. */
export function classifyNotice(subject, body) {
  const kind = KINDS.find(([, re]) => re.test(subject || ''))?.[0];
  if (!kind) return null;
  const text = toHalf(body);
  const space = /自社区画管理番号[：:]\s*([^\s]+)/.exec(text)?.[1] || null;
  const url = /(https:\/\/mgt\.park-direct\.jp\/manage\/detail_[a-z]+\?[a-z_]+=\d+)/.exec(text)?.[1] || null;
  // 解約予定日：2026年9月30日 / ■解約完了日■ 09月30日 (no year): kept as written.
  const date = /解約予定日[：:]\s*([^\n]+)/.exec(text)?.[1]?.trim() || /■解約完了日■\s*\n?\s*([^\n]+)/.exec(text)?.[1]?.trim() || null;
  return { kind, space, url, date };
}
