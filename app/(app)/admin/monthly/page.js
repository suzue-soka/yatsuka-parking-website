import { requireAdmin } from '@/lib/admin-guard';
import PortalHeader from '@/components/PortalHeader';
import SpaceFileForm from './SpaceFileForm';
import { getAppLang } from '@/lib/app-lang';
import { adminLinks } from '@/lib/admin-links';
import { parkDirectText } from '@/lib/content/parkdirect';

export async function generateMetadata() {
  return { title: parkDirectText(await getAppLang()).title, robots: { index: false, follow: false } };
}
export const dynamic = 'force-dynamic';

// Admin: monthly contracts from Park Direct (owner, 2026-12-01). First step: the space status file.
export default async function MonthlyPage() {
  const { claims } = await requireAdmin();
  const lang = await getAppLang();
  const t = parkDirectText(lang);
  return (
    <section className="wrap section">
      <PortalHeader title={t.title} email={claims.email} links={adminLinks(lang)} />
      <SpaceFileForm />
      <div className="card" style={{ marginTop: 16 }}>
        <h2 style={{ marginTop: 0, fontSize: 18 }}>{t.platesTitle}</h2>
        <p className="small" style={{ marginBottom: 0 }}>{t.plates}</p>
      </div>
    </section>
  );
}
