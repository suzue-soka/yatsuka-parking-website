import Link from 'next/link';
import PostcodeInput from '@/components/PostcodeInput';
import { postcodeText } from '@/lib/postcode';
import { notFound } from 'next/navigation';
import { requireAdmin } from '@/lib/admin-guard';
import PageTitle from '@/components/portal/PageTitle';
import SubmitButton from '@/components/SubmitButton';
import ConfirmButton from '@/components/ConfirmButton';
import { getAppLang } from '@/lib/app-lang';
import { amsText, invLabels } from '@/lib/content/ams';
import { askText, plainError } from '@/lib/content/admin-ask';
import { jstDateTime, jstToday, yen } from '@/lib/dates';
import { balanceDueDate } from '@/lib/holidays';
import { canInvoice } from '@/lib/ams-report';
import { PARTS, parkingLine } from '@/lib/driver-invoice';
import InvoiceLines from '@/components/InvoiceLines';
import { setCaseStatus, issueDriverInvoice, cancelDriverInvoice } from '../../actions';

export const dynamic = 'force-dynamic';
export async function generateMetadata() {
  return { title: amsText(await getAppLang()).title, robots: { index: false, follow: false } };
}

const nowrap = { whiteSpace: 'nowrap' };
const STATUSES = ['new', 'contacted', 'invoiced', 'paid', 'closed'];

// One AMS report (unpaid exit or accident): the report, the customer's data from HENNGE, the status, and
// the driver invoice (DR…) — owner, 2026-12-02.
export default async function AmsCase({ params, searchParams }) {
  const { supabase, claims } = await requireAdmin();
  const lang = await getAppLang();
  const A = amsText(lang);
  const { id } = await params;
  const sp = await searchParams;
  const { data: c } = await supabase.from('ams_cases').select('*').eq('id', Number(id)).maybeSingle();
  if (!c) notFound();
  const { data: invoices } = await supabase
    .from('driver_invoices')
    .select('id, invoice_no, status, issued_on, due_on, total_yen')
    .eq('case_id', c.id)
    .order('created_at', { ascending: false });
  const due = balanceDueDate(jstToday());
  const Q = askText(lang);
  const okMsg = sp?.ok === 'issued' ? A.issuedOk(sp.no || '') : sp?.ok === 'cancelled' ? Q.cancelled : sp?.ok ? Q.statusDone(A.status[c.status]) : null;
  const errMsg = sp?.err ? A.errors[sp.err] || plainError(lang, sp.err) : null;
  const noOf = (...st) => (invoices || []).filter((i) => st.includes(i.status)).map((i) => i.invoice_no);
  const live = noOf('issued', 'paid'); // not cancelled
  const F = A.fields;
  const P = A.personFields;
  const row = (k, v, keep) => (
    <tr key={k}>
      <th scope="row" style={{ width: '9em' }}>{k}</th>
      <td style={keep ? nowrap : { whiteSpace: 'pre-wrap' }}>{v ?? '—'}</td>
    </tr>
  );

  return (
    <section className="wrap section app-page pd-page svc-hourly">
      <PageTitle title={A.caseTitle(c.reception_no)} />
      <p><Link className="tap" href="/admin/hourly">{A.back}</Link></p>
      {okMsg && <p className="ok">{okMsg}</p>}
      {errMsg && <p className="alert is-error" role="alert">{errMsg}</p>}

      <div className="card">
        <h2 style={{ marginTop: 0 }}>
          {A.kind[c.kind]}　<span className="small muted">{A.status[c.status]}</span>
        </h2>
        <h3>{A.report}</h3>
        <div className="table-wrap">
          <table className="kv">
            <tbody>
              {row(F.occurred, c.occurred_at ? jstDateTime(c.occurred_at) : null, true)}
              {row(F.completed, c.completed_at ? jstDateTime(c.completed_at) : null, true)}
              {row(F.location, c.location)}
              {row(F.equipment, c.equipment)}
              {row(F.categories, (c.categories || []).join('、'))}
              {row(F.plate, c.plate, true)}
              {row(F.comment, c.comment)}
            </tbody>
          </table>
        </div>

        <h3>{A.person}</h3>
        {!c.personal_fetched_at ? (
          <>
            <p className="small muted">{A.personNone}</p>
            {c.hennge_status === 'pending' && <p className="small">{A.henngePending}</p>}
            {c.hennge_status === 'failed' && <p className="small warn">{A.henngeFailed(c.hennge_attempts, c.hennge_error || '')}</p>}
          </>
        ) : (
          <div className="table-wrap">
            <table className="kv">
              <tbody>
                {row(P.name, c.user_name)}
                {row(P.kana, c.user_kana)}
                {row(P.phone, c.phone ? <a href={`tel:${c.phone}`}>{c.phone}</a> : null, true)}
                {row(P.postal, c.postal_code, true)}
                {row(P.address, c.address)}
                {row(P.entered, c.entered_at, true)}
                {row(P.exited, c.exited_at, true)}
                {row(P.fee, c.parking_fee_yen != null ? `${yen(c.parking_fee_yen)}円` : null, true)}
                {row(P.claim, c.claim_yen != null ? `${yen(c.claim_yen)}円` : null, true)}
              </tbody>
            </table>
          </div>
        )}
        {!canInvoice(c) && (
          <p className="alert" role="alert" style={{ marginBottom: 0 }}>
            {c.phone ? (
              <>
                {A.callFirst} <span style={nowrap}>{c.phone}</span>
              </>
            ) : (
              A.noData
            )}
          </p>
        )}
      </div>

      <div className="card">
        <h2 style={{ marginTop: 0 }}>{A.statusTitle}</h2>
        {STATUSES.filter((s) => s !== c.status).map((s) => (
          <form key={s} action={setCaseStatus} style={{ display: 'inline-block', margin: '0 6px 6px 0' }}>
            <input type="hidden" name="id" value={c.id} />
            <input type="hidden" name="status" value={s} />
            <SubmitButton className="btn btn-line" confirm={s === 'paid' ? Q.casePaid(noOf('issued')) : undefined}>{A.setStatus(A.status[s])}</SubmitButton>
          </form>
        ))}
      </div>

      <div className="card">
        <h2 style={{ marginTop: 0 }}>{A.invoiceTitle}</h2>
        <form action={issueDriverInvoice} className="form" style={{ marginBottom: 0 }}>
          <input type="hidden" name="id" value={c.id} />
          <label htmlFor="name">{A.recipient}</label>
          <input id="name" name="name" defaultValue={c.user_name || ''} required />
          <label htmlFor="honorific">{A.honorific}</label>
          <select id="honorific" name="honorific" defaultValue="様">
            {Object.entries(A.honorifics).map(([v, l]) => (
              <option key={v} value={v}>{l}</option>
            ))}
          </select>
          <label htmlFor="postal">{A.postal}</label>
          <PostcodeInput id="postal" name="postal" className="w-postal" defaultValue={c.postal_code || ''} hint={postcodeText(lang).hint} bad={postcodeText(lang).bad} />
          <label htmlFor="address">{A.address}</label>
          <input id="address" name="address" defaultValue={c.address || ''} />
          {c.kind === 'unpaid' ? (
            <InvoiceLines mode="parking" A={invLabels(lang)} due={due} amount={c.claim_yen ?? ''} sub={parkingLine(0, c.entered_at, c.exited_at).sub} />
          ) : (
            <InvoiceLines mode="parts" A={invLabels(lang)} due={due} parts={PARTS} />
          )}
          <ConfirmButton className="btn btn-primary" message={live.length ? Q.issueAgain(live) : A.issueConfirm}>{A.issue}</ConfirmButton>
        </form>
      </div>

      {(invoices || []).length > 0 && (
        <div className="card">
          <h2 style={{ marginTop: 0 }}>{A.invoices}</h2>
          <div className="table-wrap">
            <table className="adm-table">
              <tbody>
                {invoices.map((i) => (
                  <tr key={i.id}>
                    <td className="num c-a" style={nowrap}>{i.invoice_no}</td>
                    <td className="num small" style={nowrap}>{i.issued_on} → {i.due_on}</td>
                    <td className="right num" style={nowrap}>{yen(i.total_yen)}円</td>
                    <td className="c-s">{A.invStatus[i.status]}</td>
                    <td className="c-x">
                      <a className="btn btn-line" href={`/admin/hourly/invoices/${i.id}/pdf?view=1`} target="_blank" rel="noopener">{A.pdf}</a>
                      {i.status === 'issued' && (
                        <form action={cancelDriverInvoice} style={{ display: 'inline-block', marginLeft: 6 }}>
                          <input type="hidden" name="case" value={c.id} />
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
        </div>
      )}
    </section>
  );
}
