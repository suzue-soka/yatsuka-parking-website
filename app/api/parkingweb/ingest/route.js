// Receives a ParkingWeb 「掛売割引利用明細」 CSV from the automatic download job and imports it
// exactly like an admin upload at /admin/import.
// The job sends: POST, body = the CSV file as downloaded, "Authorization: Bearer <PARKINGWEB_INGEST_SECRET>",
// optional "X-File-Name". PARKINGWEB_INGEST_SECRET is a Vercel environment variable set by the owner;
// the same value is stored as a secret where the job runs. Without it the endpoint refuses every request.
import { timingSafeEqual } from 'node:crypto';
import { createAdminClient } from '@/lib/supabase/admin';
import { importParkingWebFile, MAX_BYTES } from '@/lib/parkingweb-import';

export const dynamic = 'force-dynamic';

function authorized(request) {
  const secret = (process.env.PARKINGWEB_INGEST_SECRET || '').trim();
  if (!secret) return false;
  const given = Buffer.from(request.headers.get('authorization') || '');
  const expected = Buffer.from(`Bearer ${secret}`);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

export async function POST(request) {
  if (!authorized(request)) return new Response('Unauthorized', { status: 401 });
  const bytes = Buffer.from(await request.arrayBuffer());
  if (!bytes.length) return Response.json({ error: 'empty' }, { status: 400 });
  if (bytes.length > MAX_BYTES) return Response.json({ error: 'tooBig' }, { status: 413 });
  try {
    const origin = (process.env.NEXT_PUBLIC_SITE_URL || 'https://www.yatsuka-parking.jp').replace(/\/$/, '');
    const fileName = (request.headers.get('x-file-name') || 'parkingweb-auto.csv').slice(0, 200);
    const res = await importParkingWebFile(createAdminClient(), { bytes, fileName, source: 'auto', origin, skipSameFile: true });
    console.log('parkingweb ingest', JSON.stringify({ ...res, problems: res.problems?.length }));
    return Response.json(res, { status: res.error ? 422 : 200 });
  } catch (e) {
    console.error('parkingweb ingest failed', e);
    return Response.json({ error: 'failed', message: e.message }, { status: 500 });
  }
}
