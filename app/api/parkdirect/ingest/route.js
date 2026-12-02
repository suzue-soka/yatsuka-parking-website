// Receives Park Direct's 顧客リスト出力 (customer list export) CSV from the office PC job and applies it
// to the monthly cars list exactly like the upload at /admin/monthly. The notices the job saw as
// pending before it downloaded the file (header X-Notice-Ids: "3,4") are then marked synced.
// POST, body = the CSV as downloaded, "Authorization: Bearer <PARKDIRECT_SYNC_SECRET>", optional "X-File-Name".
import { revalidatePath } from 'next/cache';
import { createAdminClient } from '@/lib/supabase/admin';
import { bearerOk } from '@/lib/bearer';
import { decodeReport } from '@/lib/parkingweb';
import { applyCustomerList } from '@/lib/parkdirect-sync';

export const dynamic = 'force-dynamic';
const MAX_BYTES = 4 * 1024 * 1024;

export async function POST(request) {
  if (!bearerOk(request, 'PARKDIRECT_SYNC_SECRET')) return new Response('Unauthorized', { status: 401 });
  const bytes = Buffer.from(await request.arrayBuffer());
  if (!bytes.length) return Response.json({ error: 'empty' }, { status: 400 });
  if (bytes.length > MAX_BYTES) return Response.json({ error: 'tooBig' }, { status: 413 });
  let fileName = 'parkdirect-auto.csv';
  try {
    fileName = decodeURIComponent(request.headers.get('x-file-name') || fileName).slice(0, 200);
  } catch {}
  const ids = (request.headers.get('x-notice-ids') || '')
    .split(',')
    .map((s) => Number(s.trim()))
    .filter((n) => Number.isInteger(n) && n > 0);

  try {
    const db = createAdminClient();
    const r = await applyCustomerList(db, { text: decodeReport(bytes), fileName, action: 'auto_parkdirect_customers' });
    console.log('parkdirect ingest', JSON.stringify({ error: r.error, result: r.result, notices: ids }));
    if (r.error) return Response.json(r, { status: 422 });
    revalidatePath('/admin'); // the full-sign panel's monthly contracts follow the list (database trigger)
    revalidatePath('/admin/monthly');
    if (ids.length) {
      const { error } = await db
        .from('parkdirect_notices')
        .update({ synced_at: new Date().toISOString(), sync_detail: r.result })
        .in('id', ids)
        .is('synced_at', null);
      if (error) return Response.json({ ...r, error: 'notices', message: error.message }, { status: 500 });
    }
    return Response.json({ ...r, synced: ids });
  } catch (e) {
    console.error('parkdirect ingest failed', e);
    return Response.json({ error: 'failed', message: e.message }, { status: 500 });
  }
}
