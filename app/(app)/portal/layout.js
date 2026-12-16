import PortalFrame from '@/components/portal/PortalFrame';
import { portalShellData } from '@/lib/portal-guard';
import { getAppLang } from '@/lib/app-lang';
import { portalDash } from '@/lib/content/portal-dash';
import { onbText } from '@/lib/content/onboarding';
import { notices as buildNotices } from '@/lib/portal-analytics';
import { jstDate } from '@/lib/dates';

// Partner portal frame for every /portal page (owner, 2026-12-10). Signed-out users see no frame:
// the page itself sends them to the login.
export default async function PortalLayout({ children }) {
  const data = await portalShellData();
  if (!data) return children;
  const lang = await getAppLang();
  const L = portalDash(lang);
  const R = onbText(lang).requests;
  const list = buildNotices(data.sources, data.seenAt).map((n) => ({
    href: n.href,
    unread: n.unread,
    date: jstDate(n.at),
    text:
      n.kind === 'invoice'
        ? L.bell.invoice(n.no)
        : n.kind === 'inquiry'
          ? L.bell.inquiry(n.subject)
          : L.bell.request(R.kinds[n.request] || n.request, R.status[n.status] || n.status),
  }));
  return (
    <div className="wrap pd-wrap">
      <PortalFrame lang={lang} name={data.name} code={data.code} email={data.email} notices={list} hide={data.hide}>
        {children}
      </PortalFrame>
    </div>
  );
}
