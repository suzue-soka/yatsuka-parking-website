import { createClient, getClaims } from '@/lib/supabase/server';
import { driverInvoicePdf } from '@/lib/driver-invoice-pdf';
import { pdfAssets, pdfResponse } from '@/lib/pdf/assets';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// PDF of a driver invoice (DR…). Admins only (database rules); sign-in and 2-step verification apply.
export async function GET(request, { params }) {
  const supabase = await createClient();
  const claims = await getClaims(supabase);
  const { id } = await params;
  if (!claims) return Response.redirect(new URL('/login?next=/admin/hourly', request.url), 303);
  if (claims.aal !== 'aal2') return Response.redirect(new URL('/login/mfa?next=/admin/hourly', request.url), 303);
  const { data: inv } = await supabase.from('driver_invoices').select('*').eq('id', id).maybeSingle();
  if (!inv) return new Response('Not found', { status: 404 });
  const view = new URL(request.url).searchParams.get('view');
  return pdfResponse(await driverInvoicePdf(inv, await pdfAssets()), `${inv.invoice_no}.pdf`, view ? 'inline' : 'attachment');
}
