import { requireAdmin } from '@/lib/admin-guard';
import PostcodeInput from '@/components/PostcodeInput';
import { postcodeText } from '@/lib/postcode';
import PageTitle from '@/components/portal/PageTitle';
import ConfirmButton from '@/components/ConfirmButton';
import InvoiceLines from '@/components/InvoiceLines';
import TableSearch from '@/components/admin/TableSearch';
import SortableTable from '@/components/SortableTable';
import YearPicker, { yearsFrom } from '@/components/YearPicker';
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
  // One year at a time (owner, 2026-12-21; it used to load only the newest 200).
  const thisYear = Number(jstToday().slice(0, 4));
  const asked = Number(sp?.year);
  const year = Number.isInteger(asked) && asked >= 2000 && asked <= thisYear ? asked : thisYear;
  const [{ data: invoices }, { data: first }] = await Promise.all([
    supabase
      .from('driver_invoices')
      .select('id, invoice_no, status, issued_on, due_on, total_yen, recipient_name')
      .like('invoice_no', 'GN%')
      .gte('issued_on', `${year}-01-01`)
      .lte('issued_on', `${year}-12-31`)
      .order('created_at', { ascending: false }),
    supabase.from('driver_invoices').select('issued_on').like('invoice_no', 'GN%').not('issued_on', 'is', null).order('issued_on').limit(1),
  ]);
  const years = yearsFrom((first || []).map((r) => r.issued_on), thisYear);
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
          <PostcodeInput id="postal" name="postal" className="w-postal" hint={postcodeText(lang).hint} bad={postcodeText(lang).bad} />
          <label htmlFor="address">{A.address}</label>
          <input id="address" name="address" />
          <InvoiceLines mode="free" A={invLabels(lang)} due={balanceDueDate(jstToday())} />
          <ConfirmButton className="btn btn-primary" message={A.genIssueConfirm}>{A.issue}</ConfirmButton>
        </form>
      </div>

      <div className="card">
        <h2 style={{ marginTop: 0 }}>{A.invoices}</h2>
        <YearPicker years={years} year={year} lang={lang} href={(y) => (y === thisYear ? '/admin/invoices' : `/admin/invoices?year=${y}`)} />
        {(invoices || []).length === 0 ? (
          <p className="muted" style={{ marginBottom: 0 }}>{A.genNone}</p>
        ) : (
          <TableSearch count={invoices.length}>
<div className="table-wrap">
            <SortableTable>
            <table className="adm-table">
              <thead>
                <tr>
                  {A.genTh.map((h, i) => (
                    <th key={i} scope="col" className={i === 3 ? 'right' : undefined}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {invoices.map((i) => (
                  <tr key={i.id}>
                    <td className="num c-a" style={nowrap}>{i.invoice_no}</td>
                    <td>{i.recipient_name}</td>
                    <td className="num small" style={nowrap} data-sort={i.issued_on}>{i.issued_on} → {i.due_on}</td>
                    <td className="right num" style={nowrap}>{yen(i.total_yen)}円</td>
                    <td className="c-s nowrap">{A.invStatus[i.status]}</td>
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
            </SortableTable>
          </div>
</TableSearch>
        )}
      </div>
    </section>
  );
}
