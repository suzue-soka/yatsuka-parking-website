// Monthly invoices: drafting after the ParkingWeb import, publishing, and emails (server only).
import { jstToday } from '@/lib/dates';
import { dueDate, addMonths } from '@/lib/holidays';
import { sendMail } from '@/lib/mail';
import { monthlyInvoiceMail } from '@/lib/content/mail';
import { heldPartners } from '@/lib/termination';

/** The month billed now: the month before today (JST), as 'YYYY-MM-01'. */
export const billingMonth = (today = jstToday()) => addMonths(`${today.slice(0, 7)}-01`, -1);

/** The 対象期間 end an import must reach before `month`'s drafts are created: 07:00 JST on the 1st of the next month. */
export const draftFrom = (month) => `${addMonths(month, 1)}T07:00:00+09:00`;

/**
 * After a successful import: create the previous month's drafts once the imported file's 対象期間
 * reaches 07:00 JST on the 1st of the next month (owner, 2026-12-02), so that payments made just
 * before the month end have time to appear in ParkingWeb; publish them at once when "publish automatically" is on.
 * `admin` is the service-role client. Returns { status, month, count?, mailErrors? }.
 */
export async function draftAfterImport(admin, { runId, periodTo, origin }) {
  const today = jstToday();
  const month = billingMonth(today);
  const { data: done } = await admin.from('billing_runs').select('month').eq('month', month).maybeSingle();
  if (done) return { status: 'already', month };
  const covered = periodTo ? new Date(periodTo).toLocaleString('sv-SE', { timeZone: 'Asia/Tokyo' }).slice(0, 16) : null;
  if (!periodTo || Date.parse(periodTo) < Date.parse(draftFrom(month))) return { status: 'incomplete', month, covered };

  const due = dueDate(today);
  const { data: count, error } = await admin.rpc('create_monthly_drafts', { p_month: month, p_issued: today, p_due: due, p_import_run: runId });
  if (error) return { status: 'error', month, error: error.message };
  // Job cost of a terminated shop that gave notice goes on its last invoice (owner, 2026-12-09)
  const { error: jobErr } = await admin.rpc('apply_termination_jobs', { p_issued: today, p_due: due });
  if (jobErr) console.error('apply_termination_jobs', jobErr.message);
  const { data: settings } = await admin.from('billing_settings').select('auto_publish').eq('id', 1).single();
  if (!settings?.auto_publish || !count) return { status: 'drafted', month, count };
  const res = await publishAndNotify(admin, { month, issued: today, due, ids: null, origin });
  return { status: 'published', month, count: res.published, mailErrors: res.mailErrors, error: res.error };
}

/** Publish the month's drafts (all or `ids`) and email each partner. */
export async function publishAndNotify(client, { month, issued, due, ids, origin }) {
  // A terminated shop's last invoice waits for Amano's job cost (owner, 2026-12-09): its drafts are left out.
  const held = await heldPartners(client, month);
  if (held.size) {
    let q = client.from('invoices').select('id, partner_id').eq('kind', 'monthly').eq('status', 'draft').eq('period_month', month);
    if (ids) q = q.in('id', ids);
    const { data: drafts } = await q;
    ids = (drafts || []).filter((d) => !held.has(d.partner_id)).map((d) => d.id);
    if (!ids.length) return { published: 0, mailErrors: [], held: held.size };
  }
  const { data: published, error } = await client.rpc('publish_monthly_invoices', { p_month: month, p_issued: issued, p_due: due, p_ids: ids });
  if (error) return { published: 0, mailErrors: [], error: error.message };
  const list = (published || []).map((r) => (typeof r === 'string' ? r : r.publish_monthly_invoices));
  const mailErrors = [];
  if (list.length) {
    const { data: invs } = await client
      .from('invoices')
      .select('id, invoice_no, total_yen, due_on, partner_id, partners(name, email, applied_lang)')
      .in('id', list);
    const { data: profs } = await client.from('profiles').select('partner_id, preferred_lang').in('partner_id', (invs || []).map((i) => i.partner_id));
    for (const i of invs || []) {
      const p = i.partners || {};
      try {
        if (!p.email) throw new Error('no email address');
        const lang = (profs || []).find((x) => x.partner_id === i.partner_id)?.preferred_lang || p.applied_lang || 'ja';
        const mail = monthlyInvoiceMail(lang, {
          name: p.name,
          month: month.slice(0, 7),
          invoiceNo: i.invoice_no,
          total: i.total_yen,
          due: i.due_on,
          url: `${origin}/portal/invoices/${i.id}`,
        });
        await sendMail({ to: p.email, ...mail });
      } catch (e) {
        mailErrors.push(`${p.name || i.invoice_no}: ${e.message}`);
      }
    }
  }
  return { published: list.length, mailErrors };
}
