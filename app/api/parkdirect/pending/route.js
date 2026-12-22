// The office PC job asks here whether a Park Direct email is waiting to be synced.
// GET, "Authorization: Bearer <PARKDIRECT_SYNC_SECRET>". Returns { pending: [{ id, kind, space_no, detail_url, received_at }],
// runRequested } - runRequested: the admin pressed "Run now" on /admin/monthly after the last full read (2026-12-23).
// A switchover notice whose contract page could not be read (sync_detail.error) is not offered again.
import { createAdminClient } from '@/lib/supabase/admin';
import { bearerOk } from '@/lib/bearer';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  if (!bearerOk(request, 'PARKDIRECT_SYNC_SECRET')) return new Response('Unauthorized', { status: 401 });
  const db = createAdminClient();
  const { data, error } = await db
    .from('parkdirect_notices')
    .select('id, kind, space_no, detail_url, received_at')
    .is('synced_at', null)
    .is('sync_detail', null)
    .order('received_at');
  if (error) return Response.json({ error: 'read', message: error.message }, { status: 500 });
  let runRequested = false;
  const { data: s } = await db.from('monthly_settings').select('pd_run_requested_at').eq('id', 1).maybeSingle();
  if (s?.pd_run_requested_at) {
    const { data: last } = await db.from('parkdirect_runs').select('created_at').order('created_at', { ascending: false }).limit(1).maybeSingle();
    runRequested = !last || last.created_at < s.pd_run_requested_at;
  }
  return Response.json({ pending: data || [], runRequested });
}
