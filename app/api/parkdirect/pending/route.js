// The office PC job asks here whether a Park Direct email is waiting to be synced.
// GET, "Authorization: Bearer <PARKDIRECT_SYNC_SECRET>". Returns { pending: [{ id, kind, space_no, received_at }] }.
import { createAdminClient } from '@/lib/supabase/admin';
import { bearerOk } from '@/lib/bearer';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  if (!bearerOk(request, 'PARKDIRECT_SYNC_SECRET')) return new Response('Unauthorized', { status: 401 });
  const { data, error } = await createAdminClient()
    .from('parkdirect_notices')
    .select('id, kind, space_no, received_at')
    .is('synced_at', null)
    .order('received_at');
  if (error) return Response.json({ error: 'read', message: error.message }, { status: 500 });
  return Response.json({ pending: data || [] });
}
