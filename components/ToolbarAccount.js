'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';

/**
 * Shop items of the toolbar on the public site (owner, 2026-12-10).
 * Signed out: 「提携店舗」 + 「ログイン」. Signed in: only 「提携店舗ページへ」 (admins: 「管理画面へ」) + a small
 * 「ログアウト」 text link; a partner does not need the shop recruitment link.
 * Public pages stay static and fast: the check runs in the visitor's browser, and the
 * Supabase code is only loaded when a sign-in cookie exists.
 */
export default function ToolbarAccount({ lang, shopLinks = [], labels }) {
  const loginHref = lang === 'ja' ? '/login' : `/login?lang=${lang}`;
  const [state, setState] = useState(null); // null = signed out, 'partner' | 'admin' | 'fleet' (Times car share, no shop page)
  const [leaving, setLeaving] = useState(false);
  const path = usePathname() || '';

  useEffect(() => {
    if (!/(^|;\s*)sb-[^=]*-auth-token/.test(document.cookie)) return;
    let alive = true;
    (async () => {
      try {
        const { createClient } = await import('@/lib/supabase/client');
        const supabase = createClient();
        const { data } = await supabase.auth.getSession();
        const user = data?.session?.user;
        if (!user || !alive) return;
        setState('partner');
        const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).maybeSingle();
        if (alive && (profile?.role === 'admin' || profile?.role === 'fleet')) setState(profile.role);
      } catch {
        // stay on the login button
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  if (state) {
    return (
      <span className="toolbar-account">
        {/* Not shown on the page it leads to (owner, 2026-12-11): inside the portal or admin it pointed to itself */}
        {state !== 'fleet' && !path.startsWith(state === 'admin' ? '/admin' : '/portal') && (
          <a className="toolbar-login" href={state === 'admin' ? '/admin' : '/portal'}>
            {state === 'admin' ? labels.admin : labels.myPage}
          </a>
        )}
        <form action="/auth/signout" method="post" onSubmit={() => setLeaving(true)}>
          <button type="submit" className="toolbar-logout" disabled={leaving} aria-busy={leaving}>
            {labels.logout}
          </button>
        </form>
      </span>
    );
  }
  return (
    <span className="toolbar-account">
      {shopLinks.map((l) => (
        <a key={l.href} href={l.href}>
          {l.label}
        </a>
      ))}
      <a className="toolbar-login" href={loginHref}>
        {labels.login}
      </a>
    </span>
  );
}
