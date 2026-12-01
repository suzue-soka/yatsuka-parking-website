// Receives one Park Direct email from the Google Apps Script in suzue.soka@gmail.com
// (scripts/parkdirect-gmail/Code.gs). Emails about a new contract or a cancellation are stored as
// pending notices; all others are answered { stored: false } and not kept.
// POST JSON { id, subject, body, date }, "Authorization: Bearer <PARKDIRECT_SYNC_SECRET>".
import { createAdminClient } from '@/lib/supabase/admin';
import { bearerOk } from '@/lib/bearer';
import { classifyNotice } from '@/lib/parkdirect-mail';

export const dynamic = 'force-dynamic';

export async function POST(request) {
  if (!bearerOk(request, 'PARKDIRECT_SYNC_SECRET')) return new Response('Unauthorized', { status: 401 });
  let m;
  try {
    m = await request.json();
  } catch {
    return Response.json({ error: 'json' }, { status: 400 });
  }
  const id = String(m?.id || '').slice(0, 100);
  const subject = String(m?.subject || '').slice(0, 500);
  const received = new Date(m?.date || '');
  if (!id || !subject || Number.isNaN(received.getTime())) return Response.json({ error: 'fields' }, { status: 400 });

  const n = classifyNotice(subject, String(m?.body || '').slice(0, 20000));
  if (!n) return Response.json({ stored: false });
  const db = createAdminClient();
  const { error } = await db.from('parkdirect_notices').upsert(
    { gmail_id: id, kind: n.kind, subject, space_no: n.space, detail_url: n.url, date_text: n.date, received_at: received.toISOString() },
    { onConflict: 'gmail_id', ignoreDuplicates: true },
  );
  if (error) return Response.json({ error: 'save', message: error.message }, { status: 500 });
  return Response.json({ stored: true, kind: n.kind, space: n.space });
}
