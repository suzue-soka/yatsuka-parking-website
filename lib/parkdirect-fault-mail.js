// The email to Park Direct about missing or wrong contract data (owner, 2026-12-23 "+++").
// One email per run, holding only what is new, plus a reminder for anything asked 7 days ago or more and still
// not corrected. No customer names: space number and field only. Sent from noreply@ with replies to info@
// (lib/mail.js) and a copy to admin@ (the sending mailbox). The first emails wait for the admin's approval on
// /admin/monthly; once the admin switches on Automatic, the site sends them itself.
import { sendMail, ownAddress } from './mail.js';

export const PD_MAIL = 'info_pd_cl@nealle.com';
export const REMIND_DAYS = 7;

const FIELD = {
  name: 'お名前（契約者名）',
  kana: 'お名前のフリガナ',
  contractCode: '契約番号',
  plate: '車両の登録番号（ナンバー）',
  space: '区画番号',
  start: '契約開始日',
  end: '契約終了日',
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
const mmdd = (iso) => {
  const d = new Date(new Date(iso).getTime() + 9 * 3600 * 1000);
  return `${d.getUTCMonth() + 1}月${d.getUTCDate()}日`;
};

/** { subject, body } for new faults and reminders (reminders carry asked_at). Null when both are empty. */
export function buildMail(fresh, reminders) {
  if (!fresh.length && !reminders.length) return null;
  const parts = [];
  if (fresh.length) parts.push(['【今回見つかったもの】', ...[...fresh].sort(bySpace).map(faultLine)].join('\n'));
  const days = new Map();
  for (const f of reminders) {
    const k = mmdd(f.asked_at);
    days.set(k, [...(days.get(k) || []), f]);
  }
  for (const [day, list] of days) {
    parts.push([`【${day}にお願いし、まだ修正を確認できていないもの】`, ...list.sort(bySpace).map(faultLine)].join('\n'));
  }
  const subject = `谷塚駅東口共同駐車場（NL-0001）契約データのご確認のお願い${fresh.length ? '' : '（再送）'}`;
  const body = [
    'Park Direct ご担当者様',
    '',
    'いつもお世話になっております。株式会社鈴江です。',
    '',
    '谷塚駅東口共同駐車場（NL-0001）では、月極契約の車両を駐車場の入出場管理システムに登録しています。登録に使う貴社管理画面の契約データに、次の不足や誤りがありました。お手数ですが、ご確認のうえ修正をお願いいたします。',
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
 * After a run: build this run's email from the open faults. An older draft that was never sent is replaced
 * (state 'superseded'), so at most one draft waits. With pd_mail_mode 'auto' the email is sent at once.
 * Returns { mail: id | null, sent: boolean, error? }.
 */
export async function prepareMail(db, { runId = null, now = new Date() } = {}) {
  const { data: open, error } = await db.from('parkdirect_faults').select('*').is('resolved_at', null);
  if (error) return { error: error.message };
  const cutoff = new Date(now.getTime() - REMIND_DAYS * 24 * 3600 * 1000).toISOString();
  const fresh = (open || []).filter((f) => !f.asked_at);
  const reminders = (open || []).filter((f) => f.asked_at && !f.reminded_at && f.asked_at <= cutoff);

  await db.from('parkdirect_fault_mails').update({ state: 'superseded' }).eq('state', 'draft');
  const mail = buildMail(fresh, reminders);
  if (!mail) return { mail: null, sent: false };

  const { data: row, error: e } = await db
    .from('parkdirect_fault_mails')
    .insert({
      run_id: runId,
      to_address: PD_MAIL,
      cc_address: ownAddress() || null,
      subject: mail.subject,
      body: mail.body,
      fault_ids: fresh.map((f) => f.id),
      reminder_ids: reminders.map((f) => f.id),
    })
    .select('id')
    .single();
  if (e) return { error: e.message };

  const { data: s } = await db.from('monthly_settings').select('pd_mail_mode').eq('id', 1).maybeSingle();
  if (s?.pd_mail_mode !== 'auto') return { mail: row.id, sent: false };
  const r = await sendFaultMail(db, row.id, null);
  return { mail: row.id, sent: !r.error, error: r.error };
}

/**
 * Send a waiting draft (admin's button, or automatic with actor null). The faults are read again first: one that
 * was corrected since the draft was made is left out, and the text is built again. Marks the faults asked/reminded.
 */
export async function sendFaultMail(db, id, actor) {
  const { data: m, error } = await db.from('parkdirect_fault_mails').select('*').eq('id', id).maybeSingle();
  if (error || !m) return { error: error?.message || 'notFound' };
  if (m.state !== 'draft') return { error: 'notDraft' };
  const ids = [...m.fault_ids, ...m.reminder_ids];
  const { data: still } = ids.length ? await db.from('parkdirect_faults').select('*').in('id', ids).is('resolved_at', null) : { data: [] };
  const fresh = (still || []).filter((f) => m.fault_ids.includes(f.id));
  const reminders = (still || []).filter((f) => m.reminder_ids.includes(f.id));
  const now = new Date().toISOString();
  const mail = buildMail(fresh, reminders);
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
    .update({ state: 'sent', subject: mail.subject, body: mail.body, sent_at: now, decided_by: actor, decided_at: now, error: null, fault_ids: fresh.map((f) => f.id), reminder_ids: reminders.map((f) => f.id) })
    .eq('id', id);
  if (fresh.length) await db.from('parkdirect_faults').update({ asked_at: now, asked_mail_id: id }).in('id', fresh.map((f) => f.id));
  if (reminders.length) await db.from('parkdirect_faults').update({ reminded_at: now, reminder_mail_id: id }).in('id', reminders.map((f) => f.id));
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
