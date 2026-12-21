import { requireFleet, fleetData } from '@/lib/fleet';
import { getAppLang } from '@/lib/app-lang';
import { fleetText, monthlyListsText } from '@/lib/content/monthly-lists';
import FleetPanel from '@/components/fleet/FleetPanel';
import FleetNotice from '@/components/fleet/FleetNotice';

export const dynamic = 'force-dynamic';
export async function generateMetadata() {
  return { title: fleetText(await getAppLang()).title, robots: { index: false, follow: false } };
}

// Times car share's own page (owner, 2026-12-21): same login page as shops, routed here by the account type.
export default async function FleetPage({ searchParams }) {
  const { claims, accountId } = await requireFleet();
  const lang = await getAppLang();
  const F = { ...fleetText(lang), fieldName: monthlyListsText(lang).field };
  const data = await fleetData(accountId);
  const sp = await searchParams;
  return (
    <div className="wrap pd-wrap">
      <section className="section app-page pd-page fleet-page">
        <div className="fleet-top">
          <h1 className="pd-page-title">{data.account?.name || F.title}</h1>
          <form action="/auth/signout" method="post" className="fleet-signout">
            <span className="small muted">{claims.email}</span>
            <button type="submit" className="btn btn-line">{lang === 'en' ? 'Log out' : lang === 'zh' ? '退出' : 'ログアウト'}</button>
          </form>
        </div>
        <FleetNotice F={F} sp={sp} />
        {data.account && <FleetPanel data={data} F={F} accountId={accountId} />}
      </section>
    </div>
  );
}
