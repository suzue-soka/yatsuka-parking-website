import Link from 'next/link';
import SortableTable from '@/components/SortableTable';
import { requireAdmin } from '@/lib/admin-guard';
import PortalHeader from '@/components/PortalHeader';
import PartnerTabs from '@/components/PartnerTabs';
import { monthParam, shiftMonth, yen } from '@/lib/dates';
import { getAppLang } from '@/lib/app-lang';
import { appText } from '@/lib/content/app';
import { adminLinks } from '@/lib/admin-links';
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

  return (
    <section className="wrap section app-page svc-partners">
      <PortalHeader title={t.tabs.usage} email={claims.email} links={adminLinks(lang)} />
      <PartnerTabs lang={lang} />
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          <h2 style={{ margin: 0, fontSize: 20 }}>{t.byPartner(T.month(ym))}</h2>
          <div style={{ display: 'flex', gap: 8 }}>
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
            <table>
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
                    <td className="num">{p.partner_code}</td>
                    <td>
                      {p.name}
                      {p.flat && <div className="small muted" style={{ whiteSpace: 'nowrap' }}>{FT.usageCell(T.yen(yen(charges[i].total_yen)), T.yen(yen(charges[i].gross_yen)))}</div>}
                    </td>
                    <td className="small">
                      {(p.store_numbers || [])
                        .filter((s) => s.machine_no == null || (s.value && !s.valid_to)) /* a Btn. ID without a value is not used */
                        .map((s) =>
                          s.machine_no == null
                            ? `${s.store_no}：${T.yen(yen(s.discount_types?.unit_yen))}${s.note ? `（${s.note}）` : ''}` /* price per validation (owner, 2026-11-16) */
                            : `${two(s.store_no)}：${buttonValue(s, (v) => T.yen(yen(v)), L.register.full)}`,
                        )
                        .join(' / ')}
                      {(p.loans || []).map((l) => (
                        <div key={`${l.store_no}-${l.lent_on}`}>{L.shopLoan(l.store_no, l.lent_on, l.returned_on)}</div>
                      ))}
                    </td>
                    <td className="right num">{charges[i].validation_count}</td>
                    <td className="right num">
                      <strong>{T.yen(yen(charges[i].total_yen))}</strong>
                    </td>
                  </tr>
                ))}
                <tr>
                  <td colSpan={3}>
                    <strong>{t.total}</strong>
                  </td>
                  <td className="right num">
                    <strong>{totalCount}</strong>
                  </td>
                  <td className="right num">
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
