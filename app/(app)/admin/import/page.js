import { requireAdmin } from '@/lib/admin-guard';
import PageTitle from '@/components/portal/PageTitle';
import SortableTable from '@/components/SortableTable';
import TableSearch from '@/components/admin/TableSearch';
import ImportForm from './ImportForm';
import { jstDateTime } from '@/lib/dates';
import { getAppLang } from '@/lib/app-lang';
import { appText } from '@/lib/content/app';

export async function generateMetadata() {
  return { title: appText(await getAppLang()).import.title, robots: { index: false, follow: false } };
}
export const dynamic = 'force-dynamic';

// ParkingWeb's validation detail feeds the partner invoices, so the import and its history are part of
// the partner store service (owner, 2026-12-02).
export default async function ImportPage() {
  const { supabase, claims } = await requireAdmin();
  const lang = await getAppLang();
  const T = appText(lang);
  const t = T.import;
  const a = T.admin;
  const { data: runs } = await supabase
    .from('import_runs')
    .select('id, started_at, status, period_from, period_to, rows_in_file, rows_added, rows_already_present, message')
    .order('id', { ascending: false })
    .limit(10);
  return (
    <section className="wrap section app-page pd-page svc-partners">
      <PageTitle title={t.title} />
      <ImportForm />
      <div className="card">
        <h2 style={{ marginTop: 0 }}>{a.runs}</h2>
        <div className="table-wrap">
          <TableSearch count={(runs || []).length}>
<SortableTable>
            <table className="adm-table">
              <thead>
                <tr>
                  <th scope="col">{a.runTh[0]}</th>
                  <th scope="col">{a.runTh[1]}</th>
                  <th scope="col">{a.runTh[2]}</th>
                  {a.runTh.slice(3, 6).map((h) => (
                    <th key={h} scope="col" className="right">
                      {h}
                    </th>
                  ))}
                  <th scope="col">{a.runTh[6]}</th>
                </tr>
              </thead>
              <tbody>
                {(runs || []).length === 0 && (
                  <tr>
                    <td colSpan={7} className="muted">
                      {a.noRuns}
                    </td>
                  </tr>
                )}
                {(runs || []).map((r) => (
                  <tr key={r.id}>
                    <td className="num nowrap c-a" data-label={a.runTh[0]}>{jstDateTime(r.started_at)}</td>
                    <td className={`c-s ${r.status === 'ok' ? 'ok' : 'warn'}`} data-label={a.runTh[1]}>{a.run[r.status] || r.status}</td>
                    <td className="num small" data-label={a.runTh[2]}>
                      {r.period_from ? `${jstDateTime(r.period_from)} 〜 ${jstDateTime(r.period_to)}` : '—'}
                    </td>
                    <td className="right num" data-label={a.runTh[3]}>{r.rows_in_file ?? '—'}</td>
                    <td className="right num" data-label={a.runTh[4]}>{r.rows_added ?? '—'}</td>
                    <td className="right num" data-label={a.runTh[5]}>{r.rows_already_present ?? '—'}</td>
                    <td className="small" data-label={a.runTh[6]}>
                      {r.message}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </SortableTable>
</TableSearch>
        </div>
      </div>
      <div className="card">
        <h2 style={{ marginTop: 0 }}>{t.rulesTitle}</h2>
        <ul className="small">
          {t.rules.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      </div>
    </section>
  );
}
