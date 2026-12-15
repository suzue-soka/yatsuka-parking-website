'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';

/**
 * Header row (logo) and main menu.
 * Phones and tablets (under 900px): the menu sits behind one ☰ button, so the first screen shows
 * the hero (owner, 2026-12-10). Computers: every item stays visible, as before.
 * Order: driver items first, shop items last (owner, 2026-12-10); on computers only the login sits on the right (2026-12-15).
 */
export default function HeaderNav({ brand, driverLinks, account, labels }) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  const btnRef = useRef(null);
  // Escape closes the open menu and returns the keyboard to its button
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      btnRef.current?.focus();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);
  const item = (l) => (
    <Link key={l.href} href={l.href} className={l.cls}>
      {l.label}
    </Link>
  );
  return (
    <>
      <header className="header">
        <div className="wrap header-inner">
          {brand}
          <button
            type="button"
            ref={btnRef}
            className="menu-btn"
            aria-expanded={open}
            aria-controls="main-menu"
            aria-label={open ? labels.close : labels.open}
            onClick={() => setOpen((v) => !v)}
          >
            <span className="menu-btn-icon" aria-hidden="true">{open ? '✕' : '☰'}</span>
            <span className="menu-btn-label" aria-hidden="true">{labels.menu}</span>
          </button>
        </div>
      </header>
      {/* Any link in the menu closes it, also the shop links drawn by ToolbarAccount (same-page anchors do not reload) */}
      <nav id="main-menu" className={`toolbar${open ? ' is-open' : ''}`} aria-label={labels.mainMenu} onClick={(e) => e.target.closest('a') && close()}>
        <div className="wrap toolbar-inner">
          {driverLinks.map(item)}
          <span className="toolbar-shop">{account}</span>
        </div>
      </nav>
    </>
  );
}
