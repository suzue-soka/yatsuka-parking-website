'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

/** Page buttons in the partner / admin header; the current page is shown in orange.
 *  The longest matching link wins, so /admin/partners/… highlights "Partners", not "Admin". */
export default function PortalNav({ links }) {
  let path = usePathname() || '';
  // 納品書 pages belong to QR割引発券機; invoice pages to the dashboard (請求書 is shown there).
  if (/^\/portal\/machines(\/|$)/.test(path)) path = '/portal/billing';
  else if (/^\/portal\/invoices(\/|$)/.test(path)) path = '/portal';
  const match = (h) => path === h || path.startsWith(`${h}/`);
  // A link may also own other paths (`also`), e.g. the partner store button on the invoice screen.
  const score = (l) => Math.max(...[l.href, ...(l.also || [])].map((h) => (match(h) ? h.length : -1)));
  const current = links.filter((l) => score(l) >= 0).sort((a, b) => score(b) - score(a))[0]?.href;
  return (
    <nav style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
      {links.map((l) => (
        <Link
          key={l.href}
          className={`btn btn-ghost${l.href === current ? ' is-current' : ''}`}
          href={l.href}
          aria-current={l.href === current ? 'page' : undefined}
        >
          {l.label}
        </Link>
      ))}
    </nav>
  );
}
