// HENNGE verification codes — owner, 2026-12-02.
// POST (Gmail script): { gmailId, subject, body, date } of an email from notice@transfer.hennge.com.
// GET  (office PC):   ?since=<ISO time the PC pressed 認証コードを送信> → { code } of the newest unused code
//                     that arrived after it, marked used; 204 when none yet.
// Both with "Authorization: Bearer <AMS_INGEST_SECRET>".
import { createAdminClient } from '@/lib/supabase/admin';
import { parseHenngeCode } from '@/lib/ams-report';
import { amsAuthorized } from '@/lib/ams-auth';

export const dynamic = 'force-dynamic';

export async function POST(request) {
  if (!amsAuthorized(request)) return new Response('Unauthorized', { status: 401 });
  let input;
  try {
    input = await request.json();
  } catch {
    return Response.json({ error: 'json' }, { status: 400 });
  }
  const c = parseHenngeCode(input?.subject, input?.body);
  if (!c) return Response.json({ ignored: true });
  const sb = createAdminClient();
  await sb.from('ams_hennge_codes').delete().lt('received_at', new Date(Date.now() - 86400000).toISOString());
  const date = input.date ? new Date(input.date) : new Date();
  const { error } = await sb.from('ams_hennge_codes').upsert(
    {
      gmail_id: input.gmailId ? String(input.gmailId).slice(0, 100) : null,
      code: c.code,
      requested_at: c.requestedAt ? `${c.requestedAt}:00+09:00` : null,
      received_at: Number.isNaN(date.getTime()) ? new Date().toISOString() : date.toISOString(),
    },
    { onConflict: 'gmail_id', ignoreDuplicates: true },
  );
  if (error) return Response.json({ error: 'save', message: error.message }, { status: 500 });
  return Response.json({ ok: true });
}

export async function GET(request) {
  if (!amsAuthorized(request)) return new Response('Unauthorized', { status: 401 });
  const since = new Date(new URL(request.url).searchParams.get('since') || '');
  if (Number.isNaN(since.getTime())) return Response.json({ error: 'since' }, { status: 400 });
  // Gmail's time has minute precision in the email; allow one minute before the click.
  const from = new Date(Math.max(since.getTime() - 60000, Date.now() - 10 * 60000)).toISOString();
  const sb = createAdminClient();
  const { data } = await sb
    .from('ams_hennge_codes')
    .select('id, code')
    .is('used_at', null)
    .gte('received_at', from)
    .order('received_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!data) return new Response(null, { status: 204 });
  await sb.from('ams_hennge_codes').update({ used_at: new Date().toISOString() }).eq('id', data.id);
  return Response.json({ code: data.code });
}
