// The email to Park Direct about missing or wrong contract data: the daily contract data report
// (月極契約データ不備通知), owner 2026-12-23 (his template and decisions of 19:54-20:16 JST).
// - Structured: a summary box (car park, data, time of the download, contracts and items, new and unresolved,
//   notification number), then one table for the fields the Control Monitor (Amano) requires to recognise the car
//   as a monthly contract (plate, name, contract dates), with that reason, and one table for the other fields.
//   Each row: space, contract number when known, what is missing, first found, 新規 (never asked) or 未解消
//   (asked and still missing). HTML with a plain-text version; the subject changes with the counts.
// - No customer names: space number, contract number and field only. Sent from noreply@ with replies to info@
//   (lib/mail.js) and a copy to admin@ (the sending mailbox).
// - Manual (until February): one email waits for the admin's button and always holds everything still missing at
//   the latest download, new and unresolved. Automatic: sent right after a download that finds new items, or when
//   items already asked are still missing 2 days after they were last asked; it holds everything still missing.
// - No email when nothing is missing, and none when everything is corrected.
import { sendMail, ownAddress } from './mail.js';
import { RECOGNISE_FIELDS } from './parkdirect-faults.js';
import { readField } from './monthly-requests.js';

export const PD_MAIL = 'info_pd_cl@nealle.com';
export const ASK_AGAIN_DAYS = 2;
const CAR_PARK = '谷塚駅東口共同駐車場（NL-0001）';

const FIELD = {
  name: '利用者名（法人は担当者名）',
  contractCode: '契約番号',
  plate: '車両ナンバー',
  space: '区画番号',
  start: '契約開始日',
  end: '契約終了日',
  postal: '利用者の郵便番号',
  address: '利用者の住所',
  phone: '利用者の電話番号',
};
const PLATE_PARTS = { plate_office: '管轄地名', plate_class: '分類番号', plate_kana: 'ひらがな', plate_number: '一連指定番号' };

/** The plate parts that are empty (or, with bad, written wrongly) on the car, by name. */
function plateParts(car, bad = false) {
  if (!car) return '';
  const names = Object.entries(PLATE_PARTS)
    .filter(([k]) => (bad ? car[k] && readField(k, car[k]).error : !car[k]))
    .map(([, n]) => n);
  return names.length ? `（${names.join('・')}）` : '';
}

/** What is missing or wrong, for a fault { field, problem } and its car (plate parts). */
export function faultText(f, car = null) {
  if (f.problem === 'duplicate' && f.field === 'space') return '同じ区画番号の契約がほかにもあります';
  if (f.problem === 'duplicate') return `${FIELD[f.field]}がほかの契約と重複`;
  if (f.problem === 'dates') return '契約終了日が契約開始日より前';
  if (f.problem === 'partial') return `${FIELD[f.field]}の一部未入力${f.field === 'plate' ? plateParts(car) : ''}`;
  if (f.problem === 'wrong') return `${FIELD[f.field]}の形式不備${f.field === 'plate' ? plateParts(car, true) : ''}`;
  return `${FIELD[f.field]}未入力`;
}

const bySpace = (a, b) =>
  (Number(a.space_no) || 1e9) - (Number(b.space_no) || 1e9) || String(a.field).localeCompare(String(b.field));
const jstDay = (d) => new Date(new Date(d).getTime() + 9 * 3600 * 1000).toISOString().slice(0, 10);
const lastAsked = (f) => f.reminded_at || f.asked_at || null;

/** Due to be asked: never asked, or last asked 2 or more days ago (Japan dates). */
export function isDue(f, now = new Date()) {
  const last = lastAsked(f);
  if (!last) return true;
  const days = (Date.parse(jstDay(now)) - Date.parse(jstDay(last))) / 86400000;
  return days >= ASK_AGAIN_DAYS;
}

const md = (d) => {
  const [, m, day] = jstDay(d).split('-').map(Number);
  return `${m}/${day}`;
};
const dateTime = (d) => {
  const t = new Date(new Date(d).getTime() + 9 * 3600 * 1000).toISOString();
  return `${Number(t.slice(0, 4))}年${Number(t.slice(5, 7))}月${Number(t.slice(8, 10))}日 ${t.slice(11, 16)}`;
};
const keep = (h) => h.replace(/(\d+件|NL-0001|\d{4}年\d{1,2}月\d{1,2}日 \d{2}:\d{2})/g, '<span style="white-space:nowrap">$1</span>');
const esc = (v) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const RULE = '━━━━━━━━━━━━━━━━━━━━';
const INTRO = [
  '月極契約データの定期チェックで、未入力または入力不備のある項目が見つかりました。',
  'お手数ですが、以下の内容をご確認のうえ、契約データの更新をお願いいたします。',
];
const REASON = '当駐車場は、ナンバープレート認識による入出場管理システムを導入しています。次の項目は、このシステムが車両を月極契約として認識するために必要です。';
const CLOSING = 'ご確認・ご対応のほど、よろしくお願いいたします。';
const footer = (mode) =>
  mode === 'auto'
    ? '※本メールは、月極契約データの定期チェックの結果から自動作成し、自動送信しています。'
    : '※本メールは、月極契約データの定期チェックの結果から自動作成しています。';

/**
 * { subject, text, html, body (= text), counts } for the open faults, or null when there are none.
 * faults: [{ external_ref, space_no, field, problem, first_seen, asked_at }]. cars: Map external_ref -> car
 * (contract_code, plate parts). downloadedAt: time of the latest download. mode: 'manual' | 'auto'. mailNo: the
 * notification number (the email's record number).
 */
export function buildMail(faults, { cars = new Map(), downloadedAt = new Date(), mode = 'manual', mailNo = null } = {}) {
  if (!faults.length) return null;
  const rows = [...faults].sort(bySpace).map((f) => {
    const car = cars.get(f.external_ref) || null;
    return {
      space: f.space_no || '—',
      code: car?.contract_code || '—',
      what: faultText(f, car),
      first: md(f.first_seen || downloadedAt),
      isNew: !f.asked_at,
      recognise: RECOGNISE_FIELDS.includes(f.field),
    };
  });
  const recognise = rows.filter((r) => r.recognise);
  const other = rows.filter((r) => !r.recognise);
  const fresh = rows.filter((r) => r.isNew).length;
  const open = rows.length - fresh;
  const contracts = new Set(faults.map((f) => f.external_ref || `space:${f.space_no}`)).size;
  const counts = { contracts, items: rows.length, fresh, open };

  const subject = fresh
    ? `【自動通知・要対応】${CAR_PARK}｜契約データ不備：新規${fresh}件${open ? `・未解消${open}件` : ''}`
    : `【自動リマインド】${CAR_PARK}｜契約データ不備：未解消${open}件`;

  const summary = [
    ['対象駐車場', CAR_PARK],
    ['対象データ', '管理画面の利用顧客タブ、顧客リスト出力（CSV）'],
    ['データ取得日時', dateTime(downloadedAt)],
    ['対象契約数', `${contracts}件`],
    ['不備項目数', `${rows.length}件（新規 ${fresh}件・未解消 ${open}件）`],
    ...(mailNo ? [['通知番号', String(mailNo)]] : []),
  ];
  const sections = [
    recognise.length && { title: `月極契約の認識に必要な項目（${recognise.length}件）`, note: REASON, rows: recognise },
    other.length && { title: `その他の項目（${other.length}件）`, note: null, rows: other },
  ].filter(Boolean);
  const status = (r) => (r.isNew ? '新規' : '未解消');

  const text = [
    'Park Direct ご担当者様',
    '',
    'いつもお世話になっております。',
    '株式会社鈴江です。',
    '',
    ...INTRO,
    '',
    RULE,
    '■ 検出概要',
    ...summary.map(([k, v]) => `・${k}：${v}`),
    RULE,
    ...sections.flatMap((s) => [
      `■ ${s.title}`,
      ...(s.note ? [s.note, ''] : []),
      '区画番号｜契約番号｜不備内容｜初回検出日｜状況',
      ...s.rows.map((r) => `${r.space}｜${r.code}｜${r.what}｜${r.first}｜${status(r)}`),
      '',
    ]),
    RULE,
    '',
    CLOSING,
    '',
    footer(mode),
    '',
    '株式会社鈴江',
    '谷塚駅東口共同駐車場',
  ].join('\n');

  // Restrained HTML for mail programs: inline styles, white page, navy header, max 680 px (owner's design).
  const NAVY = '#003870';
  const font = "font-family:'Hiragino Sans','Hiragino Kaku Gothic ProN','Noto Sans JP',Meiryo,sans-serif;";
  const p = (t, extra = '') => `<p style="margin:0 0 12px;${extra}">${esc(t)}</p>`;
  const th = (t, w = '') => `<th${w ? ` width="${w}"` : ''} style="text-align:left;padding:6px 6px;background:#eef1f5;border-bottom:1px solid #d5dce6;font-weight:600;font-size:12px;line-height:1.4">${esc(t)}</th>`;
  const td = (t, extra = '') => `<td style="padding:6px 6px;border-bottom:1px solid #e3e8ef;vertical-align:top;${extra}">${esc(t)}</td>`;
  const table = (s) =>
    `<h2 style="margin:22px 0 8px;font-size:15px;color:${NAVY}">■ ${keep(esc(s.title))}</h2>` +
    (s.note ? p(s.note, 'font-size:13px;color:#4a5568') : '') +
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;font-size:13px">` +
    `<tr>${[['区画番号', '13%'], ['契約番号', '18%'], ['不備内容', ''], ['初回検出日', '14%'], ['状況', '10%']].map(([t, w]) => th(t, w)).join('')}</tr>` +
    s.rows
      .map(
        (r) =>
          `<tr>${td(r.space, 'white-space:nowrap')}${td(r.code, 'white-space:nowrap')}${td(r.what, 'color:#a3231b;min-width:8em')}${td(r.first, 'white-space:nowrap')}${td(status(r), `white-space:nowrap;font-weight:600;color:${r.isNew ? '#8a5a00' : '#a3231b'}`)}</tr>`,
      )
      .join('') +
    `</table>`;
  const html =
    `<!DOCTYPE html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(subject)}</title></head>` +
    `<body style="margin:0;padding:0;background:#ffffff;${font}color:#1f2a37">` +
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:16px 8px">` +
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:680px;font-size:14px;line-height:1.7">` +
    `<tr><td style="background:${NAVY};color:#ffffff;padding:14px 18px;border-radius:6px 6px 0 0">` +
    `<div style="font-size:16px;font-weight:700">月極契約データ不備通知</div><div style="font-size:12px;color:#dce3ee">${keep(esc(CAR_PARK))}</div></td></tr>` +
    `<tr><td style="padding:18px 18px 8px">` +
    p('Park Direct ご担当者様') +
    p('いつもお世話になっております。') +
    p('株式会社鈴江です。', 'margin-top:-12px') +
    INTRO.map((t) => p(t)).join('') +
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f5f8;border:1px solid #d5dce6;border-radius:6px;font-size:13px;margin:6px 0 4px">` +
    `<tr><td colspan="2" style="padding:10px 12px 4px;font-weight:700;color:${NAVY}">■ 検出概要</td></tr>` +
    summary.map(([k, v]) => `<tr><td style="padding:3px 12px;color:#4a5568;white-space:nowrap;vertical-align:top">${esc(k)}</td><td style="padding:3px 12px">${keep(esc(v))}</td></tr>`).join('') +
    `<tr><td colspan="2" style="padding:0 0 8px"></td></tr></table>` +
    sections.map(table).join('') +
    `<div style="height:18px"></div>` +
    p(CLOSING) +
    `<p style="margin:16px 0 12px;font-size:12px;color:#6b7280">${esc(footer(mode))}</p>` +
    `<p style="margin:0 0 6px;font-size:12px;color:#6b7280">株式会社鈴江<br>谷塚駅東口共同駐車場</p>` +
    `</td></tr></table></td></tr></table></body></html>`;

  return { subject, text, html, body: text, counts };
}

/** The cars of the faults (contract number and plate parts for the table), by external_ref. */
async function carsOf(db, faults) {
  const refs = [...new Set(faults.map((f) => f.external_ref).filter(Boolean))];
  if (!refs.length) return new Map();
  const { data } = await db
    .from('monthly_cars')
    .select('external_ref, contract_code, plate_office, plate_class, plate_kana, plate_number')
    .eq('source', 'parkdirect')
    .in('external_ref', refs);
  return new Map((data || []).map((c) => [c.external_ref, c]));
}

/**
 * After a run. Manual: the waiting email (one at most) is built again with every open item, new and unresolved;
 * items added for the first time get drafted_at (red date on the admin page). Automatic: when an open item was
 * never asked, or an asked one is due again (2 days), an email with every open item is sent at once; a second run
 * the same day finds nothing new and sends nothing. No open item: the waiting email is dropped and none is made.
 * Returns { mail: id | null, added, sent, error? }.
 */
export async function prepareMail(db, { runId = null, now = new Date() } = {}) {
  const { data: open, error } = await db.from('parkdirect_faults').select('*').is('resolved_at', null);
  if (error) return { error: error.message };
  const items = open || [];
  const { data: drafts } = await db.from('parkdirect_fault_mails').select('*').eq('state', 'draft').order('created_at', { ascending: false });
  let draft = drafts?.[0] || null;
  const at = now.toISOString();
  const { data: s } = await db.from('monthly_settings').select('pd_mail_mode').eq('id', 1).maybeSingle();
  const mode = s?.pd_mail_mode === 'auto' ? 'auto' : 'manual';

  if (!items.length) {
    if (draft) await db.from('parkdirect_fault_mails').update({ state: 'discarded', decided_at: at, error: 'allCorrected' }).eq('id', draft.id);
    return { mail: null, added: 0, sent: false };
  }
  if (mode === 'auto' && !items.some((f) => isDue(f, now))) return { mail: draft?.id || null, added: 0, sent: false };

  const cars = await carsOf(db, items);
  const make = (no) => buildMail(items, { cars, downloadedAt: now, mode, mailNo: no });
  const fields = (m) => ({ subject: m.subject, body: m.text, fault_ids: items.map((f) => f.id), reminder_ids: [] });
  if (draft) {
    const { error: e } = await db.from('parkdirect_fault_mails').update(fields(make(draft.id))).eq('id', draft.id);
    if (e) return { error: e.message };
  } else {
    const { data: d, error: e } = await db
      .from('parkdirect_fault_mails')
      .insert({ ...fields(make(null)), run_id: runId, to_address: PD_MAIL, cc_address: ownAddress() || null })
      .select('*')
      .single();
    if (e) return { error: e.message };
    draft = d;
    await db.from('parkdirect_fault_mails').update({ subject: make(d.id).subject, body: make(d.id).text }).eq('id', d.id);
  }
  const add = items.filter((f) => !f.drafted_at && !f.asked_at);
  if (add.length) await db.from('parkdirect_faults').update({ drafted_at: at, draft_mail_id: draft.id }).in('id', add.map((f) => f.id));

  if (mode !== 'auto') return { mail: draft.id, added: add.length, sent: false };
  const r = await sendFaultMail(db, draft.id, null);
  return { mail: draft.id, added: add.length, sent: !r.error, error: r.error };
}

/**
 * Send the waiting email (admin's button, or automatic with actor null). The items are read again first: one
 * corrected since is left out and the email is built again. Each item records the day it was asked.
 */
export async function sendFaultMail(db, id, actor) {
  const { data: m, error } = await db.from('parkdirect_fault_mails').select('*').eq('id', id).maybeSingle();
  if (error || !m) return { error: error?.message || 'notFound' };
  if (m.state !== 'draft') return { error: 'notDraft' };
  const ids = m.fault_ids || [];
  const { data: still } = ids.length ? await db.from('parkdirect_faults').select('*').in('id', ids).is('resolved_at', null) : { data: [] };
  const items = still || [];
  const now = new Date().toISOString();
  const { data: last } = await db.from('parkdirect_runs').select('created_at').eq('ok', true).order('created_at', { ascending: false }).limit(1).maybeSingle();
  const { data: s } = await db.from('monthly_settings').select('pd_mail_mode').eq('id', 1).maybeSingle();
  const mode = actor === null && s?.pd_mail_mode === 'auto' ? 'auto' : 'manual';
  const mail = buildMail(items, { cars: await carsOf(db, items), downloadedAt: last?.created_at || now, mode, mailNo: id });
  if (!mail) {
    await db.from('parkdirect_fault_mails').update({ state: 'discarded', decided_by: actor, decided_at: now, error: 'allCorrected' }).eq('id', id);
    return { error: 'allCorrected' };
  }
  try {
    await sendMail({ to: m.to_address, cc: m.cc_address || undefined, subject: mail.subject, text: mail.text, html: mail.html });
  } catch (e) {
    await db.from('parkdirect_fault_mails').update({ error: String(e.message || e).slice(0, 500) }).eq('id', id);
    return { error: 'send', message: e.message };
  }
  await db
    .from('parkdirect_fault_mails')
    .update({ state: 'sent', subject: mail.subject, body: mail.text, sent_at: now, decided_by: actor, decided_at: now, error: null, fault_ids: items.map((f) => f.id) })
    .eq('id', id);
  const first = items.filter((f) => !f.asked_at).map((f) => f.id);
  const again = items.filter((f) => f.asked_at).map((f) => f.id);
  const done = { drafted_at: null, draft_mail_id: null };
  if (first.length) await db.from('parkdirect_faults').update({ ...done, asked_at: now, asked_mail_id: id }).in('id', first);
  if (again.length) await db.from('parkdirect_faults').update({ ...done, reminded_at: now, reminder_mail_id: id }).in('id', again);
  return { ok: true };
}

/** Failure of the daily check: a short notice to admin@ (owner, 2026-12-23). */
export async function sendFailureNotice({ stage, error, when = new Date(), lead = null }) {
  const to = ownAddress();
  if (!to) return;
  const at = when.toLocaleString('sv-SE', { timeZone: 'Asia/Tokyo' }).slice(0, 16);
  await sendMail({
    to,
    subject: '【谷塚駅東口共同駐車場】Park Directの毎日の確認ができませんでした',
    text: [
      lead || `${at}（日本時間）のPark Directの確認が、途中で止まりました。月極契約の一覧は変えていません。`,
      '',
      `止まった段階：${stage || '不明'}`,
      `内容：${String(error || '').slice(0, 500)}`,
      '',
      '確認と再実行：https://www.yatsuka-parking.jp/admin/monthly?tab=incomplete',
    ].join('\n'),
  });
}

/** 09:00 JST cron: no Park Direct run recorded since 05:00 JST today -> one notice to admin@. */
export async function checkParkDirectRan(db, now = new Date()) {
  const day = new Date(now.getTime() + 9 * 3600 * 1000).toISOString().slice(0, 10);
  const since = new Date(`${day}T05:00:00+09:00`).toISOString();
  const { data, error } = await db.from('parkdirect_runs').select('id').gte('created_at', since).limit(1);
  if (error) return { skipped: error.message }; // table not there yet
  if (data?.length) return { ran: true };
  await sendFailureNotice({
    stage: '事務所のPC',
    error: 'タスク「Yatsuka Park Direct sync」が動いているか、PCの電源が入っているかを確認してください。',
    lead: `${day}の朝6時のPark Directの確認が、9時になっても記録されていません。月極契約の一覧は前回のままです。`,
    when: now,
  });
  return { ran: false, notified: true };
}
