// The invoice PDF as an email attachment (Jose 2026-12-22), the same file as the portal's PDF download.
// `client` must be able to read the invoice (service role or admin). Server only.
import { invoicePdf } from '@/lib/invoice-pdf';
import { pdfAssets } from '@/lib/pdf/assets';

export async function invoiceAttachment(client, id) {
  const { data: inv, error } = await client
    .from('invoices')
    .select('*, invoice_lines(description, quantity, unit_yen, amount_yen), partners(partner_code, name, billing_name, billing_postal_code, billing_address, postal_code, address)')
    .eq('id', id)
    .single();
  if (error || !inv) throw new Error(`invoice PDF: ${error?.message || 'not found'}`);
  const bytes = await invoicePdf(inv, await pdfAssets(), 'ja', null);
  return { filename: `${inv.invoice_no}.pdf`, content: Buffer.from(bytes), contentType: 'application/pdf' };
}
