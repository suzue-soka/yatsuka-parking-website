import Link from 'next/link';
import Image from 'next/image';
import { getContent } from '@/lib/content';
import { href } from '@/lib/i18n';
import LanguageSwitcher from '@/components/LanguageSwitcher';
import ToolbarAccount from '@/components/ToolbarAccount';
import HeaderNav from '@/components/HeaderNav';

export default function Header({ lang = 'ja', app = false }) {
  const c = getContent(lang);
  const home = href(lang, '/');
  const anchor = (id) => `${home}#${id}`;
  // Driver items first, shop items last (owner, 2026-12-10). Driver items follow the order of the
  // sections on the page: MONTHLY above ACCESS (owner, 2026-11-27).
  const driverLinks = [
    { href: anchor('rates'), label: c.nav.rates },
    { href: anchor('calc'), label: c.nav.calc, cls: 'nav-calc' }, // hidden on PC, where the calculator sits beside the rates
    { href: anchor('monthly'), label: c.nav.monthly },
    { href: anchor('access'), label: c.nav.access },
    { href: anchor('support'), label: c.nav.support },
  ];
  // Shop items depend on who is looking (owner, 2026-12-10): signed out 提携店舗 + ログイン; the application form is
  // reached from the orange button in the 提携店舗のご案内 section. Signed in: only the way to the portal or admin.
  // 提携店舗 lands on the 提携店舗のご案内 heading (owner, 2026-12-04); the hourly customers' store box stays under RATES
  const shopLinks = [{ href: anchor('partners'), label: c.nav.partners }];

  return (
    <>
    <LanguageSwitcher lang={lang} label={c.nav.language} app={app} />
    <HeaderNav
      brand={
        <Link href={home} className="brand" aria-label={`${c.name} ${c.nav.toTop}`}>
          <Image className="brand-logo logo-sp" src="/images/logo-lockup.svg" alt={c.name} width={249} height={52} priority unoptimized />
          <Image className="brand-logo logo-pc" src="/images/logo-lockup-level.svg" alt={c.name} width={287} height={35} priority unoptimized />
        </Link>
      }
      driverLinks={driverLinks}
      account={<ToolbarAccount lang={lang} shopLinks={shopLinks} labels={{ login: c.nav.loginShort, myPage: c.nav.myPage, admin: c.nav.adminPage, logout: c.nav.logout }} />}
      labels={{ menu: c.nav.menu, open: c.nav.menuOpen, close: c.nav.menuClose, mainMenu: c.nav.mainMenu }}
    />
    </>
  );
}
