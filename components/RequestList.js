import StatusBadge from '@/components/StatusBadge';
import SortableTable from '@/components/SortableTable';

// List of requests with name, date and state (owner, 2026-12-07): a table on a computer, one compact
// card per request on a phone. `rows`: { key, name, by?, date, status, statusLabel, note? }.
export default function RequestList({ title, head, rows, none }) {
  const withBy = rows.some((r) => r.by);
  return (
    <div className="panel req-list" style={{ marginTop: 16 }}>
      <h2 className="panel-bar">{title}</h2>
      <div className="panel-body">
        {rows.length === 0 ? (
          <p className="muted" style={{ margin: 0 }}>
            {none}
          </p>
        ) : (
          <SortableTable><table>
            <thead>
              <tr>
                <th scope="col">{head.name}</th>
                {withBy && <th scope="col">{head.by}</th>}
                <th scope="col">{head.date}</th>
                <th scope="col">{head.status}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.key}>
                  <td data-label={head.name}>
                    {r.href ? <a href={r.href}>{r.name}</a> : r.name}
                    {r.note && <span className="small muted req-note">{r.note}</span>}
                  </td>
                  {withBy && <td data-label={head.by}>{r.by}</td>}
                  <td data-label={head.date} className="num" style={{ whiteSpace: 'nowrap' }}>
                    {r.date}
                  </td>
                  <td data-label={head.status}>
                    <StatusBadge status={r.status} label={r.statusLabel} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table></SortableTable>
        )}
      </div>
    </div>
  );
}
