import { yen, jstToday } from '@/lib/dates';
import { flatFee, flatTotal, toMonthInput, effectiveTo } from '@/lib/flat-fee';

// The partner's flat-fee contract (owner, 2026-12-02): spaces, amount and period; with `billing`, how it is invoiced.
export default function FlatContractView({ c, F, T, billing = false, receipts = null }) {
  const Y = (n) => T.yen(yen(n));
  const today = jstToday();
  // Last month after automatic renewals (owner, 2026-12-16)
  const end = effectiveTo(c, today);
  const renews = c.auto_renew && !c.end_notice_on;
  // Before the contract starts the first line says "will be paid"
  const billingLines = c.from_month > today ? [F.billingUpcoming, ...F.billing.slice(1)] : F.billing;
  const rows = [
    [F.kind, F.kindValue],
    [F.period, `${F.periodValue(toMonthInput(c.from_month).replace('-', '/'), end ? toMonthInput(end).replace('-', '/') : null)}${renews ? F.renews : ''}`],
    ...(c.spaces != null ? [[F.spaces, F.spacesValue(c.spaces)], [F.unit, Y(c.unit_yen)]] : []),
    [F.monthly, Y(flatFee(c))],
    [F.total, Y(flatTotal(c))],
  ];
  return (
    <div className="card" style={{ marginBottom: 16 }}>
      <h2 style={{ marginTop: 0, fontSize: 20 }}>{F.title}</h2>
      <table className="kv">
        <tbody>
          {rows.map(([k, v]) => (
            <tr key={k}>
              <th scope="row">{k}</th>
              <td className="num" style={{ whiteSpace: 'nowrap' }}>
                {v}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {billing && (
        <ul>
          {billingLines.map((x) => (
            <li key={x}>{x}</li>
          ))}
        </ul>
      )}
      {receipts && (
        <>
          <h3 style={{ fontSize: 17, marginBottom: 4 }}>{F.receiptsTitle}</h3>
          {receipts.length === 0 ? (
            <p className="small muted">{F.receiptsNone}</p>
          ) : (
            <div className="table-wrap">
              <table className="flat-receipts">
                <thead>
                  <tr>
                    {F.receiptsTh.map((h, i) => (
                      <th key={h} scope="col" className={i === 2 ? 'right' : undefined}>
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {receipts.map((r) => (
                    <tr key={r.id}>
                      <td className="num" style={{ whiteSpace: 'nowrap' }}>
                        {T.month(r.period_month.slice(0, 7))}
                      </td>
                      <td className="num" style={{ whiteSpace: 'nowrap' }}>
                        {r.received_on}
                      </td>
                      <td className="right num" style={{ whiteSpace: 'nowrap' }}>
                        {Y(r.amount_yen)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}
