import Link from 'next/link';
import Image from 'next/image';
import { getContent } from '@/lib/content';
import { href } from '@/lib/i18n';
import { SITE } from '@/lib/site';
import { programText } from '@/lib/content/program';

/**
 * Site footer (proposal 2026-12-11): brand, three headed link groups, legal bar.
 * Groups follow the menu order (owner, 2026-12-10): drivers first, shops last.
 * Brand column: address and Suzue's phone on every page (owner's choice, 2026-12-11), printed once:
 * the car park and the operator share one address.
 * No cookie settings: the site sets only necessary cookies (language, sign-in, idle sign-out).
 * No social links: the car park has no social accounts. The language switch stays in the header.
 */
export default function Footer({ lang = 'ja' }) {
  const c = getContent(lang);
  const f = c.footer;
  const home = href(lang, '/');
  const L = f.links;
  const groups = [
    {
      id: 'parking',
      title: f.groups.parking,
      links: [
        { href: `${home}#rates`, label: L.rates },
        { href: `${home}#calc`, label: L.calc },
        { href: `${home}#monthly`, label: L.monthly },
        { href: `${home}#access`, label: L.access },
        { href: href(lang, '/news'), label: L.news },
      ],
    },
    {
      id: 'help',
      title: f.groups.help,
      links: [
        { href: `${home}#faq`, label: L.faq },
        { href: `${home}#support`, label: L.support },
        { href: `${home}#contact`, label: L.contact },
      ],
    },
    {
      id: 'shops',
      title: f.groups.shops,
      links: [
        { href: `${home}#partners`, label: L.partners },
        { href: lang === 'ja' ? '/login' : `/login?lang=${lang}`, label: L.login, plain: true },
        { href: href(lang, '/partners/terms'), label: L.partnerTerms || programText(lang).termsTitle },
      ],
    },
  ];
  return (
    <footer className="footer">
      <div className="wrap footer-main">
        <div className="footer-brand">
          <Link href={home} aria-label={c.name}>
            <Image className="logo-pc" src="/images/logo-lockup-level-white.svg" alt={c.name} width={238} height={29} unoptimized />
          </Link>
          <p className="footer-contact">
            {c.addressFull}
            <br />
            <span className="footer-operator">
              {f.operator}
              {/* White version of the Suzue logo next to the company name (owner, 2026-12-11): the approved
                  trace with its dark ink in white and its light tone in 70% white */}
              <img className="footer-suzue" src="/images/suzue-logo-white.svg" alt="" width={526} height={150} />
              {c.owner.name}
            </span>
            <br />
            TEL{' '}
            <a className="nowrap" href={SITE.telHref}>
              {lang === 'ja' ? SITE.tel : SITE.telIntl}
            </a>
            <br />
            <span className="footer-hours">{f.telHours}</span>
          </p>
        </div>
        <nav className="footer-nav" aria-label={f.navLabel}>
          {groups.map((g) => (
            <div key={g.id} className="footer-group">
              <h2 className="footer-h" id={`footer-${g.id}`}>
                {g.title}
              </h2>
              <ul aria-labelledby={`footer-${g.id}`}>
                {g.links.map((l) => (
                  <li key={l.href}>
                    {l.plain ? <a href={l.href}>{l.label}</a> : <Link href={l.href}>{l.label}</Link>}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </div>
      <div className="wrap footer-bottom">
        <ul className="footer-legal">
          <li>
            {/* Japanese only: the Japanese text is the official one */}
            <Link href="/terms">{L.terms}</Link>
          </li>
          <li>
            <Link href={href(lang, '/privacy')}>{L.privacy}</Link>
          </li>
        </ul>
        <p className="footer-copy">© {new Date().getFullYear()} {c.owner.name}</p>
        {f.official && <p className="footer-official">{f.official}</p>}
      </div>
    </footer>
  );
}
