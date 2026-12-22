// Where a shop's invoice emails go (Jose 2026-12-22): one place only. The other address when the shop
// ticked "send invoices to a different email address", otherwise the contact email.
export const invoiceTo = (p) => (p?.invoice_email || '').trim() || (p?.email || '').trim() || null;
