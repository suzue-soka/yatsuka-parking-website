'use client';

// Admin frame (owner, 2026-12-11): the same frame as the partner portal (design-system/MASTER.md).
// Sidebar on desktop, slide-in menu on phones; the partner store pages are indented under 提携店舗.
// No bell: the to-do counts on the admin home are the notices. Profile menu: email and log out.
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LayoutDashboard, Clock, CalendarDays, Store, Receipt, ChartLine, Globe, Menu, X, ChevronDown, LogOut } from 'lucide-react';
import IdleWatch from '@/components/IdleWatch';
import { portalDash } from '@/lib/content/portal-dash';
import { adminLinks, partnerTabs } from '@/lib/admin-links';
import { appText } from '@/lib/content/app';

const ICONS = { '/admin': LayoutDashboard, '/admin/hourly': Clock, '/admin/monthly': CalendarDays, '/admin/partners': Store, '/admin/invoices': Receipt, '/admin/revenue': ChartLine, '/admin/stats': Globe };

export default function AdminFrame({ lang, email, children }) {
  const L = portalDash(lang);
  const title = appText(lang).admin.title;
  const path = usePathname() || '';
  const [menu, setMenu] = useState(false);
  const [me, setMe] = useState(false);
  const meRef = useRef(null);
  useEffect(() => setMenu(false), [path]);
  useEffect(() => {
    if (!me) return undefined;
    const onDown = (e) => meRef.current && !meRef.current.contains(e.target) && setMe(false);
    const onKey = (e) => e.key === 'Escape' && setMe(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [me]);

  // Phone menu: the focus goes into it when it opens and back to its button on close; Escape closes it; Tab stays inside it.
  const burgerRef = useRef(null);
  const closeRef = useRef(null);
  useEffect(() => {
    if (!menu) return undefined;
    const burger = burgerRef.current;
    closeRef.current?.focus();
    const onKey = (e) => {
      if (e.key === 'Escape') return setMenu(false);
      if (e.key !== 'Tab') return undefined;
      // Tab stays inside the open menu: after the last item it goes back to the first, and the other way round.
      const items = [...document.querySelectorAll('#pd-side a, #pd-side button')];
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      return undefined;
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      burger?.focus();
    };
  }, [menu]);

  const main = adminLinks(lang).map((l) => ({ ...l, also: [] }));
  // The list is the 提携店舗 item itself; the other partner pages are indented under it.
  const score = (l) => Math.max(...[l.href, ...l.also].map((h) => (path === h || path.startsWith(`${h}/`) ? h.length : -1)));
  const subs = partnerTabs(lang).filter((l) => l.href !== '/admin/partners').map((l) => ({ ...l, also: [] }));
  const current = [...main, ...subs].filter((l) => score(l) >= 0).sort((a, b) => score(b) - score(a))[0]?.href;
  const link = (l, isSub) => {
    const Icon = ICONS[l.href];
    const on = l.href === current;
    return (
      <Link key={l.href} href={l.href} className={`pd-nav-item${isSub ? ' pd-nav-sub' : ''}${on ? ' is-current' : ''}`} aria-current={on ? 'page' : undefined}>
        {Icon && <Icon size={18} aria-hidden="true" />}
        <span>{l.label}</span>
      </Link>
    );
  };

  return (
    <div className={`pd-shell${menu ? ' is-menu' : ''}`}>
      <IdleWatch />
      <aside className="pd-side" id="pd-side" aria-label={L.nav.menu}>
        <button type="button" ref={closeRef} className="pd-icon-btn pd-side-close" onClick={() => setMenu(false)} aria-label={L.nav.close}>
          <X size={18} aria-hidden="true" />
        </button>
        <nav className="pd-nav">
          {main.map((l) => (
            <div key={l.href}>
              {link(l, false)}
              {l.href === '/admin/partners' && <div className="pd-nav-group">{subs.map((s) => link(s, true))}</div>}
            </div>
          ))}
        </nav>
      </aside>
      <div className="pd-scrim" onClick={() => setMenu(false)} aria-hidden="true" />
      <div className="pd-main">
        <header className="pd-top">
          <button type="button" ref={burgerRef} className="pd-icon-btn pd-burger" onClick={() => setMenu(true)} aria-label={L.nav.menu} aria-controls="pd-side" aria-expanded={menu}>
            <Menu size={18} aria-hidden="true" />
          </button>
          <div className="pd-top-title">{path === '/admin' ? <h1>{title}</h1> : <p className="pd-top-name">{title}</p>}</div>
          <div className="pd-pop-wrap" ref={meRef}>
            <button type="button" className="pd-me" onClick={() => setMe((m) => !m)} aria-expanded={me}>
              <span className="pd-avatar" aria-hidden="true">{(email || '?').trim().charAt(0).toUpperCase()}</span>
              <span className="pd-me-mail">{email}</span>
              <ChevronDown size={16} aria-hidden="true" />
            </button>
            {me && (
              <div className="pd-pop pd-menu">
                <p className="pd-pop-title pd-me-full">{email}</p>
                <form action="/auth/signout" method="post">
                  <button type="submit">
                    <LogOut size={16} aria-hidden="true" />
                    {L.profile.logout}
                  </button>
                </form>
              </div>
            )}
          </div>
        </header>
        {children}
      </div>
    </div>
  );
}
