// Office PC: the HENNGE text file of one AMS report (Shift_JIS decoded on the PC) — owner, 2026-12-02.
// POST JSON { receptionNo, personalText } or { receptionNo, error } with "Authorization: Bearer <AMS_INGEST_SECRET>".
// The file is parsed here; only the fields are kept, not the file.
import { createAdminClient } from '@/lib/supabase/admin';
import { parsePersonal, personalColumns } from '@/lib/ams-report';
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
  const no = String(input?.receptionNo || '').replace(/\D/g, '');
  if (!no) return Response.json({ error: 'receptionNo' }, { status: 400 });
  const sb = createAdminClient();
  const { data: c } = await sb.from('ams_cases').select('id, kind, hennge_attempts').eq('reception_no', no).maybeSingle();
  if (!c) return Response.json({ error: 'not found' }, { status: 404 });
  const now = new Date().toISOString();
  const tried = { hennge_attempts: (c.hennge_attempts || 0) + 1, hennge_tried_at: now, updated_at: now };
  const [p] = input.personalText ? parsePersonal(String(input.personalText).slice(0, 100000)) : [];
  if (!p) {
    const message = String(input.error || (input.personalText ? 'no （利用者情報） in the file' : 'no file')).slice(0, 500);
    await sb.from('ams_cases').update({ ...tried, hennge_status: 'failed', hennge_error: message }).eq('id', c.id);
    return Response.json({ ok: false, error: message });
  }
  const row = { ...tried, ...personalColumns(p, c.kind), hennge_status: 'done', hennge_error: null };
  const { data, error } = await sb.from('ams_cases').update(row).eq('id', c.id).select('user_name, address, phone').single();
  if (error) return Response.json({ error: 'save', message: error.message }, { status: 500 });
  return Response.json({ ok: true, canInvoice: Boolean(data.user_name && data.address), phone: Boolean(data.phone) });
}
