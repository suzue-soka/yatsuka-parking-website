'use client';

import { useEffect } from 'react';

// Adds `is-in` to every [data-reveal] element when it scrolls into view (owner, 2026-12-07: cards that
// reveal themselves while scrolling). Without JavaScript, or with reduced motion, everything is shown:
// the hidden state only applies once this component has marked the page with `reveal-on`.
export default function RevealOnScroll() {
  useEffect(() => {
    const items = [...document.querySelectorAll('[data-reveal]')];
    if (!items.length || !('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    document.documentElement.classList.add('reveal-on');
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add('is-in');
            io.unobserve(e.target);
          }
        });
      },
      { rootMargin: '0px 0px -12% 0px', threshold: 0.15 },
    );
    items.forEach((el) => io.observe(el));
    return () => {
      io.disconnect();
      document.documentElement.classList.remove('reveal-on');
    };
  }, []);
  return null;
}
