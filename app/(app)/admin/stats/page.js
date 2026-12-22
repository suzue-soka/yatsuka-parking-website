import Link from 'next/link';
import SortableTable from '@/components/SortableTable';
import { requireAdmin } from '@/lib/admin-guard';
import PageTitle from '@/components/portal/PageTitle';
import Columns from '@/components/dash/Columns';
import { getAppLang } from '@/lib/app-lang';
import { siteStatsText } from '@/lib/content/site-stats';
import { loadSiteStats, STAT_PERIODS } from '@/lib/web-analytics';

export async function generateMetadata() {
  return { title: siteStatsText(await getAppLang()).title, robots: { index: false, follow: false } };
}
export const dynamic = 'force-dynamic';

const VERCEL_URL = 'https://vercel.com/suzue-soka/yatsuka-parking-website/analytics';
const LOCALE = { ja: 'ja-JP', en: 'en-GB', zh: 'zh-CN' };

// Website visitor statistics (owner, 2026-12-18). Data: Vercel Web Analytics, read on the server (lib/web-analytics.js).
export default async function SiteStatsPage({ searchParams }) {
  await requireAdmin();
  const lang = await getAppLang();
  const S = siteStatsText(lang);
  const sp = await searchParams;
  const days = STAT_PERIODS.includes(Number(sp?.days)) ? Number(sp.days) : 30;
  const st = await loadSiteStats(days);
  const n = (v) => Number(v ?? 0).toLocaleString(LOCALE[lang] || 'ja-JP');
  const regions = new Intl.DisplayNames([LOCALE[lang] || 'ja-JP'], { type: 'region' });
  const region = (c) => {
    try {
      return c && c !== 'Others' ? regions.of(c) : S.others;
    } catch {
      return c;
    }
  };
  const md = (d) => `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}`;

  const periods = (
    <div className="pd-seg" role="group" aria-label={S.periodLabel} style={{ marginBottom: 'var(--space-xl)' }}>
      {STAT_PERIODS.map((p) => (
        <Link key={p} href={`/admin/stats?days=${p}`} className={p === days ? 'is-on' : ''} aria-current={p === days ? 'true' : undefined}>
          {S.period(p)}
        </Link>
      ))}
    </div>
  );

  // Sorted bars inside the table (owner, 2026-12-21, UI UX Pro Max audit): the longest bar is the most viewed row.
  // Devices (2 or 3 kinds) also get one bar split by share above the table.
  const tones = ['navy', 'orange', 'grey'];
  const list = (title, rows, th, label, split) => (
    <div className="panel">
      <div className="panel-bar"><h2>{title}</h2></div>
      <div className="panel-body">
        {!rows?.length ? (
          <p className="muted" style={{ margin: 0 }}>{S.none}</p>
        ) : (
          <>
          {split && (() => {
            const sum = rows.reduce((t, r) => t + Number(r.pageviews || 0), 0) || 1;
            return (
              <>
                <div className="dz-stack st-split" aria-hidden="true">
                  {rows.slice(0, 3).map((r, i) => (
                    <span key={i} className={`dz-seg dz-${tones[i]}`} style={{ flexGrow: Number(r.pageviews || 0), flexBasis: 0 }} />
                  ))}
                </div>
                <ul className="dz-legend st-legend">
                  {rows.slice(0, 3).map((r, i) => (
                    <li key={i}>
                      <span className={`dz-key dz-${tones[i]}`} aria-hidden="true" />
                      <span className="dz-legend-label">{label(r)}</span>
                      <span className="num">{Math.round((Number(r.pageviews || 0) / sum) * 100)}%</span>
                    </li>
                  ))}
                </ul>
              </>
            );
          })()}
          <div className="table-wrap">
            <SortableTable>
            <table className="st-table">
              <thead><tr><th scope="col">{th}</th><th scope="col" className="right">{S.th.views}</th><th scope="col" className="right">{S.th.visitors}</th></tr></thead>
              <tbody>
                {[...rows].sort((x, y) => Number(y.pageviews || 0) - Number(x.pageviews || 0)).map((r, i, all) => (
                  <tr key={i}>
                    <td className="st-name">
                      <span className="st-bar" style={{ width: `${(Number(r.pageviews || 0) / Math.max(1, Number(all[0].pageviews || 0))) * 100}%` }} aria-hidden="true" />
                      <span className="st-label">{label(r)}</span>
                    </td>
                    <td className="right num">{n(r.pageviews)}</td>
                    <td className="right num">{n(r.visitors)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            </SortableTable>
          </div>
          </>
        )}
      </div>
    </div>
  );

  return (
    <section className="wrap section app-page pd-page">
      <PageTitle title={S.title} />
      {periods}

      {st.error ? (
        <div className="panel"><div className="panel-body"><p style={{ margin: 0 }}>{st.error === 'token' ? S.errToken : S.errApi}</p></div></div>
      ) : (
        <>
          <div className="tiles" style={{ marginBottom: 'var(--space-xl)' }}>
            <div className="tile"><span className="tile-label">{S.tiles.pageviews}</span><span className="tile-value num">{n(st.total?.pageviews)}</span></div>
            <div className="tile"><span className="tile-label">{S.tiles.visitors}</span><span className="tile-value num">{n(st.total?.visitors)}</span></div>
            <div className="tile"><span className="tile-label">{S.tiles.perDay}</span><span className="tile-value num">{n(Math.round((st.total?.pageviews ?? 0) / days))}</span></div>
          </div>

          <div className="panel">
            <div className="panel-bar"><h2>{S.daily}</h2></div>
            <div className="panel-body">
              <Columns
                cols={st.daily.map((d, i) => ({
                  key: d.date,
                  // A day number under every bar for 7 days, every 5th bar for 30, every 10th for 90 (fits a phone).
                  axis: i % (days === 7 ? 1 : days === 30 ? 5 : 10) === 0 ? String(Number(d.date.slice(8, 10))) : '',
                  name: md(d.date),
                  read: n(d.pageviews),
                  parts: [{ tone: 'navy', value: d.pageviews }],
                  cells: [md(d.date), n(d.pageviews), n(d.visitors)],
                }))}
                th={S.thDay}
                hint={S.hint}
                line={days !== 7}
                tableOrder={-1}
                tableToggle={S.dayTable}
              />
            </div>
          </div>

          {list(S.pages, st.pages, S.th.page, (r) => <span className="num">{r.requestPath}</span>)}
          <div className="rv-two" style={{ marginBottom: 'var(--space-xl)' }}>
            {list(S.referrers, st.referrers, S.th.site, (r) => (r.referrerHostname ? (r.referrerHostname === 'Others' ? S.others : r.referrerHostname) : S.direct))}
            {list(S.countries, st.countries, S.th.country, (r) => region(r.country))}
          </div>
          {list(S.devices, st.devices, S.th.device, (r) => S.device[String(r.deviceType).toLowerCase()] || (r.deviceType === 'Others' ? S.others : r.deviceType), true)}
        </>
      )}

      <p className="small muted">{S.note}</p>
      <p className="small"><a className="tap" href={VERCEL_URL} target="_blank" rel="noopener noreferrer">{S.vercel}</a></p>
    </section>
  );
}
