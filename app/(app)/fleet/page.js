import { requireFleet, fleetData } from '@/lib/fleet';
import { getAppLang } from '@/lib/app-lang';
import { fleetText } from '@/lib/content/fleet';
import FleetContract from '@/components/fleet/FleetContract';
import FleetPanel from '@/components/fleet/FleetPanel';
import FleetNotice from '@/components/fleet/FleetNotice';

export const dynamic = 'force-dynamic';
export async function generateMetadata() {
  return { title: fleetText(await getAppLang()).title, robots: { index: false, follow: false } };
}

// Times car share's own page (owner, 2026-12-21): same login page as shops, routed here by the account type.
// Only the company's name on top, without the car park's logo beside it (owner, 2026-12-22).
export default async function FleetPage({ searchParams }) {
  const { claims, accountId } = await requireFleet();
  const lang = await getAppLang();
  const F = fleetText(lang);
  const data = await fleetData(accountId);
  const sp = await searchParams;
  return (
    <div className="wrap pd-wrap">
      <section className="section app-page pd-page fleet-page">
        <div className="fleet-top">
          <h1 className="pd-page-title">{data.account?.name || F.title}</h1>
          <form action="/auth/signout" method="post" className="fleet-signout">
            <span className="small muted">{claims.email}</span>
            <button type="submit" className="btn btn-line">{F.logout}</button>
          </form>
        </div>
        <FleetNotice F={F} sp={sp} />
        {data.account && (
          <>
            <FleetContract F={F} lang={lang} approvals={data.approvals} current={data.current} />
            <FleetPanel data={data} F={F} accountId={accountId} />
          </>
        )}
      </section>
    </div>
  );
}
