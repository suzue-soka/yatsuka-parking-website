// Receives the visible text of one Park Direct contract page from the office PC job, for a
// 「新着の既契約の切替がありました」 email (owner, 2026-12-10), and applies it (lib/parkdirect-switch.js).
// POST JSON { noticeId, url, text }, "Authorization: Bearer <PARKDIRECT_SYNC_SECRET>".
// When the page cannot be read, the notice keeps the error and the page text and is not offered again
// (so Park Direct is not logged in to every 15 minutes); /admin/monthly shows it as not applied.
import { revalidatePath } from 'next/cache';
import { createAdminClient } from '@/lib/supabase/admin';
import { bearerOk } from '@/lib/bearer';
import { applySwitch } from '@/lib/parkdirect-switch';

export const dynamic = 'force-dynamic';

export async function POST(request) {
  if (!bearerOk(request, 'PARKDIRECT_SYNC_SECRET')) return new Response('Unauthorized', { status: 401 });
  let m;
  try {
    m = await request.json();
  } catch {
    return Response.json({ error: 'json' }, { status: 400 });
  }
  const id = Number(m?.noticeId);
  const text = String(m?.text || '').slice(0, 200000);
  if (!Number.isInteger(id) || id <= 0 || !text) return Response.json({ error: 'fields' }, { status: 400 });

  const db = createAdminClient();
  const { data: notice, error: readErr } = await db.from('parkdirect_notices').select('id, kind, detail_url, synced_at').eq('id', id).maybeSingle();
  if (readErr) return Response.json({ error: 'read', message: readErr.message }, { status: 500 });
  if (!notice || notice.kind !== 'switch') return Response.json({ error: 'notice' }, { status: 404 });
  if (notice.synced_at) return Response.json({ already: true });

  try {
    const r = await applySwitch(db, { text, contractUrl: notice.detail_url });
    console.log('parkdirect switch', JSON.stringify({ notice: id, error: r.error, result: r.result, parsed: r.parsed }));
    if (r.error) {
      await db
        .from('parkdirect_notices')
        .update({ sync_detail: { error: r.error, message: r.message || null, parsed: r.parsed || null, text: text.slice(0, 20000) } })
        .eq('id', id);
      return Response.json(r, { status: 422 });
    }
    await db.from('parkdirect_notices').update({ synced_at: new Date().toISOString(), sync_detail: r.result }).eq('id', id);
    revalidatePath('/admin');
    revalidatePath('/admin/monthly');
    return Response.json(r);
  } catch (e) {
    console.error('parkdirect switch failed', e);
    return Response.json({ error: 'failed', message: e.message }, { status: 500 });
  }
}
