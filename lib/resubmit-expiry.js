// Automatic rejection of applications not re-submitted in time (owner, 2026-12-09): the day after the
// re-submission link's last day, the application becomes 却下 (rejected), the shop gets the usual rejection
// email, and its proof document and pending logo are deleted. The row stays as the record.
import { sendMail, mailConfigured } from './mail.js';
import { applicationRejectedMail } from './content/mail.js';
import { onbText } from './content/onboarding.js';
import { LOGO_BUCKET } from './partner-logos.js';

export async function runResubmitExpiry(admin, today) {
  const { data: due, error } = await admin
    .from('partners')
    .select('id, name, email, applied_lang, doc_path, logo_pending_path, resubmit_until')
    .eq('status', 'applied')
    .not('resubmit_token_hash', 'is', null)
    .lt('resubmit_until', today);
  if (error) throw new Error(error.message);
  const done = [];
  for (const p of due || []) {
    const { data: rows, error: upErr } = await admin
      .from('partners')
      .update({
        status: 'rejected',
        rejected_at: new Date().toISOString(),
        review_note: onbText('ja').admin.resub.auto,
        resubmit_token_hash: null,
        revision: null,
        doc_path: null,
        logo_pending_path: null,
      })
      .eq('id', p.id)
      .eq('status', 'applied')
      .select('id');
    if (upErr || !rows?.length) continue;
    if (p.doc_path) await admin.storage.from('applications').remove([p.doc_path]);
    if (p.logo_pending_path) await admin.storage.from(LOGO_BUCKET).remove([p.logo_pending_path]);
    await admin.from('audit_log').insert({ actor: null, action: 'reject_application_expired', entity: 'partner', entity_id: p.id, detail: { until: p.resubmit_until } });
    let mailed = false;
    if (mailConfigured() && p.email) {
      try {
        await sendMail({ to: p.email, ...applicationRejectedMail(p.applied_lang || 'ja', { name: p.name }) });
        mailed = true;
      } catch (e) {
        console.error('resubmit expiry: mail failed', e.message);
      }
    }
    done.push({ id: p.id, mailed });
  }
  return { rejected: done };
}
