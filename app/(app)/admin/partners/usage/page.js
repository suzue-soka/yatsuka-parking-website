import Link from 'next/link';
import SortableTable from '@/components/SortableTable';
import Columns from '@/components/dash/Columns';
import { requireAdmin } from '@/lib/admin-guard';
import PageTitle from '@/components/portal/PageTitle';
import { monthParam, shiftMonth, yen } from '@/lib/dates';
import { getAppLang } from '@/lib/app-lang';
import { applyValuesText } from '@/lib/content/apply-values';
import { appText } from '@/lib/content/app';
import { loadPartnerUsage } from '@/lib/partner-usage';
import { loanerText } from '@/lib/content/loaners';
import { flatText } from '@/lib/content/flat-fee';
import { buttonValue, two } from '@/lib/button-ids';

export async function generateMetadata() {
  return { title: appText(await getAppLang()).admin.tabs.usage, robots: { index: false, follow: false } };
}
export const dynamic = 'force-dynamic';

// Validations and estimated charge per partner for one month (moved from the admin home, owner 2026-12-02).
export default async function PartnerUsage({ searchParams }) {
  const { supabase, claims } = await requireAdmin();
  const lang = await getAppLang();
  const T = appText(lang);
  const t = T.admin;
  const L = loanerText(lang);
  const FT = flatText(lang).admin;
  const sp = await searchParams;
  const ym = monthParam(sp?.m);
  const { partners, charges, totalCount, totalYen } = await loadPartnerUsage(supabase, ym);
  // The 11 months before, for the trend chart (owner, 2026-12-21, UI UX Pro Max audit): same counts as the table
  const earlier = Array.from({ length: 11 }, (_, i) => shiftMonth(ym, i - 11));
  const past = await Promise.all(earlier.map((m) => loadPartnerUsage(supabase, m)));
  const trend = [...earlier.map((m, i) => [m, past[i].totalCount]), [ym, totalCount]];
  // A bar in each count cell: the counts are compared without repeating them in a second chart
  const shopMax = Math.max(1, ...charges.map((c) => c.validation_count));

  return (
    <section className="wrap section app-page pd-page svc-partners">
      <PageTitle title={t.tabs.usage} />
      <div className="card">
        <h2 style={{ marginTop: 0 }}>{t.trendTitle(T.month(ym))}</h2>
        <Columns
          cols={trend.map(([m, n], i) => ({
            key: m,
            axis: String(Number(m.slice(5))),
            year: i === 0 || m.endsWith('-01') ? m.slice(0, 4) : undefined,
            name: T.month(m),
            read: String(n),
            parts: [{ tone: m === ym ? 'orange' : 'navy', value: n }],
            cells: [T.month(m), String(n)],
          }))}
          th={t.trendTh}
          hint={t.trendHint}
          tableOrder={-1}
          tableToggle={t.trendTable}
        />
      </div>
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 'var(--space-md)' }}>
          <h2 style={{ margin: 0 }}>{t.byPartner(T.month(ym))}</h2>
          <div style={{ display: 'flex', gap: 'var(--space-md)' }}>
            <Link className="chip" href={`/admin/partners/usage?m=${shiftMonth(ym, -1)}`}>
              {T.prev}
            </Link>
            <Link className="chip" href={`/admin/partners/usage?m=${shiftMonth(ym, 1)}`}>
              {T.next}
            </Link>
          </div>
        </div>
        <div className="table-wrap">
          <SortableTable initial={0}>
            <table className="adm-table">
              <thead>
                <tr>
                  <th scope="col">{t.th[0]}</th>
                  <th scope="col">{t.th[1]}</th>
                  <th scope="col">{t.th[2]}</th>
                  {t.th.slice(3).map((h) => (
                    <th key={h} scope="col" className="right">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {partners.map((p, i) => (
                  <tr key={p.id}>
                    <td className="num nowrap" data-label={t.th[0]}>{p.partner_code}</td>
                    <td className="c-a" data-label={t.th[1]}>
                      {p.name}
                      {p.flat && <div className="small muted">{FT.usageCell(T.yen(yen(charges[i].total_yen)), T.yen(yen(charges[i].gross_yen)))}</div>}
                    </td>
                    <td className="small" data-label={t.th[2]}>
                      {(p.store_numbers || [])
                        .filter((s) => s.machine_no == null || (s.value && !s.valid_to)) /* a Btn. ID without a value is not used */
                        .map((s) =>
                          s.machine_no == null
                            ? `${s.store_no}：${T.yen(yen(s.discount_types?.unit_yen))}${s.note ? `（${s.note}）` : ''}` /* price per validation (owner, 2026-11-16) */
                            : `${two(s.store_no)}：${buttonValue(s, (v) => T.yen(yen(v)), L.register.full, null, applyValuesText(lang).timeTicket)}`,
                        )
                        .join(' / ')}
                      {(p.loans || []).map((l) => (
                        <div key={`${l.store_no}-${l.lent_on}`}>{L.shopLoan(l.store_no, l.lent_on, l.returned_on)}</div>
                      ))}
                    </td>
                    <td className="right num nowrap" data-label={t.th[3]}>
                      <span className="cell-bar" style={{ '--w': `${(charges[i].validation_count / shopMax) * 100}%` }}>{charges[i].validation_count}</span>
                    </td>
                    <td className="right num nowrap" data-label={t.th[4]}>
                      <strong>{T.yen(yen(charges[i].total_yen))}</strong>
                    </td>
                  </tr>
                ))}
                <tr>
                  <td colSpan={3}>
                    <strong>{t.total}</strong>
                  </td>
                  <td className="right num nowrap" data-label={t.th[3]}>
                    <strong>{totalCount}</strong>
                  </td>
                  <td className="right num nowrap" data-label={t.th[4]}>
                    <strong>{T.yen(yen(totalYen))}</strong>
                  </td>
                </tr>
              </tbody>
            </table>
          </SortableTable>
        </div>
      </div>
    </section>
  );
}
