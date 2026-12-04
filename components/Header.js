import Link from 'next/link';
import Image from 'next/image';
import { getContent } from '@/lib/content';
import { href } from '@/lib/i18n';
import LanguageSwitcher from '@/components/LanguageSwitcher';
import ToolbarAccount from '@/components/ToolbarAccount';

export default function Header({ lang = 'ja', app = false }) {
  const c = getContent(lang);
  const home = href(lang, '/');
  const anchor = (id) => `${home}#${id}`;
  const links = [
    { href: anchor('rates'), label: c.nav.rates },
    { href: anchor('calc'), label: c.nav.calc, cls: 'nav-calc' }, // hidden on PC, where the calculator sits beside the rates
    // 提携店舗 lands on the 提携店舗のご案内 heading, with the drivers' card under it (owner, 2026-12-04); shops apply through the separate link below
    { href: anchor('partners'), label: c.nav.partners },
    // Same order as the sections on the page: MONTHLY above ACCESS (owner, 2026-11-27)
    { href: anchor('monthly'), label: c.nav.monthly },
    { href: anchor('access'), label: c.nav.access },
    { href: anchor('support'), label: c.nav.support },
    { href: href(lang, '/partners'), label: c.nav.partnerApply },
  ];

  return (
    <>
    <LanguageSwitcher lang={lang} label={c.nav.language} app={app} />
    <header className="header">
      <div className="wrap header-inner">
        <Link href={home} className="brand" aria-label={`${c.name} ${c.nav.toTop}`}>
          <Image className="brand-logo logo-sp" src="/images/logo-lockup.svg" alt={c.name} width={249} height={52} priority unoptimized />
          <Image className="brand-logo logo-pc" src="/images/logo-lockup-level.svg" alt={c.name} width={287} height={35} priority unoptimized />
        </Link>
      </div>
    </header>
    <nav className="toolbar" aria-label={c.nav.mainMenu}>
      <div className="wrap toolbar-inner">
        {links.map((l) => (
          <Link key={l.href} href={l.href} className={l.cls}>
            {l.label}
          </Link>
        ))}
        <ToolbarAccount lang={lang} labels={{ login: c.nav.login, myPage: c.nav.myPage, admin: c.nav.adminPage, logout: c.nav.logout }} />
      </div>
    </nav>
    </>
  );
}
