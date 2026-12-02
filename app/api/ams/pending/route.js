// Office PC: AMS reports whose HENNGE link still has to be opened — owner, 2026-12-02.
// GET with "Authorization: Bearer <AMS_INGEST_SECRET>" → { cases: [{ receptionNo, url }] }.
// Links expire about a month after the email; a failed link is tried again at the next run, up to 5 times.
import { createAdminClient } from '@/lib/supabase/admin';
import { amsAuthorized } from '@/lib/ams-auth';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  if (!amsAuthorized(request)) return new Response('Unauthorized', { status: 401 });
  const sb = createAdminClient();
  const { data, error } = await sb
    .from('ams_cases')
    .select('reception_no, hennge_url')
    .in('hennge_status', ['pending', 'failed'])
    .not('hennge_url', 'is', null)
    .lt('hennge_attempts', 5)
    .gte('created_at', new Date(Date.now() - 30 * 86400000).toISOString())
    .order('created_at', { ascending: true })
    .limit(10);
  if (error) return Response.json({ error: 'load', message: error.message }, { status: 500 });
  const cases = (data || [])
    .map((c) => ({ receptionNo: c.reception_no, url: c.hennge_url }));
  return Response.json({ cases });
}
