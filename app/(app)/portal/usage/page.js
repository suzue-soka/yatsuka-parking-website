import { monthParam, monthRange, shiftMonth, jstDate, jstToday, yen } from '@/lib/dates';
import { getAppLang } from '@/lib/app-lang';
import { requirePartner } from '@/lib/portal-guard';
import { flatShop } from '@/lib/flat-fee';
import DailyUsage from '@/components/dash/DailyUsage';
import { dashText } from '@/lib/content/dashboard';
import { portalDash } from '@/lib/content/portal-dash';
import { fetchValidations } from '@/lib/portal-data';
import { totals } from '@/lib/portal-analytics';

export async function generateMetadata() {
  return { title: portalDash(await getAppLang()).usage.title, robots: { index: false, follow: false } };
}
export const dynamic = 'force-dynamic';

// Usage page (owner, 2026-12-10): the daily chart with rows that open to each ticket, moved here from
// the dashboard (owner, 2026-12-06), one month at a time.
export default async function Usage({ searchParams }) {
  const { supabase, partner: me, T, lang } = await requirePartner('/portal/usage');
  const t = T.portal;
  if (!me) return <p className="section app-page">{t.noPartner}</p>;
  const L = portalDash(lang);
  const sp = await searchParams;
  // No months after the current one (audit P20)
  const thisMonth = jstToday().slice(0, 7);
  const asked = monthParam(sp?.m);
  const ym = asked > thisMonth ? thisMonth : asked;
  const { from, to } = monthRange(ym);
  const [rows, { data: flatContracts }] = await Promise.all([fetchValidations(supabase, from, to), supabase.from('flat_fee_contracts').select('*').order('from_month')]);
  // Same rule as the dashboard (owner, 2026-12-16)
  const flat = flatShop(flatContracts, jstToday());
  const showUsage = !flat || flat.show_usage;
  const num = (n) => n.toLocaleString('ja-JP');

  const byDay = new Map();
  for (const r of rows) {
    const d = jstDate(r.paid_at);
    const cur = byDay.get(d) || { count: 0, amount: 0, items: [] };
    cur.count += r.quantity;
    cur.items.push({ time: new Date(r.paid_at).toLocaleTimeString('ja-JP', { timeZone: 'Asia/Tokyo', hour: '2-digit', minute: '2-digit' }), label: r.discount_label, yenText: T.yen(yen(r.discount_yen)) });
    cur.amount += r.discount_yen; // rule B: what the QR tickets actually took off (owner, 2026-11-30)
    byDay.set(d, cur);
  }
  const days = [...byDay.entries()].map(([date, v]) => ({ date, count: v.count, amount: v.amount, countText: num(v.count), amountText: T.yen(yen(v.amount)), items: v.items }));
  const monthDays = new Date(Date.UTC(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)), 0)).getUTCDate();
  const today = jstToday();
  const sumMonth = totals(rows);

  return (
    <section className="section app-page pd-page">
      <h1 className="pd-page-title">{L.usage.title}</h1>
      {!showUsage ? (
        <p className="pd-empty">{L.usage.hidden}</p>
      ) : (
        <div className="pd-card">
          <div className="pd-card-head">
            <h2>{t.daily}</h2>
            <span className="small muted num">{T.month(ym)}</span>
          </div>
          <div className="tiles">
            {ym === thisMonth && (
              <div className="tile">
                <span className="tile-label">{L.kpi.today}</span>
                <span className="tile-value num">{num(byDay.get(today)?.count || 0)}</span>
              </div>
            )}
            <div className="tile">
              <span className="tile-label">{L.kpi.tickets(T.month(ym))}</span>
              <span className="tile-value num">{num(sumMonth.tickets)}</span>
            </div>
            <div className="tile">
              <span className="tile-label">{flat ? L.kpi.costFlat(T.month(ym)) : L.kpi.cost(T.month(ym))}</span>
              <span className="tile-value num">{T.yen(yen(sumMonth.cost))}</span>
            </div>
          </div>
          <p className="small muted" style={{ margin: 'var(--space-md) 0 var(--space-lg)' }}>{ym === thisMonth && (flat ? L.usage.provisional : t.provisional)}</p>
          <DailyUsage
            days={days}
            monthDays={monthDays}
            ym={ym}
            th={t.th}
            none={t.none}
            openLabel={dashText(lang).dayOpen}
            zero={['0', T.yen(0)]}
            nav={[{ href: `/portal/usage?m=${shiftMonth(ym, -1)}`, label: T.prev }, { href: ym < thisMonth ? `/portal/usage?m=${shiftMonth(ym, 1)}` : null, label: T.next }]}
          />
        </div>
      )}
    </section>
  );
}
