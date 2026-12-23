import { Fragment } from 'react';
import Link from 'next/link';
import Switch from '@/components/Switch';
import ConfirmButton from '@/components/ConfirmButton';
import SubmitButton from '@/components/SubmitButton';
import { yen } from '@/lib/dates';
import { flatFee, flatTotal, toMonthInput, termInfo } from '@/lib/flat-fee';
import { saveFlatContract, deleteFlatContract, inviteFlatPartner, confirmFlatReceipt, deleteFlatReceipt } from './flat-actions';
import { jstToday } from '@/lib/dates';
import { plainError } from '@/lib/content/admin-ask';
import HelpTitle from '@/components/HelpTitle';

// Admin: a partner's flat-fee contracts (owner, 2026-12-02), its real use for negotiation, and the
// portal invitation for stores that never applied online.
export default function FlatContractCard({ p, contracts, accounts, rows = [], sp, F, T, D, lang }) {
  const edit = contracts.find((c) => String(c.id) === sp?.flatEdit) || null;
  const Y = (n) => T.yen(yen(n));
  const bySpaces = edit ? edit.spaces != null : false;
  const inline = { marginRight: 6 };
  const form = (
    <form action={saveFlatContract} className="form" style={{ marginTop: 'var(--space-xl)' }} key={edit?.id ?? 'new'}>
      {edit && <h3 style={{ margin: 0 }}>{F.editTitle}</h3>}
      <input type="hidden" name="id" value={p.id} />
      {edit && <input type="hidden" name="contract" value={edit.id} />}
      <label htmlFor="ff_from">{F.from}</label>
      <input id="ff_from" name="from" type="month" required defaultValue={toMonthInput(edit?.from_month)} />
      <label htmlFor="ff_to">{F.to}</label>
      <input id="ff_to" name="to" type="month" defaultValue={toMonthInput(edit?.to_month)} />
      {/* Automatic renewal (owner, 2026-12-16; contract Art. 7-2): on by default for a new contract */}
      <Switch name="auto_renew" defaultChecked={edit ? !!edit.auto_renew : true} yes={D.yes} no={D.no}>{F.autoRenew}</Switch>
      <p className="small muted" style={{ margin: 0 }}>{F.renewHelp}</p>
      <label htmlFor="ff_notice">{F.noticeMonths}</label>
      <input id="ff_notice" name="notice_months" type="number" min={1} max={12} step={1} required defaultValue={edit?.notice_months ?? 3} />
      <label htmlFor="ff_notice_on">{F.endNoticeOn}</label>
      <input id="ff_notice_on" name="end_notice_on" type="date" defaultValue={edit?.end_notice_on ?? ''} />
      <label htmlFor="ff_notice_by">{F.endNoticeBy}</label>
      <select id="ff_notice_by" name="end_notice_by" defaultValue={edit?.end_notice_by ?? ''}>
        <option value="">—</option>
        <option value="suzue">{F.by.suzue}</option>
        <option value="partner">{F.by.partner}</option>
      </select>
      <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
        <legend>{F.kind}</legend>
        <label className="check">
          <input type="radio" name="kind" value="fixed" defaultChecked={!bySpaces} />
          {F.kindFixed}
        </label>
        <label className="check">
          <input type="radio" name="kind" value="spaces" defaultChecked={bySpaces} />
          {F.kindSpaces}
        </label>
      </fieldset>
      <label htmlFor="ff_monthly">{F.monthly}</label>
      <input id="ff_monthly" name="monthly_yen" type="number" min={1} step={1} defaultValue={edit?.monthly_yen ?? ''} />
      <label htmlFor="ff_spaces">{F.spaces}</label>
      <input id="ff_spaces" name="spaces" type="number" min={1} step={1} defaultValue={edit?.spaces ?? ''} />
      <label htmlFor="ff_unit">{F.unit}</label>
      <input id="ff_unit" name="unit_yen" type="number" min={1} step={1} defaultValue={edit?.unit_yen ?? ''} />
      <p className="small muted" style={{ margin: 0 }}>{F.taxNote}</p>
      <Switch name="show_usage" defaultChecked={!!edit?.show_usage} yes={D.yes} no={D.no}>{F.showUsage}</Switch>
      <label htmlFor="ff_note">{F.note}</label>
      <input id="ff_note" name="note" type="text" maxLength={500} defaultValue={edit?.note ?? ''} />
      {edit && <p className="small muted" style={{ margin: 0 }}>{F.changeNote}</p>}
      <div style={{ display: 'flex', gap: 'var(--space-md)', flexWrap: 'wrap' }}>
        <SubmitButton className="btn btn-primary">{edit ? F.update : F.save}</SubmitButton>
        {edit && (
          <Link className="btn btn-line" href={`/admin/partners/${p.id}#flat`}>
            {F.cancelEdit}
          </Link>
        )}
      </div>
    </form>
  );
  return (
    <div className="card" id="flat" style={{ marginBottom: 'var(--space-xl)' }}>
      <HelpTitle help={F.intro} style={{ marginTop: 0 }}>{F.title}</HelpTitle>
      {sp?.flatErr && (
        <p className="alert" role="alert">
          {F.errors[sp.flatErr] || plainError(lang, sp.flatErr)}
        </p>
      )}

      {contracts.length === 0 ? (
        <p className="small">{F.none}</p>
      ) : (
        <div className="table-wrap">
          <table className="adm-table">
            <thead>
              <tr>
                {F.th.map((h, i) => (
                  <th key={i} scope="col" className={i === 1 || i === 2 ? 'right' : undefined}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {contracts.map((c) => (
                <tr key={c.id}>
                  <td className="num c-a" style={{ whiteSpace: 'nowrap' }} data-label={F.th[0]}>
                    {F.period(toMonthInput(c.from_month), toMonthInput(termInfo(c, jstToday()).end))}
                    {/* Automatic renewal (owner, 2026-12-16): current term and notice deadline, or the declared end */}
                    {c.auto_renew && (
                      <div className="small muted" style={{ whiteSpace: 'normal' }}>
                        {c.end_notice_on
                          ? F.endingInfo(toMonthInput(termInfo(c, jstToday()).end), c.end_notice_on, F.by[c.end_notice_by] || c.end_notice_by)
                          : F.renewInfo(toMonthInput(termInfo(c, jstToday()).end), termInfo(c, jstToday()).deadline)}
                      </div>
                    )}
                  </td>
                  <td className="right num" style={{ whiteSpace: 'nowrap' }} data-label={F.th[1]}>
                    {Y(flatFee(c))}
                    {c.spaces != null && <div className="small muted">{F.perSpace(c.spaces, Y(c.unit_yen))}</div>}
                  </td>
                  <td className="right num" style={{ whiteSpace: 'nowrap' }} data-label={F.th[2]}>
                    {Y(flatTotal(c))}
                  </td>
                  <td data-label={F.th[3]}>{c.show_usage ? F.shown : F.hidden}</td>
                  <td className="small" data-label={F.th[4]}>{c.note || ''}</td>
                  <td className="c-x">
                    <Link className="chip" href={`?flatEdit=${c.id}#flat`} style={inline}>
                      {F.edit}
                    </Link>
                    <form action={deleteFlatContract} style={{ display: 'inline' }}>
                      <input type="hidden" name="id" value={p.id} />
                      <input type="hidden" name="contract" value={c.id} />
                      <ConfirmButton className="chip" message={F.removeConfirm}>
                        {F.remove}
                      </ConfirmButton>
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {rows.length > 0 && (
        <>
          <h3 style={{ margin: 'var(--space-xl) 0 var(--space-sm)' }}>{F.monthsTitle}</h3>
          <p className="small muted" style={{ marginTop: 0 }}>{F.monthsIntro}</p>
          <div className="table-wrap">
            <table className="adm-table">
              <thead>
                <tr>
                  {F.mth.slice(0, 5).map((h, i) => (
                    <th key={i} scope="col" className={i >= 1 && i <= 4 ? 'right' : undefined}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const cost = r.usage?.gross_yen ?? 0;
                  const got = r.receipt?.amount_yen ?? null;
                  const nw = { whiteSpace: 'nowrap' };
                  return (
                    <Fragment key={r.month}>
                    <tr>
                      <td className="num c-a" style={nw}>
                        {T.month(r.month.slice(0, 7))}
                      </td>
                      <td className="right num" style={nw} data-label={F.mth[1]}>
                        {Y(cost)}
                        <div className="small muted">{F.count(r.usage?.validation_count ?? 0)}</div>
                      </td>
                      <td className="right num" style={nw} data-label={F.mth[2]}>
                        {Y(flatTotal(r.contract))}
                      </td>
                      <td className="right num" style={nw} data-label={F.mth[3]}>
                        {got == null ? F.notConfirmed : Y(got)}
                        {r.receipt && <div className="small muted">{r.receipt.received_on}</div>}
                      </td>
                      <td className={`right num ${got != null && got - cost < 0 ? 'warn' : ''}`} style={nw} data-label={F.mth[4]}>
                        {got == null ? '—' : Y(got - cost)}
                      </td>
                    </tr>
                    <tr className="row-form">
                      <td className="c-x" colSpan={5}>
                        <form action={confirmFlatReceipt} className="flat-pay">
                          <input type="hidden" name="id" value={p.id} />
                          <input type="hidden" name="month" value={r.month} />
                          <input name="received_on" type="date" aria-label={F.receivedOn} required max={jstToday()} defaultValue={r.receipt?.received_on || jstToday()} />
                          <input name="amount" type="number" aria-label={F.amount} min={1} step={1} required defaultValue={got ?? flatTotal(r.contract)} />
                          <SubmitButton className="btn btn-line">{r.receipt ? F.correct : F.confirm}</SubmitButton>
                        </form>
                        {r.receipt && (
                          <form action={deleteFlatReceipt}>
                            <input type="hidden" name="id" value={p.id} />
                            <input type="hidden" name="receipt" value={r.receipt.id} />
                            <ConfirmButton className="chip" message={F.undoConfirm}>
                              {F.undo}
                            </ConfirmButton>
                          </form>
                        )}
                      </td>
                    </tr>
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* Add form closed behind a button (owner, 2026-12-23); the Edit link still opens the form as before */}
      {edit ? form : (
        <details className="flat-add">
          <summary className="btn btn-line">{F.addTitle}</summary>
          {form}
        </details>
      )}

      {contracts.length > 0 && (
        <form action={inviteFlatPartner} className="form" style={{ marginTop: 'var(--space-xl)', marginBottom: 0 }}>
          <h3 style={{ margin: 0 }}>{F.portalTitle}</h3>
          <input type="hidden" name="id" value={p.id} />
          <p className="small muted" style={{ margin: 0 }}>
            {accounts > 0 ? F.portalHas(accounts) : F.portalNone}
          </p>
          <label htmlFor="ff_email">{F.email}</label>
          <input id="ff_email" name="email" type="email" required maxLength={200} defaultValue={p.email || ''} />
          <ConfirmButton className="btn btn-line" message={F.inviteConfirm}>
            {F.invite}
          </ConfirmButton>
        </form>
      )}
    </div>
  );
}
