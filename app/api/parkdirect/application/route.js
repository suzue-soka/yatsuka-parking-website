// A Park Direct application read by the office PC from its application page (detail_application), into list 1 of
// /admin/monthly (owner, 2026-12-21). The page shows length × width and Park Direct's own size result
// (収容可能, judged on its 大型車・SUV category; our own 5.2 m × 2.0 m limits decide when both sizes are there);
// it has no height or vehicle weight. Sent again when the application changes (e.g. the guarantee check
// is approved); the row is matched by its 申込番号.
// POST JSON { appNo, status, space, name, kana, vehicle, plate, lengthMm, widthMm, fit, postal, address, phone },
// "Authorization: Bearer <PARKDIRECT_SYNC_SECRET>".
import { revalidatePath } from 'next/cache';
import { createAdminClient } from '@/lib/supabase/admin';
import { bearerOk } from '@/lib/bearer';
import { parsePlate } from '@/lib/monthly-cars';
import { autoApprove } from '@/lib/monthly-requests';

export const dynamic = 'force-dynamic';

const str = (v, max) => String(v ?? '').normalize('NFKC').replace(/\s+/g, ' ').trim().slice(0, max) || null;
const mm = (v) => {
  const n = Number(String(v ?? '').replace(/[,，\s]/g, ''));
  return Number.isInteger(n) && n > 0 && n < 20000 ? n : null;
};

export async function POST(request) {
  if (!bearerOk(request, 'PARKDIRECT_SYNC_SECRET')) return new Response('Unauthorized', { status: 401 });
  let m;
  try {
    m = await request.json();
  } catch {
    return Response.json({ error: 'json' }, { status: 400 });
  }
  const appNo = str(m?.appNo, 40);
  if (!appNo) return Response.json({ error: 'fields' }, { status: 400 });
  const plate = parsePlate(m?.plate || '');
  const row = {
    source: 'parkdirect',
    kind: 'new',
    external_ref: `PD ${appNo}`,
    pd_status: str(m?.status, 80),
    pd_fit: str(m?.fit, 40),
    customer_name: str(m?.name, 80),
    customer_kana: str(m?.kana, 80),
    space_no: str(m?.space, 10),
    vehicle: str(m?.vehicle, 80),
    plate_office: plate?.office || null,
    plate_class: plate?.cls || null,
    plate_kana: plate?.kana || null,
    plate_number: plate?.number || null,
    length_mm: mm(m?.lengthMm),
    width_mm: mm(m?.widthMm),
    postal_code: str(m?.postal, 10),
    address: str(m?.address, 160),
    phone: str(m?.phone, 20),
    updated_at: new Date().toISOString(),
  };

  const db = createAdminClient();
  const { data: old } = await db.from('monthly_requests').select('id, state').eq('external_ref', row.external_ref).maybeSingle();
  // An application already approved, sent or closed is not changed again.
  if (old && old.state !== 'open') return Response.json({ id: old.id, state: old.state, unchanged: true });
  const q = old ? db.from('monthly_requests').update(row).eq('id', old.id) : db.from('monthly_requests').insert(row);
  const { data, error } = await q.select('id').single();
  if (error) return Response.json({ error: 'save', message: error.message }, { status: 500 });
  const auto = await autoApprove(db, data.id);
  revalidatePath('/admin/monthly');
  return Response.json({ id: data.id, approval: auto });
}
