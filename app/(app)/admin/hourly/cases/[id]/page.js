import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireAdmin } from '@/lib/admin-guard';
import PortalHeader from '@/components/PortalHeader';
import SubmitButton from '@/components/SubmitButton';
import ConfirmButton from '@/components/ConfirmButton';
import { getAppLang } from '@/lib/app-lang';
import { amsText } from '@/lib/content/ams';
import { adminLinks } from '@/lib/admin-links';
import { jstDateTime, jstToday, yen } from '@/lib/dates';
import { balanceDueDate } from '@/lib/holidays';
import { canInvoice } from '@/lib/ams-report';
import { PARTS } from '@/lib/driver-invoice';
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
  const okMsg = sp?.ok === 'issued' ? A.issuedOk(sp.no || '') : sp?.ok ? A.status[c.status] : null;
  const errMsg = sp?.err ? A.errors[sp.err] || A.errors.save(sp.err) : null;
  const F = A.fields;
  const P = A.personFields;
  const row = (k, v, keep) => (
    <tr key={k}>
      <th scope="row" style={{ width: '9em' }}>{k}</th>
      <td style={keep ? nowrap : { whiteSpace: 'pre-wrap' }}>{v ?? '—'}</td>
    </tr>
  );

  return (
    <section className="wrap section">
      <PortalHeader title={A.caseTitle(c.reception_no)} email={claims.email} links={adminLinks(lang)} />
      <p><Link href="/admin/hourly">{A.back}</Link></p>
      {okMsg && <p className="ok">{okMsg}</p>}
      {errMsg && <p className="alert" role="alert">{errMsg}</p>}

      <div className="card" style={{ marginBottom: 16 }}>
        <h2 style={{ marginTop: 0, fontSize: 20 }}>
          {A.kind[c.kind]}　<span className="small muted">{A.status[c.status]}</span>
        </h2>
        <h3 style={{ fontSize: 16 }}>{A.report}</h3>
        <div className="table-wrap">
          <table>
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

        <h3 style={{ fontSize: 16 }}>{A.person}</h3>
        {!c.personal_fetched_at ? (
          <>
            <p className="small muted">{A.personNone}</p>
            {c.hennge_status === 'pending' && <p className="small">{A.henngePending}</p>}
            {c.hennge_status === 'failed' && <p className="small warn">{A.henngeFailed(c.hennge_attempts, c.hennge_error || '')}</p>}
          </>
        ) : (
          <div className="table-wrap">
            <table>
              <tbody>
                {row(P.name, c.user_name)}
                {row(P.kana, c.user_kana)}
                {row(P.phone, c.phone, true)}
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

      <div className="card" style={{ marginBottom: 16 }}>
        <h2 style={{ marginTop: 0, fontSize: 20 }}>{A.statusTitle}</h2>
        {STATUSES.filter((s) => s !== c.status).map((s) => (
          <form key={s} action={setCaseStatus} style={{ display: 'inline-block', margin: '0 6px 6px 0' }}>
            <input type="hidden" name="id" value={c.id} />
            <input type="hidden" name="status" value={s} />
            <SubmitButton className="btn btn-line">{A.setStatus(A.status[s])}</SubmitButton>
          </form>
        ))}
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <h2 style={{ marginTop: 0, fontSize: 20 }}>{A.invoiceTitle}</h2>
        <form action={issueDriverInvoice} className="form" style={{ marginBottom: 0 }}>
          <input type="hidden" name="id" value={c.id} />
          <label htmlFor="name">{A.recipient}</label>
          <input id="name" name="name" defaultValue={c.user_name || ''} required />
          <label htmlFor="postal">{A.postal}</label>
          <input id="postal" name="postal" defaultValue={c.postal_code || ''} inputMode="numeric" />
          <label htmlFor="address">{A.address}</label>
          <input id="address" name="address" defaultValue={c.address || ''} />
          {c.kind === 'unpaid' ? (
            <>
              <label htmlFor="amount">{A.parkingAmount}</label>
              <input id="amount" name="amount" inputMode="numeric" defaultValue={c.claim_yen ?? ''} required />
              <p className="small muted">{A.taxNoteIn}</p>
            </>
          ) : (
            <fieldset style={{ border: 0, padding: 0 }}>
              <legend>{A.parts}</legend>
              {PARTS.map((p) => (
                <div key={p.key} style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', margin: '6px 0' }}>
                  <input
                    id={`part_${p.key}`}
                    name={`part_${p.key}`}
                    type="number"
                    min="0"
                    max="20"
                    step="1"
                    defaultValue="0"
                    style={{ width: '5em' }}
                  />
                  <label htmlFor={`part_${p.key}`} style={{ margin: 0 }}>
                    {p.description}　<span className="small muted" style={nowrap}>{A.priceEx(yen(p.unit_yen))}</span>
                  </label>
                </div>
              ))}
              <p className="small muted">{A.taxNoteEx}</p>
            </fieldset>
          )}
          <p className="small">{A.dueRule(due)}</p>
          <ConfirmButton className="btn btn-primary" message={A.issueConfirm}>{A.issue}</ConfirmButton>
        </form>
      </div>

      {(invoices || []).length > 0 && (
        <div className="card">
          <h2 style={{ marginTop: 0, fontSize: 20 }}>{A.invoices}</h2>
          <div className="table-wrap">
            <table>
              <tbody>
                {invoices.map((i) => (
                  <tr key={i.id}>
                    <td className="num" style={nowrap}>{i.invoice_no}</td>
                    <td className="num small" style={nowrap}>{i.issued_on} → {i.due_on}</td>
                    <td className="right num" style={nowrap}>{yen(i.total_yen)}円</td>
                    <td>{A.invStatus[i.status]}</td>
                    <td style={nowrap}>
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
