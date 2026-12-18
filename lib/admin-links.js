import { appText } from '@/lib/content/app';

// Admin header: the home page and one button per service (owner, 2026-12-02).
// `also` lists other paths that belong to the same service, so its button stays highlighted there.
export function adminLinks(lang) {
  const n = appText(lang).admin.nav;
  return [
    { href: '/admin', label: n.home },
    { href: '/admin/hourly', label: n.hourly },
    { href: '/admin/monthly', label: n.monthly },
    { href: '/admin/partners', label: n.partners, also: ['/admin/billing', '/admin/requests', '/admin/import'] },
    // Invoices without a category (GN), owner 2026-12-03
    { href: '/admin/invoices', label: n.invoices },
    { href: '/admin/revenue', label: n.revenue },
    // Website visitor statistics from Vercel Web Analytics (owner, 2026-12-18)
    { href: '/admin/stats', label: n.stats },
  ];
}

// Second row on the partner store screens. ParkingWeb's validation detail feeds the partner invoices,
// so its import is here (owner, 2026-12-02).
export function partnerTabs(lang) {
  const t = appText(lang).admin.tabs;
  return [
    { href: '/admin/partners', label: t.list },
    { href: '/admin/partners/usage', label: t.usage },
    { href: '/admin/partners/loaners', label: t.loaners },
    { href: '/admin/billing', label: t.billing },
    { href: '/admin/requests', label: t.requests },
    { href: '/admin/import', label: t.import },
  ];
}
