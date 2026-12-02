import Link from 'next/link';
import ConfirmButton from '@/components/ConfirmButton';
import SubmitButton from '@/components/SubmitButton';
import { yen } from '@/lib/dates';
import { flatFee, flatTotal, toMonthInput } from '@/lib/flat-fee';
import { saveFlatContract, deleteFlatContract, inviteFlatPartner } from './flat-actions';

// Admin: a partner's flat-fee contracts (owner, 2026-12-02), its real use for negotiation, and the
// portal invitation for stores that never applied online.
export default function FlatContractCard({ p, contracts, accounts, usage, monthLabel, sp, F, T }) {
  const edit = contracts.find((c) => String(c.id) === sp?.flatEdit) || null;
  const Y = (n) => T.yen(yen(n));
  const bySpaces = edit ? edit.spaces != null : false;
  const inline = { marginRight: 6 };
  return (
    <div className="card" id="flat" style={{ marginBottom: 16 }}>
      <h2 style={{ marginTop: 0, fontSize: 20 }}>{F.title}</h2>
      <p className="small muted">{F.intro}</p>
      {sp?.flatErr && (
        <p className="alert" role="alert">
          {F.errors[sp.flatErr] || sp.flatErr}
        </p>
      )}

      {contracts.length === 0 ? (
        <p className="small">{F.none}</p>
      ) : (
        <div className="table-wrap">
          <table>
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
                  <td className="num" style={{ whiteSpace: 'nowrap' }}>
                    {F.period(toMonthInput(c.from_month), toMonthInput(c.to_month))}
                  </td>
                  <td className="right num" style={{ whiteSpace: 'nowrap' }}>
                    {Y(flatFee(c))}
                    {c.spaces != null && <div className="small muted">{F.perSpace(c.spaces, Y(c.unit_yen))}</div>}
                  </td>
                  <td className="right num" style={{ whiteSpace: 'nowrap' }}>
                    {Y(flatTotal(c))}
                  </td>
                  <td>{c.show_usage ? F.shown : F.hidden}</td>
                  <td className="small">{c.note || ''}</td>
                  <td style={{ whiteSpace: 'nowrap' }}>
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

      {usage && (
        <p className="small" style={{ marginTop: 12 }}>
          <strong>{F.usageTitle(monthLabel)}</strong>：
          {F.usage(usage.validation_count, Y(usage.gross_yen)).map((x, i) => (
            <span key={i} style={{ whiteSpace: 'nowrap' }}>
              {i > 0 ? '・' : ''}
              {x}
            </span>
          ))}
        </p>
      )}

      <form action={saveFlatContract} className="form" style={{ marginTop: 16 }} key={edit?.id ?? 'new'}>
        <h3 style={{ margin: 0, fontSize: 17 }}>{edit ? F.editTitle : F.addTitle}</h3>
        <input type="hidden" name="id" value={p.id} />
        {edit && <input type="hidden" name="contract" value={edit.id} />}
        <label htmlFor="ff_from">{F.from}</label>
        <input id="ff_from" name="from" type="month" required defaultValue={toMonthInput(edit?.from_month)} />
        <label htmlFor="ff_to">{F.to}</label>
        <input id="ff_to" name="to" type="month" defaultValue={toMonthInput(edit?.to_month)} />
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
        <label className="check">
          <input type="checkbox" name="show_usage" defaultChecked={!!edit?.show_usage} />
          {F.showUsage}
        </label>
        <label htmlFor="ff_note">{F.note}</label>
        <input id="ff_note" name="note" type="text" maxLength={500} defaultValue={edit?.note ?? ''} />
        {edit && <p className="small muted" style={{ margin: 0 }}>{F.changeNote}</p>}
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <SubmitButton className="btn btn-primary">{edit ? F.update : F.save}</SubmitButton>
          {edit && (
            <Link className="btn btn-line" href={`/admin/partners/${p.id}#flat`}>
              {F.cancelEdit}
            </Link>
          )}
        </div>
      </form>

      {contracts.length > 0 && (
        <form action={inviteFlatPartner} className="form" style={{ marginTop: 16, marginBottom: 0 }}>
          <h3 style={{ margin: 0, fontSize: 17 }}>{F.portalTitle}</h3>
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
