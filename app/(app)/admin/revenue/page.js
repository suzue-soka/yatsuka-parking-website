import { requireAdmin } from '@/lib/admin-guard';
import PageTitle from '@/components/portal/PageTitle';
import Columns from '@/components/dash/Columns';
import { getAppLang } from '@/lib/app-lang';
import { revenueText } from '@/lib/content/revenue';
import { yen } from '@/lib/dates';
import { loadRevenue, pct, remittanceItemKind } from '@/lib/revenue';
import { todayJst } from '@/lib/parkdirect-customers';

export async function generateMetadata() {
  return { title: revenueText(await getAppLang()).title, robots: { index: false, follow: false } };
}
export const dynamic = 'force-dynamic';

const monthName = (ym, lang) => {
  const [y, m] = ym.split('-').map(Number);
  return lang === 'en' ? new Date(Date.UTC(y, m - 1, 1)).toLocaleString('en', { month: 'short', year: 'numeric', timeZone: 'UTC' }) : `${y}年${m}月`;
};

// Hourly sales per day and by payment method have no source yet (the new system's ParkingWeb
// sales reports start on 2027-02-02 and their CSV has not been seen), so those panels are empty.
export default async function RevenuePage() {
  const { supabase, claims } = await requireAdmin();
  const lang = await getAppLang();
  const R = revenueText(lang);
  const Y = (n) => (n < 0 ? `−${R.yen(yen(-n))}` : R.yen(yen(n)));
  const rev = await loadRevenue(supabase, todayJst());
  const cur = rev.months[rev.months.length - 1];
  const mName = monthName(rev.month, lang);

  const monthCols = rev.months.map((m, i) => ({
    key: m.ym,
    axis: String(Number(m.ym.slice(5))),
    // The year under the first month and under every January
    year: i === 0 || m.ym.endsWith('-01') ? m.ym.slice(0, 4) : undefined,
    name: monthName(m.ym, lang),
    read: Y(m.total),
    parts: [
      { tone: 'navy', value: m.hourly },
      { tone: 'monthly', value: m.pd },
      { tone: 'orange', value: m.qr + m.flat },
      { tone: 'grey', value: m.other },
    ],
    cells: [monthName(m.ym, lang), Y(m.total), pct(m.total, m.lastYear)],
    detail: [
      { label: R.sources.hourly, text: Y(m.hourly), tone: 'navy' },
      { label: R.sources.pd, text: Y(m.pd), tone: 'monthly' },
      { label: R.sources.qr, text: Y(m.qr), tone: 'orange' },
      { label: R.sources.flat, text: Y(m.flat), tone: 'orange' },
      { label: R.sources.times, text: Y(m.other), tone: 'grey' },
    ],
  }));
  const pd = rev.latestRemittance;
  const pdLabel = (label) => {
    const k = remittanceItemKind(label);
    return k.kind === 'next' ? R.pdRows.next(monthName(k.month, lang)) : k.kind === 'raw' ? label : R.pdRows[k.kind];
  };

  return (
    <section className="wrap section app-page pd-page">
      <PageTitle title={R.title} />

      <div className="tiles" style={{ marginBottom: 'var(--space-xl)' }}>
        <div className="tile"><span className="tile-label">{R.tiles.month(mName)}</span><span className="tile-value">{Y(cur.total)}</span></div>
        <div className="tile"><span className="tile-label">{R.tiles.prev}</span><span className="tile-value">{pct(cur.total, rev.prev)}</span></div>
        <div className="tile"><span className="tile-label">{R.tiles.yoy}</span><span className="tile-value">{pct(cur.total, rev.lastYear)}</span></div>
        <div className="tile"><span className="tile-label">{R.tiles.fy}</span><span className="tile-value">{Y(rev.fiscalTotal)}</span></div>
      </div>
      {/* No hourly sales source yet (lib/revenue.js): say so under the headline figures (owner, 2026-12-11) */}
      <p className="small muted" style={{ margin: '-8px 0 var(--space-xl)' }}>{R.hourlyNote}</p>

      <div className="panel">
        <div className="panel-bar rv-bar"><h2>{R.byMonth}</h2><span className="panel-bar-side">{R.taxNote}</span></div>
        <div className="panel-body">
          <Columns cols={monthCols} unit="yen" th={R.thMonth} hint={R.hint} openLabel={R.open} tableOrder={-1} tableToggle={R.monthTable}
            legend={[{ tone: 'navy', label: R.series.hourly }, { tone: 'monthly', label: R.series.monthly }, { tone: 'orange', label: R.series.partners }, { tone: 'grey', label: R.series.other }]} />
        </div>
      </div>

      <div className="panel svc-hourly">
        <div className="panel-bar"><h2>{R.daily(mName)}</h2></div>
        <div className="panel-body">
          <p className="muted" style={{ margin: 0 }}>{R.none}</p>
        </div>
      </div>

      <div className="rv-two">
        <div className="panel svc-hourly">
          <div className="panel-bar"><h2>{R.pay(mName)}</h2></div>
          <div className="panel-body">
            <p className="muted" style={{ margin: 0 }}>{R.none}</p>
          </div>
        </div>
        <div className="panel svc-monthly">
          <div className="panel-bar rv-bar">
            <h2>{R.pd(pd ? monthName(pd.month, lang) : mName)}</h2>
            {pd?.transferOn && <span className="panel-bar-side">{R.pdSide(pd.transferOn.replaceAll('-', '/'))}</span>}
          </div>
          <div className="panel-body">
            {!pd ? (
              <p className="muted" style={{ margin: 0 }}>{R.none}</p>
            ) : (
              <>
                <div className="table-wrap">
                  <table>
                    <thead><tr><th scope="col">{R.pdTh[0]}</th><th scope="col" className="right">{R.pdTh[1]}</th></tr></thead>
                    <tbody>
                      {pd.items.map((it) => (
                        <tr key={it.label}><td>{pdLabel(it.label)}</td><td className="right num">{Y(it.yen)}</td></tr>
                      ))}
                      <tr className="rv-total"><td>{R.pdRows.total}</td><td className="right num">{Y(pd.total)}</td></tr>
                    </tbody>
                  </table>
                </div>
                <p className="small muted" style={{ marginBottom: 0 }}>{R.pdContracts(pd.rows)}</p>
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
