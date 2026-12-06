// Park Direct 送金明細 (monthly transfer detail) for the admin revenue figures (owner, 2026-12-06).
// "Authorization: Bearer <PARKDIRECT_SYNC_SECRET>" on both.
// GET  → { have: ['2026-11'], wanted: ['2026-10'] }: months stored, and months whose file should
//        exist at Park Direct (issued on the last day of the month) but is not stored yet.
// POST → body = the .xlsx as downloaded, optional "X-File-Name". Stores or replaces that month.
import { createAdminClient } from '@/lib/supabase/admin';
import { bearerOk } from '@/lib/bearer';
import { readXlsx } from '@/lib/xlsx-read';
import { parseRemittance, wantedMonths } from '@/lib/parkdirect-remittance';
import { todayJst } from '@/lib/parkdirect-customers';

export const dynamic = 'force-dynamic';
const MAX_BYTES = 2 * 1024 * 1024;

export async function GET(request) {
  if (!bearerOk(request, 'PARKDIRECT_SYNC_SECRET')) return new Response('Unauthorized', { status: 401 });
  const { data, error } = await createAdminClient().from('parkdirect_remittances').select('month').order('month');
  if (error) return Response.json({ error: 'read', message: error.message }, { status: 500 });
  const have = (data || []).map((r) => r.month);
  return Response.json({ have, wanted: wantedMonths(have, todayJst()) });
}

export async function POST(request) {
  if (!bearerOk(request, 'PARKDIRECT_SYNC_SECRET')) return new Response('Unauthorized', { status: 401 });
  const bytes = Buffer.from(await request.arrayBuffer());
  if (!bytes.length) return Response.json({ error: 'empty' }, { status: 400 });
  if (bytes.length > MAX_BYTES) return Response.json({ error: 'tooBig' }, { status: 413 });
  let fileName = null;
  try {
    fileName = decodeURIComponent(request.headers.get('x-file-name') || '').slice(0, 200) || null;
  } catch {}
  let r;
  try {
    r = parseRemittance(readXlsx(bytes));
  } catch (e) {
    return Response.json({ error: 'file', message: e.message }, { status: 422 });
  }
  if (r.error) return Response.json(r, { status: 422 });
  const { error } = await createAdminClient().from('parkdirect_remittances').upsert({
    month: r.month,
    issued_on: r.issuedOn,
    transfer_on: r.transferOn,
    total_yen: r.total,
    items: r.items,
    contract_rows: r.rows,
    file_name: fileName,
    imported_at: new Date().toISOString(),
  });
  console.log('parkdirect remittance', JSON.stringify({ month: r.month, total: r.total, rows: r.rows.length, error: error?.message }));
  if (error) return Response.json({ error: 'save', message: error.message }, { status: 500 });
  return Response.json({ month: r.month, total: r.total, rows: r.rows.length });
}
