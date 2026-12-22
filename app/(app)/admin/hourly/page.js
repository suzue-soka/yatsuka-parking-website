import { requireAdmin } from '@/lib/admin-guard';
import SortableTable from '@/components/SortableTable';
import PageTitle from '@/components/portal/PageTitle';
import OccupancyPanel from '@/components/OccupancyPanel';
import Notice from '@/components/Notice';
import { jstDateTime } from '@/lib/dates';
import { getAppLang } from '@/lib/app-lang';
import { appText } from '@/lib/content/app';
import { onbText } from '@/lib/content/onboarding';
import { occupancyText } from '@/lib/content/occupancy';
import { loadOccupancy } from '@/lib/occupancy';
import { saveOccupancy } from '../actions';
import Link from 'next/link';
import TableSearch from '@/components/admin/TableSearch';
import { amsText } from '@/lib/content/ams';
import { canInvoice } from '@/lib/ams-report';
import { yen } from '@/lib/dates';
import HelpTitle from '@/components/HelpTitle';

const nowrap = { whiteSpace: 'nowrap' };

export async function generateMetadata() {
  return { title: appText(await getAppLang()).admin.hourlyTitle, robots: { index: false, follow: false } };
}
export const dynamic = 'force-dynamic';

// Hourly parking service: the full-sign (満車) panel, moved here from the admin home (owner, 2026-12-02).
export default async function HourlyPage({ searchParams }) {
  const { supabase, claims } = await requireAdmin();
  const lang = await getAppLang();
  const t = appText(lang).admin;
  const sp = await searchParams;
  const occ = await loadOccupancy(supabase);
  const ot = occupancyText(lang);
  const countsNote = !occ.countsAt ? ot.manual : occ.source === 'amano' ? ot.amanoAt(jstDateTime(occ.countsAt)) : `${ot.manualAt(jstDateTime(occ.countsAt))} ${ot.manual}`;
  const A = amsText(lang);
  const { data: cases } = await supabase
    .from('ams_cases')
    .select('id, reception_no, kind, occurred_at, location, plate, claim_yen, user_name, address, phone, status')
    .order('occurred_at', { ascending: false })
    .limit(100);
  return (
    <section className="wrap section app-page pd-page svc-hourly">
      <PageTitle title={t.hourlyTitle} />
      <Notice sp={sp} lang={lang} o={onbText(lang)} extra={{ occupancySaved: ot.saved }} />
      <OccupancyPanel lang={lang} action={saveOccupancy} initial={occ} countsNote={countsNote} />

      {/* AMS reports: unpaid exits and accidents (owner, 2026-12-02) */}
      <div className="card">
        <HelpTitle help={A.intro} style={{ marginTop: 0 }}>{A.title}</HelpTitle>
        <div className="table-wrap">
          <TableSearch count={(cases || []).length}>
<SortableTable><table className="adm-table">
            <thead>
              <tr>
                {A.th.map((h) => (
                  <th key={h} scope="col">{h}</th>
                ))}
                <th scope="col" />
              </tr>
            </thead>
            <tbody>
              {(cases || []).length === 0 && (
                <tr>
                  <td colSpan={9} className="muted">{A.none}</td>
                </tr>
              )}
              {(cases || []).map((c) => (
                <tr key={c.id}>
                  <td className="num c-a" style={nowrap} data-label={A.th[0]}>{c.reception_no}</td>
                  <td className="num small" style={nowrap} data-label={A.th[1]}>{c.occurred_at ? jstDateTime(c.occurred_at) : '—'}</td>
                  <td data-label={A.th[2]}>{A.kind[c.kind]}</td>
                  <td className="small" data-label={A.th[3]}>{c.location || '—'}</td>
                  <td className="small" style={nowrap} data-label={A.th[4]}>{c.plate || '—'}</td>
                  <td className="num" style={nowrap} data-label={A.th[5]}>{c.claim_yen != null ? `${yen(c.claim_yen)}円` : '—'}</td>
                  <td className="small" data-label={A.th[6]}>
                    {canInvoice(c) ? c.user_name : c.phone ? <span className="warn">{A.phoneOnly(c.phone).split(c.phone).map((x, i) => (i ? <span key={i}><span style={nowrap}>{c.phone}</span>{x}</span> : x))}</span> : <span className="warn">{A.noContact}</span>}
                  </td>
                  <td className={`c-s nowrap${c.status === 'new' ? ' warn' : ''}`} data-label={A.th[7]}>{A.status[c.status]}</td>
                  <td className="c-x nowrap">
                    <Link className="btn btn-line" href={`/admin/hourly/cases/${c.id}`}>{A.open}</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table></SortableTable>
</TableSearch>
        </div>
      </div>
    </section>
  );
}
