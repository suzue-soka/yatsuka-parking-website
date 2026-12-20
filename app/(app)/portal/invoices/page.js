import YearPicker, { yearsFrom, pickYear } from '@/components/YearPicker';
import SortableTable from '@/components/SortableTable';
import { jstToday, yen } from '@/lib/dates';
import { getAppLang } from '@/lib/app-lang';
import { requirePartner } from '@/lib/portal-guard';
import { portalDash } from '@/lib/content/portal-dash';
import { invoiceState } from '@/lib/portal-analytics';
import InvoiceTable from '@/components/portal/InvoiceTable';
import { flatText } from '@/lib/content/flat-fee';
import { flatShop } from '@/lib/flat-fee';

export async function generateMetadata() {
  return { title: portalDash(await getAppLang()).invoicePage.title, robots: { index: false, follow: false } };
}
export const dynamic = 'force-dynamic';

// Invoices & payments (owner, 2026-12-10): every invoice with the status filter, and the payment history.
// One year at a time, current year first (owner, 2026-12-21): the lists grow by about 12 rows a year.
export default async function Invoices({ searchParams }) {
  const sp = await searchParams;
  const { supabase, partner: me, T, O, lang } = await requirePartner('/portal/invoices');
  if (!me) return <p className="section app-page">{T.portal.noPartner}</p>;
  const L = portalDash(lang);
  const B = O.billing;
  const today = jstToday();
  const [{ data: invoices }, { data: payments }, { data: flatContracts }] = await Promise.all([
    supabase.from('invoices').select('id, invoice_no, kind, period_month, status, total_yen, due_on, issued_on').order('created_at', { ascending: false }),
    supabase.from('payments').select('id, paid_on, method, amount_yen, invoices(invoice_no)').order('paid_on', { ascending: false }),
    supabase.from('flat_fee_contracts').select('*').order('from_month'),
  ]);
  // A flat-fee shop gets no invoice: say so instead of "no invoices yet" (audit P12)
  const noInvoices = !(invoices || []).length && !(payments || []).length && flatShop(flatContracts, today);
  const thisYear = Number(today.slice(0, 4));
  const invYear = (i) => i.issued_on || i.due_on;
  const years = yearsFrom([...(invoices || []).map(invYear), ...(payments || []).map((x) => x.paid_on)], thisYear);
  const year = pickYear(sp?.year, years, thisYear);
  const inYear = (d) => Number(String(d || '').slice(0, 4)) === year;
  const yearInvoices = (invoices || []).filter((i) => inYear(invYear(i)));
  const yearPayments = (payments || []).filter((x) => inYear(x.paid_on));
  const rows = yearInvoices.map((i) => ({
    id: i.id,
    no: i.invoice_no,
    issued: i.issued_on,
    desc: `${B.kinds[i.kind] || i.kind}${i.kind === 'monthly' && i.period_month ? `・${L.invoices.period(i.period_month.slice(0, 7))}` : ''}`,
    state: invoiceState(i, today),
    amountText: T.yen(yen(i.total_yen)),
    due: i.kind !== 'cancellation' && ['unpaid', 'overdue'].includes(invoiceState(i, today)) && i.due_on ? T.portal.due(i.due_on) : null,
  }));
  return (
    <section className="section app-page pd-page">
      <h1 className="pd-page-title">{L.invoicePage.title}</h1>
      {noInvoices ? (
        <div className="pd-card">
          <p className="pd-empty">{flatText(lang).portal.billing[0]}</p>
        </div>
      ) : (
        <>
      <YearPicker years={years} year={year} lang={lang} href={(y) => (y === thisYear ? '/portal/invoices' : `/portal/invoices?year=${y}`)} />
      <InvoiceTable rows={rows} lang={lang} title={B.invoicesTitle} />
      <div className="pd-card" style={{ marginTop: 'var(--space-xl)' }}>
        <div className="pd-card-head">
          <h2>{B.paymentsTitle}</h2>
        </div>
        <div className="table-wrap">
          <SortableTable>
            <table className="pd-table pd-pay">
              <thead>
                <tr>
                  {B.pth.map((h, i) => (
                    <th key={h} scope="col" className={i === 3 ? 'right' : undefined}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {yearPayments.length === 0 && (
                  <tr>
                    <td colSpan={4} className="muted">{B.noPayments}</td>
                  </tr>
                )}
                {yearPayments.map((x) => (
                  <tr key={x.id}>
                    <td className="num nowrap i-date">{x.paid_on}</td>
                    <td className="num nowrap i-no">{x.invoices?.invoice_no}</td>
                    <td className="i-how">{B.methods[x.method]}</td>
                    <td className="right num nowrap i-yen">{T.yen(yen(x.amount_yen))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </SortableTable>
        </div>
      </div>
        </>
      )}
    </section>
  );
}
