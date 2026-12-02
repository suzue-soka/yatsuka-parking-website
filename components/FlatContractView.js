import { yen } from '@/lib/dates';
import { flatFee, flatTotal, toMonthInput } from '@/lib/flat-fee';

// The partner's flat-fee contract (owner, 2026-12-02): spaces, amount and period; with `billing`, how it is invoiced.
export default function FlatContractView({ c, F, T, billing = false }) {
  const Y = (n) => T.yen(yen(n));
  const rows = [
    [F.kind, F.kindValue],
    [F.period, F.periodValue(toMonthInput(c.from_month).replace('-', '/'), c.to_month ? toMonthInput(c.to_month).replace('-', '/') : null)],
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
          {F.billing.map((x) => (
            <li key={x}>{x}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
