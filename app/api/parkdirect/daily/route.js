// The office PC's daily Park Direct check (owner, 2026-12-23 "+++", 06:00 JST), and its full read whenever a
// contract or cancellation email is pending. lib/parkdirect-daily.js does the work.
// POST JSON, "Authorization: Bearer <PARKDIRECT_SYNC_SECRET>":
//   { ok: true, kind: 'daily' | 'notice' | 'request', fileName, csvBase64, active: { shownTotal, rows }, noticeIds }
//   { ok: false, kind, stage, error }  (the PC could not finish: recorded and emailed to admin@)
import { revalidatePath } from 'next/cache';
import { createAdminClient } from '@/lib/supabase/admin';
import { bearerOk } from '@/lib/bearer';
import { decodeReport } from '@/lib/parkingweb';
import { runDaily } from '@/lib/parkdirect-daily';
import { sendFailureNotice } from '@/lib/parkdirect-fault-mail';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;
const KINDS = ['daily', 'notice', 'request'];

async function fail(db, { kind, stage, error, shownTotal = null, readTotal = null }) {
  await db.from('parkdirect_runs').insert({ kind, ok: false, stage, error: String(error || '').slice(0, 1000), shown_total: shownTotal, read_total: readTotal });
  try {
    await sendFailureNotice({ stage, error });
  } catch (e) {
    console.error('parkdirect daily: failure notice not sent', e);
  }
}

export async function POST(request) {
  if (!bearerOk(request, 'PARKDIRECT_SYNC_SECRET')) return new Response('Unauthorized', { status: 401 });
  let m;
  try {
    m = await request.json();
  } catch {
    return Response.json({ error: 'json' }, { status: 400 });
  }
  const kind = KINDS.includes(m?.kind) ? m.kind : 'daily';
  const db = createAdminClient();

  if (m?.ok === false) {
    await fail(db, { kind, stage: String(m.stage || 'pc').slice(0, 20), error: m.error });
    return Response.json({ recorded: true });
  }

  const bytes = Buffer.from(String(m?.csvBase64 || ''), 'base64');
  if (!bytes.length || bytes.length > 4 * 1024 * 1024) return Response.json({ error: 'file' }, { status: 400 });
  const ids = (Array.isArray(m?.noticeIds) ? m.noticeIds : []).map(Number).filter((n) => Number.isInteger(n) && n > 0);

  try {
    const r = await runDaily(db, {
      kind,
      csvText: decodeReport(bytes),
      fileName: String(m?.fileName || '').slice(0, 200),
      active: m?.active,
    });
    console.log('parkdirect daily', JSON.stringify({ kind, error: r.error, run: r.run, dry: r.dry }));
    if (r.error) {
      await fail(db, { kind, stage: r.stage, error: `${r.error}: ${r.message || ''}`, shownTotal: Number(m?.active?.shownTotal) || null, readTotal: m?.active?.rows?.length ?? null });
      return Response.json(r, { status: 422 });
    }
    revalidatePath('/admin');
    revalidatePath('/admin/monthly');
    // The notices are answered only by a run that changed the list; a trial run leaves them for the next one.
    if (ids.length && !r.dry) {
      await db.from('parkdirect_notices').update({ synced_at: new Date().toISOString(), sync_detail: { run: r.run } }).in('id', ids).is('synced_at', null);
    }
    return Response.json({ run: r.run, dry: r.dry, listed: r.result.listed, added: r.result.added.length, updated: r.result.updated.length, faults: r.result.faults.length });
  } catch (e) {
    console.error('parkdirect daily failed', e);
    await fail(db, { kind, stage: 'site', error: e.message });
    return Response.json({ error: 'failed', message: e.message }, { status: 500 });
  }
}
