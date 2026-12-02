// Receives an AMS 対応報告書 email (and, when the office PC could open the HENNGE link, the personal-data
// text file) for a car that left without paying (料金請求) or an accident (事故・盗難) — owner, 2026-12-02.
// POST JSON { subject, gmailId, body, personalText? } with "Authorization: Bearer <AMS_INGEST_SECRET>".
// AMS_INGEST_SECRET is a Vercel environment variable set by the owner; the same value is stored on the
// office PC. Without it the endpoint refuses every request. Other kinds of report are ignored.
import { createAdminClient } from '@/lib/supabase/admin';
import { parseSubject, parseReport, parsePersonal, personalColumns, kindOf, jstStamp, henngeUrl } from '@/lib/ams-report';
import { amsAuthorized } from '@/lib/ams-auth';

export const dynamic = 'force-dynamic';

const jst = (v) => {
  const s = jstStamp(v);
  return s ? `${s}:00+09:00` : null;
};

export async function POST(request) {
  if (!amsAuthorized(request)) return new Response('Unauthorized', { status: 401 });
  let input;
  try {
    input = await request.json();
  } catch {
    return Response.json({ error: 'json' }, { status: 400 });
  }
  const subj = parseSubject(input?.subject);
  if (!subj) return Response.json({ error: 'subject' }, { status: 400 });
  const kind = kindOf(subj.categories);
  if (kind === 'other') return Response.json({ ignored: true, receptionNo: subj.receptionNo, categories: subj.categories });

  const r = parseReport(String(input.body || '').slice(0, 100000));
  const row = {
    reception_no: subj.receptionNo,
    kind,
    categories: subj.categories,
    urgent: subj.urgent,
    important: subj.important,
    occurred_at: jst(r.occurredAt) || `${subj.at}:00+09:00`,
    completed_at: jst(r.completedAt),
    location: r.location || null,
    equipment: r.equipment || null,
    comment: r.comment || null,
    report_text: String(input.body || '').slice(0, 100000),
    email_subject: String(input.subject).slice(0, 500),
    gmail_id: input.gmailId ? String(input.gmailId).slice(0, 100) : null,
    updated_at: new Date().toISOString(),
  };
  const link = henngeUrl(input.body);
  if (link) row.hennge_url = link;
  const sb = createAdminClient();
  const { data: before } = await sb.from('ams_cases').select('id, plate, claim_yen, hennge_status').eq('reception_no', row.reception_no).maybeSingle();
  if (!before) {
    row.plate = r.plateFromComment || null;
    row.claim_yen = kind === 'unpaid' ? r.feeFromComment ?? null : null;
  }
  // The office PC opens the link and fetches the personal data (owner, 2026-12-02).
  if (link && !input.personalText && (!before || !before.hennge_status)) row.hennge_status = 'pending';
  if (input.personalText) {
    const [p] = parsePersonal(String(input.personalText).slice(0, 100000));
    if (p) {
      Object.assign(row, personalColumns(p, kind), { hennge_status: 'done' });
    }
  }
  const { data, error } = await sb.from('ams_cases').upsert(row, { onConflict: 'reception_no' }).select('id, user_name, address, phone').single();
  if (error) {
    console.error('ams ingest failed', error.message);
    return Response.json({ error: 'save', message: error.message }, { status: 500 });
  }
  return Response.json({ id: data.id, receptionNo: row.reception_no, kind, created: !before, personal: Boolean(input.personalText), canInvoice: Boolean(data.user_name && data.address), phone: Boolean(data.phone) });
}
