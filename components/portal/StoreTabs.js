'use client';

// 店舗情報 and アカウント share one menu item "Store & account" (owner, 2026-12-10); these tabs switch between them.
import Link from 'next/link';
import { usePathname } from 'next/navigation';

export default function StoreTabs({ store, account }) {
  const path = usePathname();
  return (
    <nav className="pd-tabs">
      {[['/portal/company', store], ['/portal/account', account]].map(([href, label]) => (
        <Link key={href} href={href} className={path === href ? 'is-current' : undefined} aria-current={path === href ? 'page' : undefined}>
          {label}
        </Link>
      ))}
    </nav>
  );
}
