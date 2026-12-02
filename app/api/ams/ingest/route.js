// Receives an AMS 対応報告書 email (and, when the office PC could open the HENNGE link, the personal-data
// text file) for a car that left without paying (料金請求) or an accident (事故・盗難) — owner, 2026-12-02.
// POST JSON { subject, gmailId, body, personalText? } with "Authorization: Bearer <AMS_INGEST_SECRET>".
// AMS_INGEST_SECRET is a Vercel environment variable set by the owner; the same value is stored on the
// office PC. Without it the endpoint refuses every request. Other kinds of report are ignored.
import { timingSafeEqual } from 'node:crypto';
import { createAdminClient } from '@/lib/supabase/admin';
import { parseSubject, parseReport, parsePersonal, kindOf, jstStamp } from '@/lib/ams-report';

export const dynamic = 'force-dynamic';

function authorized(request) {
  const secret = (process.env.AMS_INGEST_SECRET || '').trim();
  if (!secret) return false;
  const given = Buffer.from(request.headers.get('authorization') || '');
  const expected = Buffer.from(`Bearer ${secret}`);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

const jst = (v) => {
  const s = jstStamp(v);
  return s ? `${s}:00+09:00` : null;
};

export async function POST(request) {
  if (!authorized(request)) return new Response('Unauthorized', { status: 401 });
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
  const sb = createAdminClient();
  const { data: before } = await sb.from('ams_cases').select('id, plate, claim_yen').eq('reception_no', row.reception_no).maybeSingle();
  if (!before) {
    row.plate = r.plateFromComment || null;
    row.claim_yen = kind === 'unpaid' ? r.feeFromComment ?? null : null;
  }
  if (input.personalText) {
    const [p] = parsePersonal(String(input.personalText).slice(0, 100000));
    if (p) {
      Object.assign(row, {
        personal_fetched_at: new Date().toISOString(),
        user_name: p.name,
        user_kana: p.kana,
        phone: p.phone,
        postal_code: p.postal,
        address: p.address,
        receipt_name: p.receiptName,
        entered_at: p.enteredAt,
        exited_at: p.exitedAt,
        parking_fee_yen: p.parkingFee,
      });
      if (p.claim != null && (kind === 'unpaid' || p.claim > 0)) row.claim_yen = p.claim;
      if (p.plate) row.plate = p.plate;
    }
  }
  const { data, error } = await sb.from('ams_cases').upsert(row, { onConflict: 'reception_no' }).select('id, user_name, address, phone').single();
  if (error) {
    console.error('ams ingest failed', error.message);
    return Response.json({ error: 'save', message: error.message }, { status: 500 });
  }
  return Response.json({ id: data.id, receptionNo: row.reception_no, kind, created: !before, personal: Boolean(input.personalText), canInvoice: Boolean(data.user_name && data.address), phone: Boolean(data.phone) });
}
