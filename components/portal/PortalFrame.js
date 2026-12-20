'use client';

// Partner portal frame (owner, 2026-12-10): sidebar on desktop, slide-in menu on phones, a top bar
// with the welcome line (dashboard only), the bell and the profile menu. Icons: lucide-react.
import { portalDash } from '@/lib/content/portal-dash';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LayoutDashboard, ChartLine, Receipt, Printer, MessageCircle, Store, BookOpen, ScrollText, Bell, PanelLeft, X, ChevronDown, LogOut } from 'lucide-react';
import IdleWatch from '@/components/IdleWatch';
import { markNoticesSeen } from '@/app/(app)/portal/actions';

const MAIN = [
  ['/portal', 'overview', LayoutDashboard],
  ['/portal/usage', 'usage', ChartLine],
  ['/portal/invoices', 'invoices', Receipt],
  ['/portal/billing', 'machines', Printer, ['/portal/settings']],
  ['/portal/inquiries', 'inquiries', MessageCircle],
  ['/portal/company', 'store', Store, ['/portal/account']],
];
const REF = [
  ['/portal/guide', 'guide', BookOpen],
  ['/portal/terms', 'terms', ScrollText],
];

function useOutside(ref, open, close) {
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => {
      if (ref.current && !ref.current.contains(e.target)) close();
    };
    const onKey = (e) => e.key === 'Escape' && close();
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [ref, open, close]);
}

export default function PortalFrame({ lang, name, code, email, notices, hide = [], children }) {
  const L = portalDash(lang);
  const path = usePathname() || '';
  const [menu, setMenu] = useState(false);
  const [bell, setBell] = useState(false);
  const [me, setMe] = useState(false);
  const [unread, setUnread] = useState(notices.filter((n) => n.unread).length);
  const bellRef = useRef(null);
  const meRef = useRef(null);
  useOutside(bellRef, bell, () => setBell(false));
  useOutside(meRef, me, () => setMe(false));
  useEffect(() => setMenu(false), [path]);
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

  // A flat-fee shop with usage hidden and no invoices gets no Usage / Invoices items (owner, 2026-12-16)
  const main = MAIN.filter(([, key]) => !hide.includes(key));
  const all = [...main, ...REF];
  const score = ([href, , , also = []]) => Math.max(...[href, ...also].map((h) => (path === h || path.startsWith(`${h}/`) ? h.length : -1)));
  const current = all.filter((l) => score(l) >= 0).sort((a, b) => score(b) - score(a))[0]?.[0];
  const item = ([href, key, Icon]) => (
    <Link key={href} href={href} className={`pd-nav-item${href === current ? ' is-current' : ''}`} aria-current={href === current ? 'page' : undefined}>
      <Icon size={18} aria-hidden="true" />
      <span>{L.nav[key]}</span>
    </Link>
  );
  const openBell = () => {
    setBell((b) => !b);
    setMe(false);
    if (unread) {
      setUnread(0);
      markNoticesSeen().catch(() => {});
    }
  };
  const isHome = path === '/portal';

  return (
    <div className={`pd-shell${menu ? ' is-menu' : ''}`}>
      <IdleWatch />
      <aside className="pd-side" id="pd-side" aria-label={L.nav.menu}>
        <button type="button" ref={closeRef} className="pd-icon-btn pd-side-close" onClick={() => setMenu(false)} aria-label={L.nav.close}>
          <X size={18} aria-hidden="true" />
        </button>
        <nav className="pd-nav">
          {main.map(item)}
          <div className="pd-nav-sep" />
          <p className="pd-nav-cap">{L.nav.ref}</p>
          {REF.map(item)}
        </nav>
      </aside>
      <div className="pd-scrim" onClick={() => setMenu(false)} aria-hidden="true" />
      <div className="pd-main">
        <header className="pd-top">
          {/* Named, so that it is not mistaken for the website's own menu button above it (audit P15) */}
          <button type="button" ref={burgerRef} className="pd-icon-btn pd-burger is-named" onClick={() => setMenu(true)} aria-label={L.nav.menu} aria-controls="pd-side" aria-expanded={menu}>
            <PanelLeft size={18} aria-hidden="true" />
            <span>{L.nav.portal}</span>
          </button>
          <div className="pd-top-title">
            {isHome ? <h1>{L.welcome(name)}</h1> : <p className="pd-top-name">{name}</p>}
            {/* Partner ID only on the dashboard: 店舗情報 shows it in its own line (one fact once per page). */}
            {isHome && (
              <p className="pd-top-sub">
                {L.partnerId} <span className="num">{code}</span>
              </p>
            )}
          </div>
          <div className="pd-pop-wrap" ref={bellRef}>
            <button type="button" className="pd-icon-btn" onClick={openBell} aria-expanded={bell} aria-label={L.bell.label(unread)}>
              <Bell size={18} aria-hidden="true" />
              {unread > 0 && <span className="pd-dot" />}
            </button>
            {bell && (
              <div className="pd-pop pd-bell" role="dialog" aria-label={L.bell.title}>
                <p className="pd-pop-title">{L.bell.title}</p>
                {notices.length === 0 && <p className="small muted">{L.bell.none}</p>}
                <ul>
                  {notices.slice(0, 8).map((n, i) => (
                    <li key={i} className={n.unread ? 'is-unread' : undefined}>
                      <Link href={n.href} onClick={() => setBell(false)}>
                        <span>{n.text}</span>
                        <time className="num">{n.date}</time>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
          <div className="pd-pop-wrap" ref={meRef}>
            <button type="button" className="pd-me" onClick={() => { setMe((m) => !m); setBell(false); }} aria-expanded={me} aria-label={`${L.profile.label} ${email || ''}`}>
              <span className="pd-avatar" aria-hidden="true">{(name || email || '?').trim().charAt(0)}</span>
              <span className="pd-me-mail">{email}</span>
              <ChevronDown size={16} aria-hidden="true" />
            </button>
            {me && (
              <div className="pd-pop pd-menu">
                <p className="pd-pop-title pd-me-full">{email}</p>
                <Link href="/portal/company" onClick={() => setMe(false)}>
                  <Store size={16} aria-hidden="true" />
                  {L.profile.store}
                </Link>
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
