'use client';

import { useState } from 'react';
import Link from 'next/link';

/**
 * Header row (logo) and main menu.
 * Phones and tablets (under 900px): the menu sits behind one ☰ button, so the first screen shows
 * the hero (owner, 2026-12-10). Computers: every item stays visible, as before.
 * Order: driver items first, shop items last (owner, 2026-12-10).
 */
export default function HeaderNav({ brand, driverLinks, shopLinks, account, labels }) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  const item = (l) => (
    <Link key={l.href} href={l.href} className={l.cls} onClick={close}>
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
      <nav id="main-menu" className={`toolbar${open ? ' is-open' : ''}`} aria-label={labels.mainMenu}>
        <div className="wrap toolbar-inner">
          {driverLinks.map(item)}
          <span className="toolbar-shop">
            {shopLinks.map(item)}
            {account}
          </span>
        </div>
      </nav>
    </>
  );
}
