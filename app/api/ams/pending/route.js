// Office PC: AMS reports whose HENNGE link still has to be opened — owner, 2026-12-02.
// GET with "Authorization: Bearer <AMS_INGEST_SECRET>" → { cases: [{ receptionNo, url }] }.
// Links expire about a month after the email; failed links are retried up to 5 times, at most once an hour.
import { createAdminClient } from '@/lib/supabase/admin';
import { amsAuthorized } from '@/lib/ams-auth';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  if (!amsAuthorized(request)) return new Response('Unauthorized', { status: 401 });
  const sb = createAdminClient();
  const { data, error } = await sb
    .from('ams_cases')
    .select('reception_no, hennge_url, hennge_attempts, hennge_tried_at')
    .in('hennge_status', ['pending', 'failed'])
    .not('hennge_url', 'is', null)
    .lt('hennge_attempts', 5)
    .gte('created_at', new Date(Date.now() - 30 * 86400000).toISOString())
    .order('created_at', { ascending: true })
    .limit(5);
  if (error) return Response.json({ error: 'load', message: error.message }, { status: 500 });
  const hourAgo = Date.now() - 3600000;
  const cases = (data || [])
    .filter((c) => !c.hennge_tried_at || new Date(c.hennge_tried_at).getTime() < hourAgo)
    .map((c) => ({ receptionNo: c.reception_no, url: c.hennge_url }));
  return Response.json({ cases });
}
