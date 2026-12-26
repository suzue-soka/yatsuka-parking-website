import { createClient, getClaims } from '@/lib/supabase/server';
import { loanerReceiptPdf } from '@/lib/loaner-receipt-pdf';
import { pdfAssets, pdfResponse } from '@/lib/pdf/assets';
import { buttonsToCover, valueKey } from '@/lib/loaner-order';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const BASE = '/admin/partners/loaners';

// 代替機 貸出・返却確認書 of one loan (owner, 2026-12-22). Admins only (database rules); sign-in and 2-step verification apply.
export async function GET(request, { params }) {
  const supabase = await createClient();
  const claims = await getClaims(supabase);
  const { id } = await params;
  if (!claims) return Response.redirect(new URL(`/login?next=${BASE}`, request.url), 303);
  if (claims.aal !== 'aal2') return Response.redirect(new URL(`/login/mfa?next=${BASE}`, request.url), 303);
  const { data: loan } = await supabase.from('machine_loans').select('doc_no, lent_on, store_no, partner_id').eq('id', id).maybeSingle();
  if (!loan?.doc_no) return new Response('Not found', { status: 404 });
  const [{ data: m }, { data: p }, { data: buttons }] = await Promise.all([
    supabase.from('loaner_machines').select('store_no, store_no2, model, serial_no, button1_yen, button2_yen, button1_full, button2_full').eq('store_no', loan.store_no).maybeSingle(),
    supabase.from('partners').select('name, partner_code').eq('id', loan.partner_id).maybeSingle(),
    supabase.from('store_numbers').select('value, valid_from, valid_to').eq('partner_id', loan.partner_id),
  ]);
  // The shop's values on the lending day; a loaner button with another value is covered (owner, 2026-12-26)
  const shopValues = (buttons || [])
    .filter((b) => (!b.valid_from || b.valid_from <= loan.lent_on) && (!b.valid_to || b.valid_to > loan.lent_on))
    .map((b) => valueKey(b.value))
    .filter(Boolean);
  const coverNotice = !!m && buttonsToCover(shopValues, [m]).length > 0;
  const bytes = await loanerReceiptPdf(
    { doc_no: loan.doc_no, lent_on: loan.lent_on, shop_name: p?.name || '', partner_code: p?.partner_code || '', model: m?.model, serial_no: m?.serial_no, coverNotice },
    await pdfAssets()
  );
  return pdfResponse(bytes, `${loan.doc_no}.pdf`, 'inline');
}
