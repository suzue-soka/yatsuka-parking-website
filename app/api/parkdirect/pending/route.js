// The office PC job asks here whether a Park Direct email is waiting to be synced.
// GET, "Authorization: Bearer <PARKDIRECT_SYNC_SECRET>". Returns { pending: [{ id, kind, space_no, detail_url, received_at }] }.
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
  return Response.json({ pending: data || [] });
}
