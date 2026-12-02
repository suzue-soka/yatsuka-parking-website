import { requireAdmin } from '@/lib/admin-guard';
import PortalHeader from '@/components/PortalHeader';
import OccupancyPanel from '@/components/OccupancyPanel';
import Notice from '@/components/Notice';
import { jstDateTime } from '@/lib/dates';
import { getAppLang } from '@/lib/app-lang';
import { appText } from '@/lib/content/app';
import { onbText } from '@/lib/content/onboarding';
import { occupancyText } from '@/lib/content/occupancy';
import { adminLinks } from '@/lib/admin-links';
import { loadOccupancy } from '@/lib/occupancy';
import { saveOccupancy } from '../actions';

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
  return (
    <section className="wrap section">
      <PortalHeader title={t.hourlyTitle} email={claims.email} links={adminLinks(lang)} />
      <Notice sp={sp} o={onbText(lang)} extra={{ occupancySaved: ot.saved }} />
      <OccupancyPanel lang={lang} action={saveOccupancy} initial={occ} countsNote={countsNote} />
    </section>
  );
}
