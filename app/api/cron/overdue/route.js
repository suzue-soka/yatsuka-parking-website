// Daily at 09:00 JST (vercel.json): overdue invoices, then expired re-submission links, reminders for links ending soon, then Amano emails on
// partners' end dates, then the Park Direct morning check, then proof documents past retention (owner, 2026-12-09) and rejected applicants' data after 3 months (2026-12-22). Vercel sends "Authorization: Bearer <CRON_SECRET>";
// CRON_SECRET is a Vercel environment variable added by the owner. Without it the job refuses to run.
import { createAdminClient } from '@/lib/supabase/admin';
import { runOverdueJob } from '@/lib/reminders';
import { runResubmitExpiry } from '@/lib/resubmit-expiry';
import { runResubmitReminders } from '@/lib/resubmit-reminder';
import { runTerminationMails } from '@/lib/termination';
import { runDocumentRetention, runRejectedErasure, runRejectedRecordDeletion } from '@/lib/document-retention';
import { jstToday } from '@/lib/dates';
import { checkParkDirectRan } from '@/lib/parkdirect-fault-mail';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const secret = (process.env.CRON_SECRET || '').trim();
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) {
    return new Response('Unauthorized', { status: 401 });
  }
  try {
    const origin = (process.env.NEXT_PUBLIC_SITE_URL || 'https://www.yatsuka-parking.jp').replace(/\/$/, '');
    const admin = createAdminClient();
    const result = await runOverdueJob(admin, { origin });
    console.log('overdue job', JSON.stringify(result));
    // Same daily run: applications whose re-submission link expired are rejected (owner, 2026-12-09)
    let expiry;
    try {
      expiry = await runResubmitExpiry(admin, jstToday());
      console.log('resubmit expiry', JSON.stringify(expiry));
    } catch (e) {
      console.error('resubmit expiry failed', e);
      expiry = { error: e.message };
    }
    // Same daily run: one reminder 5 working days before a re-submission link ends (owner, 2026-12-09)
    let reminders;
    try {
      reminders = await runResubmitReminders(admin, jstToday());
      console.log('resubmit reminders', JSON.stringify(reminders));
    } catch (e) {
      console.error('resubmit reminders failed', e);
      reminders = { error: e.message };
    }
    // Same daily run: shops whose end date has come; Amano is asked to disable their machines (owner, 2026-12-09)
    let termination;
    try {
      termination = await runTerminationMails(admin, jstToday());
      console.log('termination mails', JSON.stringify(termination));
    } catch (e) {
      console.error('termination mails failed', e);
      termination = { error: e.message };
    }
    // Same daily run: proof documents past the privacy policy's retention are deleted (owner, 2026-12-09)
    let documents;
    try {
      documents = await runDocumentRetention(admin);
      console.log('document retention', JSON.stringify(documents));
    } catch (e) {
      console.error('document retention failed', e);
      documents = { error: e.message };
    }
    // Same daily run: personal data of applications rejected 3 months ago is erased (Jose 2026-12-22)
    let erasure;
    try {
      erasure = await runRejectedErasure(admin);
      // and what was kept of applications rejected 3 years ago is deleted (Jose 2026-12-22)
      erasure.records = await runRejectedRecordDeletion(admin);
      console.log('rejected erasure', JSON.stringify(erasure));
    } catch (e) {
      console.error('rejected erasure failed', e);
      erasure = { error: e.message };
    }
    // Same daily run: Times cars chosen to end when an approval with fewer cars starts (owner, 2026-12-22)
    const { data: fleetEnded, error: fleetErr } = await admin.rpc('fleet_end_leaving');
    if (fleetErr) console.error('fleet cars ending failed', fleetErr.message);
    // Same daily run: the office PC's 06:00 Park Direct check must have run this morning (owner, 2026-12-23);
    // if no run at all is recorded since 05:00 JST (PC off, task stopped), admin@ is told.
    let pdWatch;
    try {
      pdWatch = await checkParkDirectRan(admin);
    } catch (e) {
      console.error('parkdirect watch failed', e);
      pdWatch = { error: e.message };
    }
    return Response.json({ ...result, pdWatch, resubmitExpiry: expiry, resubmitReminders: reminders, termination, documents, erasure, fleetEnded: fleetErr ? { error: fleetErr.message } : fleetEnded });
  } catch (e) {
    console.error('overdue job failed', e);
    return Response.json({ error: e.message }, { status: 500 });
  }
}
