// Approved Park Direct applications that wait for the 審査通過 message (owner, 2026-12-21).
// GET: the office PC asks which applications to answer in Park Direct's メッセージ tab, with the template
// 「【お申込】審査完了通知＿審査通過」 and the contract link. POST JSON { id }: the PC has sent it (status ご契約待ち).
// The contract arriving in the customer list closes the request (lib/parkdirect-sync.js).
// "Authorization: Bearer <PARKDIRECT_SYNC_SECRET>".
import { revalidatePath } from 'next/cache';
import { createAdminClient } from '@/lib/supabase/admin';
import { bearerOk } from '@/lib/bearer';

export const dynamic = 'force-dynamic';
const TEMPLATE = '【お申込】審査完了通知＿審査通過';

export async function GET(request) {
  if (!bearerOk(request, 'PARKDIRECT_SYNC_SECRET')) return new Response('Unauthorized', { status: 401 });
  const { data, error } = await createAdminClient()
    .from('monthly_requests')
    .select('id, external_ref, space_no, customer_name, decided_at')
    .eq('source', 'parkdirect')
    .eq('state', 'queued')
    .order('decided_at');
  if (error) return Response.json({ error: 'read', message: error.message }, { status: 500 });
  return Response.json({ template: TEMPLATE, approvals: (data || []).map((r) => ({ ...r, appNo: r.external_ref.replace(/^PD /, '') })) });
}

export async function POST(request) {
  if (!bearerOk(request, 'PARKDIRECT_SYNC_SECRET')) return new Response('Unauthorized', { status: 401 });
  let m;
  try {
    m = await request.json();
  } catch {
    return Response.json({ error: 'json' }, { status: 400 });
  }
  const id = Number(m?.id);
  if (!Number.isInteger(id)) return Response.json({ error: 'fields' }, { status: 400 });
  const now = new Date().toISOString();
  const db = createAdminClient();
  const { data, error } = await db
    .from('monthly_requests')
    .update({ state: 'sent', sent_at: now, updated_at: now })
    .eq('id', id)
    .eq('state', 'queued')
    .select('id, external_ref')
    .maybeSingle();
  if (error) return Response.json({ error: 'save', message: error.message }, { status: 500 });
  if (!data) return Response.json({ error: 'not queued' }, { status: 404 });
  await db.from('audit_log').insert({ actor: null, action: 'parkdirect_approval_sent', entity: 'monthly_request', entity_id: String(id), detail: { ref: data.external_ref } });
  revalidatePath('/admin/monthly');
  return Response.json({ ok: true });
}
