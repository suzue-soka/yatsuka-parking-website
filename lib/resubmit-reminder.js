// Reminder before a re-submission link ends (owner, 2026-12-09): 5 working days before the link's last day,
// the shop gets one email with a new link (only the link's hash is stored, so the old link is replaced; the
// last day stays the same). One reminder per link: the audit log records it with the link's last day.
import { randomBytes } from 'node:crypto';
import { sendMail, mailConfigured } from './mail.js';
import { resubmitReminderMail } from './content/mail.js';
import { tokenHash } from './application-form.js';
import { addWorkingDays } from './holidays.js';
import { REMIND_WORKING_DAYS, reminderDue, untilText } from './resubmit-dates.js';
import { SITE } from './site.js';

export async function runResubmitReminders(admin, today) {
  if (!mailConfigured()) return { reminded: [], skipped: 'mail not configured' };
  const { data: rows, error } = await admin
    .from('partners')
    .select('id, name, email, applied_lang, resubmit_until')
    .eq('status', 'applied')
    .not('resubmit_token_hash', 'is', null)
    .gte('resubmit_until', today)
    .lte('resubmit_until', addWorkingDays(today, REMIND_WORKING_DAYS));
  if (error) throw new Error(error.message);
  const done = [];
  for (const p of rows || []) {
    if (!p.email || !reminderDue(today, p.resubmit_until)) continue;
    const { data: sent } = await admin
      .from('audit_log')
      .select('id')
      .eq('action', 'resubmit_reminder')
      .eq('entity_id', p.id)
      .eq('detail->>until', p.resubmit_until)
      .limit(1);
    if (sent?.length) continue;
    const token = randomBytes(24).toString('base64url');
    const { data: up, error: upErr } = await admin
      .from('partners')
      .update({ resubmit_token_hash: tokenHash(token) })
      .eq('id', p.id)
      .eq('status', 'applied')
      .eq('resubmit_until', p.resubmit_until)
      .select('id');
    if (upErr || !up?.length) continue;
    const lang = p.applied_lang || 'ja';
    const url = `${SITE.url}${lang === 'ja' ? '' : `/${lang}`}/partners/resubmit/${token}`;
    let mailed = false;
    try {
      await sendMail({ to: p.email, ...resubmitReminderMail(lang, { name: p.name, url, until: untilText(lang, p.resubmit_until) }) });
      mailed = true;
    } catch (e) {
      console.error('resubmit reminder: mail failed', e.message);
    }
    await admin.from('audit_log').insert({ actor: null, action: 'resubmit_reminder', entity: 'partner', entity_id: p.id, detail: { until: p.resubmit_until, mailed } });
    done.push({ id: p.id, mailed });
  }
  return { reminded: done };
}
