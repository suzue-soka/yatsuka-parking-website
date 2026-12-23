// The email to Park Direct about missing or wrong contract data (owner, 2026-12-23 18:17 JST).
// No customer names: space number and field only. Sent from noreply@ with replies to info@ (lib/mail.js) and a
// copy to admin@ (the sending mailbox).
// - Two paragraphs, no other classes: what is missing or wrong, then what the Control Monitor needs to recognise
//   the car as a monthly contract (plate, name, contract dates). Each item is in one of them only.
// - An item is asked again every 2 days, counted from the day the email asking it was sent, until Park Direct
//   corrects it.
// - Manual: one email waits for the admin's button; each run adds the items not in it yet. Automatic: each run
//   sends what is due.
import { sendMail, ownAddress } from './mail.js';
import { RECOGNISE_FIELDS } from './parkdirect-faults.js';

export const PD_MAIL = 'info_pd_cl@nealle.com';
export const ASK_AGAIN_DAYS = 2;

const FIELD = {
  name: '利用者のお名前（法人は担当者名）',
  contractCode: '契約番号',
  plate: '車両の登録番号（ナンバー）',
  space: '区画番号',
  start: '契約開始日',
  end: '契約終了日',
  postal: '利用者の郵便番号',
  address: '利用者の住所',
  phone: '利用者の電話番号',
};

/** One line of the email for a fault { space_no, field, problem }. */
export function faultLine(f) {
  const where = `区画 ${f.space_no || '（区画番号なし）'}`;
  if (f.problem === 'duplicate' && f.field === 'space') return `・${where}：同じ区画番号の契約がほかにもあります`;
  if (f.problem === 'duplicate') return `・${where}：${FIELD[f.field]}が、ほかの契約と同じです`;
  if (f.problem === 'dates') return `・${where}：契約終了日が契約開始日より前になっています`;
  if (f.problem === 'partial') return `・${where}：${FIELD[f.field]}の一部が入っていません`;
  if (f.problem === 'wrong') return `・${where}：${FIELD[f.field]}の形式が正しくありません`;
  return `・${where}：${FIELD[f.field]}が入っていません`;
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

const mmdd = (d) => {
  const [, m, day] = jstDay(d).split('-').map(Number);
  return `${m}月${day}日`;
};

/**
 * { subject, body } for the faults, or null when there are none. downloadedAt: the latest download (run) the items
 * were found in; the first list names that 顧客リスト出力 file (owner, 2026-12-23).
 */
export function buildMail(faults, { downloadedAt = new Date() } = {}) {
  if (!faults.length) return null;
  const sorted = [...faults].sort(bySpace);
  const other = sorted.filter((f) => !RECOGNISE_FIELDS.includes(f.field));
  const recognise = sorted.filter((f) => RECOGNISE_FIELDS.includes(f.field));
  const parts = [];
  if (other.length) parts.push([`${mmdd(downloadedAt)}に「顧客リスト出力」からダウンロードしたCSVで、次の情報が不足しています。`, '', ...other.map(faultLine)].join('\n'));
  if (recognise.length) {
    parts.push(['次の情報は、当駐車場のシステムが車両を月極契約として認識するために必要です。データの更新をお願いいたします。', '', ...recognise.map(faultLine)].join('\n'));
  }
  const subject = '谷塚駅東口共同駐車場（NL-0001）契約データのご確認のお願い';
  const body = [
    'Park Direct ご担当者様',
    '',
    'いつもお世話になっております。株式会社鈴江です。',
    '',
    '谷塚駅東口共同駐車場（NL-0001）では、月極契約の車両を、貴社管理画面の契約データから駐車場の入出場管理システムに登録しています。',
    '',
    parts.join('\n\n'),
    '',
    'ご不明な点は、このメールにご返信ください。',
    'よろしくお願いいたします。',
    '',
    '株式会社鈴江',
    '谷塚駅東口共同駐車場',
  ].join('\n');
  return { subject, body };
}

/**
 * After a run: put every open fault that is due into the waiting email (one at most), and build its text again from
 * its open items. Items corrected since are left out; an email left with none is dropped. With pd_mail_mode 'auto'
 * the email is sent at once. Returns { mail: id | null, added, sent, error? }.
 */
export async function prepareMail(db, { runId = null, now = new Date() } = {}) {
  const { data: open, error } = await db.from('parkdirect_faults').select('*').is('resolved_at', null);
  if (error) return { error: error.message };
  const { data: drafts } = await db.from('parkdirect_fault_mails').select('*').eq('state', 'draft').order('created_at', { ascending: false });
  let draft = drafts?.[0] || null;
  const inDraft = new Set(draft?.fault_ids || []);
  const add = (open || []).filter((f) => !inDraft.has(f.id) && isDue(f, now));
  const items = (open || []).filter((f) => inDraft.has(f.id)).concat(add);
  const at = now.toISOString();
  const mail = buildMail(items, { downloadedAt: now });

  if (!mail) {
    if (draft) await db.from('parkdirect_fault_mails').update({ state: 'discarded', decided_at: at, error: 'allCorrected' }).eq('id', draft.id);
    return { mail: null, added: 0, sent: false };
  }
  const row = { subject: mail.subject, body: mail.body, fault_ids: items.map((f) => f.id), reminder_ids: [] };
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
  if (add.length) await db.from('parkdirect_faults').update({ drafted_at: at, draft_mail_id: draft.id }).in('id', add.map((f) => f.id));

  const { data: s } = await db.from('monthly_settings').select('pd_mail_mode').eq('id', 1).maybeSingle();
  if (s?.pd_mail_mode !== 'auto') return { mail: draft.id, added: add.length, sent: false };
  const r = await sendFaultMail(db, draft.id, null);
  return { mail: draft.id, added: add.length, sent: !r.error, error: r.error };
}

/**
 * Send the waiting email (admin's button, or automatic with actor null). The items are read again first: one
 * corrected since is left out and the text is built again. Each item records the day it was asked.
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
  const mail = buildMail(items, { downloadedAt: last?.created_at || now });
  if (!mail) {
    await db.from('parkdirect_fault_mails').update({ state: 'discarded', decided_by: actor, decided_at: now, error: 'allCorrected' }).eq('id', id);
    return { error: 'allCorrected' };
  }
  try {
    await sendMail({ to: m.to_address, cc: m.cc_address || undefined, subject: mail.subject, text: mail.body });
  } catch (e) {
    await db.from('parkdirect_fault_mails').update({ error: String(e.message || e).slice(0, 500) }).eq('id', id);
    return { error: 'send', message: e.message };
  }
  await db
    .from('parkdirect_fault_mails')
    .update({ state: 'sent', subject: mail.subject, body: mail.body, sent_at: now, decided_by: actor, decided_at: now, error: null, fault_ids: items.map((f) => f.id) })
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
