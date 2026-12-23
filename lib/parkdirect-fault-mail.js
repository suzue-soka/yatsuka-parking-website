// The email to Park Direct about missing or wrong contract data (月極契約データ不備通知): the owner's template and
// plan of 2026-12-23 ("now build it", 23:40 JST).
// - Subject by counts, a summary box, then one table per Park Direct list, so they see where the data is missing:
//   利用顧客 (space, plate, dates: what 契約者登録 needs) and 顧客リスト出力 (name, フリガナ, 契約番号, postcode,
//   address, phone). Columns: space, contract number, problem, first found. HTML with a plain-text version.
// - No customer names or plates: space number, contract number and field only. The car park's name is only in the
//   subject and the summary. Sent from noreply@, replies to info@ (lib/mail.js), copy to admin@.
// - Manual: one email waits for the admin's button. Each download adds the new items, takes out the corrected
//   ones and updates the download date.
// - Automatic: the 06:00 check sends it with everything missing, every day until it is corrected. One email a day:
//   nothing goes on a day an email went out, also one sent by hand. If it cannot be sent, admin@ is told.
// - Every download makes or updates the waiting email, also a CSV uploaded by hand (owner, 2026-12-24).
// - Nothing missing: no email.
import { sendMail, ownAddress } from './mail.js';
import { ACTIVE_LIST_FIELDS } from './parkdirect-faults.js';
import { readField } from './monthly-requests.js';

export const PD_MAIL = 'info_pd_cl@nealle.com';
const CAR_PARK = '谷塚駅東口共同駐車場（NL-0001）';
const EMPTY = '未入力';

const FIELD = {
  name: '利用者名（法人は担当者名）',
  kana: '利用者名のフリガナ',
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
  if (f.problem === 'partial') return `${FIELD[f.field]}の一部${EMPTY}${plateParts(car)}`;
  if (f.problem === 'wrong') return `${FIELD[f.field]}の形式不備${f.field === 'plate' ? plateParts(car, true) : ''}`;
  return `${FIELD[f.field]}${EMPTY}`;
}

const bySpace = (a, b) =>
  (Number(a.space_no) || 1e9) - (Number(b.space_no) || 1e9) || String(a.field).localeCompare(String(b.field));
const jst = (d) => new Date(new Date(d).getTime() + 9 * 3600 * 1000).toISOString();
const jstDay = (d) => jst(d).slice(0, 10);
const md = (d) => {
  const [, m, day] = jstDay(d).split('-').map(Number);
  return `${m}/${day}`;
};
const dateTime = (d) => {
  const t = jst(d);
  return `${Number(t.slice(0, 4))}年${Number(t.slice(5, 7))}月${Number(t.slice(8, 10))}日 ${t.slice(11, 16)}`;
};
const esc = (v) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// Counts, IDs and times stay on one line.
const keep = (h) => h.replace(/((?:（|（新規 |未解消 )?\d+件）?|（NL-0001）|\d{4}年\d{1,2}月\d{1,2}日 \d{2}:\d{2})/g, '<span style="white-space:nowrap">$1</span>');

// The owner's wording.
const RULE = '━━━━━━━━━━━━━━━━━━━━';
const INTRO = [
  '月極契約データの定期チェックにおいて、未入力または入力不備のある項目が検出されました。',
  'お手数ですが、以下の内容をご確認のうえ、契約データの更新をお願いいたします。',
];
const REASON = '当駐車場ではナンバープレート認識による入出庫管理システムを導入しているため、次の項目は契約者登録に必須です。';
const CLOSING = 'ご確認・ご対応のほど、よろしくお願いいたします。';
const FOOTER = {
  manual: '※本メールは月極契約データの定期チェックに基づき、自動作成されています。',
  auto: '※本メールは月極契約データの定期チェックに基づき、自動作成・自動送信されています。',
};
const COLUMNS = ['区画番号', '契約番号', '不備内容', '初回検出日'];

/**
 * { subject, text, html, counts } for the open faults, or null when there are none.
 * faults: [{ external_ref, space_no, field, problem, first_seen, asked_at }]. cars: Map external_ref -> car
 * (contract_code, plate parts). downloadedAt: time of the latest download. mode: 'manual' | 'auto'.
 */
export function buildMail(faults, { cars = new Map(), downloadedAt = new Date(), mode = 'manual' } = {}) {
  if (!faults.length) return null;
  const rows = [...faults].sort(bySpace).map((f) => {
    const car = cars.get(f.external_ref) || null;
    return {
      onList: ACTIVE_LIST_FIELDS.includes(f.field),
      cells: [f.space_no || EMPTY, car?.contract_code || EMPTY, faultText(f, car), md(f.first_seen || downloadedAt)],
    };
  });
  const fresh = faults.filter((f) => !f.asked_at).length;
  const open = faults.length - fresh;
  const contracts = new Set(faults.map((f) => f.external_ref)).size;

  const subject = fresh
    ? `【自動通知・要対応】${CAR_PARK}｜契約データ不備：新規${fresh}件${open ? `・未解消${open}件` : ''}`
    : `【自動リマインド】${CAR_PARK}｜契約データ不備：未解消${open}件`;
  const summary = [
    ['対象駐車場', CAR_PARK],
    ['データ取得日時', dateTime(downloadedAt)],
    ['対象契約数', `${contracts}件`],
    ['不備項目数', `${faults.length}件（新規 ${fresh}件・未解消 ${open}件）`],
  ];
  const sections = [
    { list: '利用顧客', note: REASON, rows: rows.filter((r) => r.onList) },
    { list: '顧客リスト出力', note: null, rows: rows.filter((r) => !r.onList) },
  ]
    .filter((s) => s.rows.length)
    .map((s) => ({ ...s, title: `■ 対象リスト：${s.list}（${s.rows.length}件）` }));

  const text = [
    'Park Direct ご担当者様',
    '',
    'いつもお世話になっております。',
    '株式会社鈴江です。',
    '',
    INTRO[0],
    '',
    INTRO[1],
    '',
    RULE,
    '■ 検出概要',
    ...summary.map(([k, v]) => `・${k}：${v}`),
    RULE,
    ...sections.flatMap((s) => [s.title, ...(s.note ? [s.note] : []), '', COLUMNS.join('｜'), ...s.rows.map((r) => r.cells.join('｜')), RULE]),
    '',
    CLOSING,
    '',
    FOOTER[mode],
    '',
    '株式会社鈴江',
  ].join('\n');

  // Restrained HTML for mail programs: inline styles, white page, navy header, max 680 px (owner's design).
  const NAVY = '#003870';
  const RED = '#a3231b';
  const font = "font-family:'Hiragino Sans','Hiragino Kaku Gothic ProN','Noto Sans JP',Meiryo,sans-serif;";
  const p = (t, extra = '') => `<p style="margin:0 0 12px;${extra}">${esc(t)}</p>`;
  const WIDTH = ['16%', '22%', '', '18%'];
  const th = (t, i) =>
    `<th${WIDTH[i] ? ` width="${WIDTH[i]}"` : ''} style="text-align:left;padding:6px;background:#eef1f5;border-bottom:1px solid #d5dce6;font-weight:600;font-size:12px;line-height:1.4;word-break:keep-all">${esc(t).replace(/^(区画|初回)/, '$1<wbr>')}</th>`;
  const td = (t, i) =>
    `<td style="padding:6px;border-bottom:1px solid #e3e8ef;vertical-align:top;${i === 2 ? '' : 'white-space:nowrap;'}${i === 2 || t === EMPTY ? `color:${RED}` : ''}">${esc(t)}</td>`;
  const table = (s) =>
    `<h2 style="margin:22px 0 8px;font-size:15px;color:${NAVY}">${keep(esc(s.title))}</h2>` +
    (s.note ? p(s.note, 'font-size:13px;color:#4a5568') : '') +
    `<table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;font-size:13px">` +
    `<tr>${COLUMNS.map(th).join('')}</tr>` +
    s.rows.map((r) => `<tr>${r.cells.map(td).join('')}</tr>`).join('') +
    `</table>`;
  const html =
    `<!DOCTYPE html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(subject)}</title></head>` +
    `<body style="margin:0;padding:0;background:#ffffff;${font}color:#1f2a37">` +
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:16px 8px">` +
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:680px;font-size:14px;line-height:1.7;text-align:left">` +
    `<tr><td style="background:${NAVY};color:#ffffff;padding:14px 18px;font-size:16px;font-weight:700">月極契約データ不備通知</td></tr>` +
    `<tr><td style="padding:18px 18px 8px">` +
    p('Park Direct ご担当者様') +
    `<p style="margin:0 0 12px">いつもお世話になっております。<br>株式会社鈴江です。</p>` +
    INTRO.map((t) => p(t)).join('') +
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f5f8;border:1px solid #d5dce6;font-size:13px;margin:6px 0 4px">` +
    `<tr><td colspan="2" style="padding:10px 12px 4px;font-weight:700;color:${NAVY}">■ 検出概要</td></tr>` +
    summary.map(([k, v]) => `<tr><td width="30%" style="padding:3px 12px;color:#4a5568;white-space:nowrap;vertical-align:top">${esc(k)}</td><td style="padding:3px 12px">${keep(esc(v))}</td></tr>`).join('') +
    `<tr><td colspan="2" style="padding:0 0 8px"></td></tr></table>` +
    sections.map(table).join('') +
    `<div style="height:18px"></div>` +
    p(CLOSING) +
    p(FOOTER[mode], 'margin-top:16px;font-size:12px;color:#5b6572') +
    p('株式会社鈴江', 'font-size:12px;color:#5b6572') +
    `</td></tr></table></td></tr></table></body></html>`;

  return { subject, text, html, counts: { contracts, items: faults.length, fresh, open } };
}

/** The cars of the faults (contract number and plate parts for the tables), by external_ref. */
async function carsOf(db, faults) {
  const refs = [...new Set(faults.map((f) => f.external_ref))];
  const { data, error } = await db
    .from('monthly_cars')
    .select('external_ref, contract_code, plate_office, plate_class, plate_kana, plate_number')
    .eq('source', 'parkdirect')
    .in('external_ref', refs);
  // Without the cars every contract number would read 未入力: stop instead.
  if (error) throw new Error(error.message);
  return new Map((data || []).map((c) => [c.external_ref, c]));
}

const mailMode = async (db) => {
  const { data } = await db.from('monthly_settings').select('pd_mail_mode').eq('id', 1).maybeSingle();
  return data?.pd_mail_mode === 'auto' ? 'auto' : 'manual';
};

/**
 * After a download: build the email again from every open item, so new items come in, corrected ones go out and the
 * download date is updated. Manual: it waits for the button. Automatic: the morning check (morning) sends it at once,
 * unless an email already went out today (Japan date); other downloads only update it. Items never asked get drafted_at (red date on the admin page).
 * An automatic email that fails is reported to admin@ (owner, 2026-12-24).
 * Returns { mail: id | null, added, sent, error? }. send: replaced in tests.
 */
export async function prepareMail(db, opts = {}) {
  const r = await prepare(db, opts);
  if (r.error && opts.morning && (await mailMode(db)) === 'auto') {
    try {
      await sendMailFailure({ error: r.message || r.error, when: opts.now, send: opts.send });
    } catch (e) {
      console.error('parkdirect mail: failure notice not sent', e);
    }
  }
  return r;
}

async function prepare(db, { runId = null, morning = false, now = new Date(), send = sendMail } = {}) {
  const { data: open, error } = await db.from('parkdirect_faults').select('*').is('resolved_at', null);
  if (error) return { error: error.message };
  const items = open || [];
  const { data: drafts, error: e0 } = await db.from('parkdirect_fault_mails').select('*').eq('state', 'draft').order('created_at', { ascending: false }).limit(1);
  if (e0) return { error: e0.message };
  let draft = drafts?.[0] || null;
  const at = now.toISOString();

  if (!items.length) {
    if (draft) await db.from('parkdirect_fault_mails').update({ state: 'discarded', decided_at: at, error: 'allCorrected' }).eq('id', draft.id);
    return { mail: null, added: 0, sent: false };
  }
  const mode = await mailMode(db);

  let mail;
  try {
    mail = buildMail(items, { cars: await carsOf(db, items), downloadedAt: now, mode });
  } catch (e) {
    return { error: e.message };
  }
  const row = { subject: mail.subject, body: mail.text, fault_ids: items.map((f) => f.id), reminder_ids: [] };
  if (draft) {
    const { error: e } = await db.from('parkdirect_fault_mails').update(row).eq('id', draft.id);
    if (e) return { error: e.message };
  } else {
    const { data: d, error: e } = await db
      .from('parkdirect_fault_mails')
      .insert({ ...row, run_id: runId, to_address: PD_MAIL, cc_address: ownAddress() || null })
      .select('*')
      .single();
    if (e) return { error: e.message };
    draft = d;
  }
  const add = items.filter((f) => !f.asked_at && f.draft_mail_id !== draft.id).map((f) => f.id);
  if (add.length) await db.from('parkdirect_faults').update({ drafted_at: at, draft_mail_id: draft.id }).in('id', add);

  if (mode !== 'auto' || !morning) return { mail: draft.id, added: add.length, sent: false };
  const midnight = new Date(`${jstDay(now)}T00:00:00+09:00`).toISOString();
  const { data: today, error: e1 } = await db.from('parkdirect_fault_mails').select('id').eq('state', 'sent').gte('sent_at', midnight).limit(1);
  if (e1) return { error: e1.message };
  if (today?.length) return { mail: draft.id, added: add.length, sent: false };
  const r = await sendFaultMail(db, draft.id, null, { now, send });
  return { mail: draft.id, added: add.length, sent: !r.error, error: r.error, message: r.message };
}

/**
 * Send the waiting email (admin's button, or automatic with actor null). The items are read again first: one
 * corrected since is left out and the email is built again. Each item records the day it was asked.
 */
export async function sendFaultMail(db, id, actor, { now: when = new Date(), send = sendMail } = {}) {
  const { data: m, error } = await db.from('parkdirect_fault_mails').select('*').eq('id', id).maybeSingle();
  if (error || !m) return { error: error?.message || 'notFound' };
  if (m.state !== 'draft') return { error: 'notDraft' };
  const ids = m.fault_ids || [];
  const { data: still, error: e1 } = await db.from('parkdirect_faults').select('*').in('id', ids).is('resolved_at', null);
  if (e1) return { error: e1.message };
  const items = still || [];
  const now = when.toISOString();
  if (!items.length) {
    await db.from('parkdirect_fault_mails').update({ state: 'discarded', decided_by: actor, decided_at: now, error: 'allCorrected' }).eq('id', id);
    return { error: 'allCorrected' };
  }
  // Every download, also a CSV uploaded by hand, stamps last_seen on the open items.
  const downloadedAt = items.map((f) => f.last_seen).filter(Boolean).sort().pop() || now;
  let mail;
  try {
    mail = buildMail(items, { cars: await carsOf(db, items), downloadedAt, mode: actor ? 'manual' : 'auto' });
    await send({ to: m.to_address, cc: m.cc_address || undefined, subject: mail.subject, text: mail.text, html: mail.html });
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

/** The automatic email to Park Direct did not go out: a short notice to admin@ (owner, 2026-12-24). */
export async function sendMailFailure({ error, when = new Date(), send = sendMail }) {
  const to = ownAddress();
  if (!to) return;
  await send({
    to,
    subject: '【谷塚駅東口共同駐車場】Park Directへの自動メールを送れませんでした',
    text: [
      `${dateTime(when)}（日本時間）に、Park Directへの自動メールを送れませんでした。次の朝6時の確認で、もう一度送ります。その前に送るときは、下のページの「このメールを送る」を押してください。`,
      '',
      `内容：${String(error || '').slice(0, 500)}`,
      '',
      'メールの確認：https://www.yatsuka-parking.jp/admin/monthly?tab=incomplete',
    ].join('\n'),
  });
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
      '月極契約のページ：https://www.yatsuka-parking.jp/admin/monthly?tab=incomplete',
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
