import { requireAdmin } from '@/lib/admin-guard';
import PageTitle from '@/components/portal/PageTitle';
import ConfirmButton from '@/components/ConfirmButton';
import InvoiceLines from '@/components/InvoiceLines';
import TableSearch from '@/components/admin/TableSearch';
import { getAppLang } from '@/lib/app-lang';
import { amsText, invLabels } from '@/lib/content/ams';
import { askText, plainError } from '@/lib/content/admin-ask';
import { jstToday, yen } from '@/lib/dates';
import { balanceDueDate } from '@/lib/holidays';
import { issueGeneralInvoice, cancelGeneralInvoice, markGeneralInvoicePaid } from './actions';

export const dynamic = 'force-dynamic';
export async function generateMetadata() {
  return { title: amsText(await getAppLang()).genTitle, robots: { index: false, follow: false } };
}

const nowrap = { whiteSpace: 'nowrap' };

// Invoices without a category (GN…) — owner, 2026-12-03: same layout as the DR invoice forms.
export default async function GeneralInvoices({ searchParams }) {
  const { supabase, claims } = await requireAdmin();
  const lang = await getAppLang();
  const A = amsText(lang);
  const sp = await searchParams;
  const { data: invoices } = await supabase
    .from('driver_invoices')
    .select('id, invoice_no, status, issued_on, due_on, total_yen, recipient_name')
    .like('invoice_no', 'GN%')
    .order('created_at', { ascending: false })
    .limit(200);
  const okMsg = sp?.ok === 'issued' ? A.issuedOk(sp.no || '') : sp?.ok === 'cancelled' ? askText(lang).cancelled : sp?.ok === 'paid' ? A.invStatus.paid : null;
  const errMsg = sp?.err ? A.errors[sp.err] || plainError(lang, sp.err) : null;

  return (
    <section className="wrap section app-page pd-page">
      <PageTitle title={A.genTitle} />
      {okMsg && <p className="ok">{okMsg}</p>}
      {errMsg && <p className="alert is-error" role="alert">{errMsg}</p>}

      <div className="card">
        <h2 style={{ marginTop: 0 }}>{A.genCreate}</h2>
        <form action={issueGeneralInvoice} className="form" style={{ marginBottom: 0 }}>
          <label htmlFor="name">{A.recipient}</label>
          <input id="name" name="name" required />
          <label htmlFor="honorific">{A.honorific}</label>
          <select id="honorific" name="honorific" defaultValue="様">
            {Object.entries(A.honorifics).map(([v, l]) => (
              <option key={v} value={v}>{l}</option>
            ))}
          </select>
          <label htmlFor="postal">{A.postal}</label>
          <input id="postal" name="postal" inputMode="numeric" autoComplete="postal-code" className="w-postal" />
          <label htmlFor="address">{A.address}</label>
          <input id="address" name="address" />
          <InvoiceLines mode="free" A={invLabels(lang)} due={balanceDueDate(jstToday())} />
          <ConfirmButton className="btn btn-primary" message={A.genIssueConfirm}>{A.issue}</ConfirmButton>
        </form>
      </div>

      <div className="card">
        <h2 style={{ marginTop: 0 }}>{A.invoices}</h2>
        {(invoices || []).length === 0 ? (
          <p className="muted" style={{ marginBottom: 0 }}>{A.genNone}</p>
        ) : (
          <TableSearch>
<div className="table-wrap">
            <table className="adm-table">
              <tbody>
                {invoices.map((i) => (
                  <tr key={i.id}>
                    <td className="num c-a" style={nowrap}>{i.invoice_no}</td>
                    <td>{i.recipient_name}</td>
                    <td className="num small" style={nowrap}>{i.issued_on} → {i.due_on}</td>
                    <td className="right num" style={nowrap}>{yen(i.total_yen)}円</td>
                    <td className="c-s">{A.invStatus[i.status]}</td>
                    <td className="c-x">
                      <a className="btn btn-line" href={`/admin/hourly/invoices/${i.id}/pdf?view=1`} target="_blank" rel="noopener">{A.pdf}</a>
                      {i.status === 'issued' && (
                        <form action={markGeneralInvoicePaid} style={{ display: 'inline-block', marginLeft: 6 }}>
                          <input type="hidden" name="invoice" value={i.id} />
                          <ConfirmButton className="btn btn-line" message={A.markPaidConfirm}>{A.markPaid}</ConfirmButton>
                        </form>
                      )}
                      {i.status === 'issued' && (
                        <form action={cancelGeneralInvoice} style={{ display: 'inline-block', marginLeft: 6 }}>
                          <input type="hidden" name="invoice" value={i.id} />
                          <ConfirmButton className="btn btn-line" message={A.cancelConfirm}>{A.cancel}</ConfirmButton>
                        </form>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
</TableSearch>
        )}
      </div>
    </section>
  );
}
