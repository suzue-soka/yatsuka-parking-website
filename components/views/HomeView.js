import { Fragment } from 'react';
import { facilityIconSvg } from '@/lib/facility-icons';
import PartnerProgram from '@/components/PartnerProgram';
import { vehicleLimitIconSvg } from '@/lib/vehicle-limit-icons';
import Image from 'next/image';
import Link from 'next/link';
import PartnerLogoBox from '@/components/PartnerLogoBox';
import FeeCalculator from '@/components/FeeCalculator';
import FacilityGrid from '@/components/FacilityGrid';
import ServiceContact from '@/components/ServiceContact';
import { SITE } from '@/lib/site';
import { getContent } from '@/lib/content';
import { href } from '@/lib/i18n';
import { sortedNews, formatNewsDate } from '@/lib/news';
import { programText } from '@/lib/content/program';
import { AMANO_PLATE_NOT_READ_CONFIRMED } from '@/lib/content/pending';
import { markDate } from '@/lib/mark-date';

// Payment-method cards: shown in RATES on PC, in FACILITY on phones and tablets.
const PAY_ICONS = ['card', 'emoney', 'cash'];

// Line drawings of the three monthly steps: check availability, apply, contract and start (owner's
// preview of 2026-12-05, after the Park Direct flyer he supplied)
const STEP_PICS = [
  <svg key="a" viewBox="0 0 56 56" fill="none" stroke="#003870" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="8" y="10" width="26" height="34" rx="4" /><path d="M16 34V20h6a4.5 4.5 0 0 1 0 9h-6" /><circle cx="38" cy="36" r="9" stroke="#f27420" fill="#fff" /><path d="M44.5 42.5 50 48" stroke="#f27420" /></svg>,
  <svg key="b" viewBox="0 0 56 56" fill="none" stroke="#003870" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="10" y="8" width="28" height="38" rx="4" /><path d="M17 18h14M17 25h14M17 32h8" /><path d="M30 44l3-9 13-13 6 6-13 13z" stroke="#f27420" fill="#fff" /></svg>,
  <svg key="c" viewBox="0 0 56 56" fill="none" aria-hidden="true"><defs><clipPath id="step3-mark"><path clipRule="evenodd" d="M0,180 V92 A145,92 0 0 1 290,92 V180 C262,154 196,152 153,175 L145,187 L137,175 C94,152 28,154 0,180 Z M106,37 Q106,32 111,32 H160 A34,34 0 0 1 160,100 H125 V131 Q125,136 120,136 H111 Q106,136 106,131 Z M125,51 H160 A15,15 0 0 1 160,81 H125 Z M84,188 H206 Q212,188 216,193 L276,256 Q290,258 290,274 V393 Q290,400 283,400 H225 Q218,400 218,393 V362 H72 V393 Q72,400 65,400 H7 Q0,400 0,393 V274 Q0,258 14,256 L74,193 Q78,188 84,188 Z M88,196 H202 L259,252 H31 Z M50,283 A24,24 0 1 0 98,283 A24,24 0 1 0 50,283 ZM55,283 A19,19 0 1 0 93,283 A19,19 0 1 0 55,283 ZM59,286 A15,15 0 0 1 89,286 H82 A8,8 0 0 0 66,286 Z M192,283 A24,24 0 1 0 240,283 A24,24 0 1 0 192,283 ZM197,283 A19,19 0 1 0 235,283 A19,19 0 1 0 197,283 ZM201,286 A15,15 0 0 1 231,286 H224 A8,8 0 0 0 208,286 Z M20,288 V300 A33,33 0 0 0 53,333 H237 A33,33 0 0 0 270,300 V288 A3,3 0 0 0 264,288 V300 A27,27 0 0 1 237,327 H53 A27,27 0 0 1 26,300 V288 A3,3 0 0 0 20,288 Z" /></clipPath></defs><g transform="translate(7 6) scale(0.11)"><path clipPath="url(#step3-mark)" stroke="#003870" strokeWidth="34" strokeLinejoin="round" d="M0,180 V92 A145,92 0 0 1 290,92 V180 C262,154 196,152 153,175 L145,187 L137,175 C94,152 28,154 0,180 Z M106,37 Q106,32 111,32 H160 A34,34 0 0 1 160,100 H125 V131 Q125,136 120,136 H111 Q106,136 106,131 Z M125,51 H160 A15,15 0 0 1 160,81 H125 Z M84,188 H206 Q212,188 216,193 L276,256 Q290,258 290,274 V393 Q290,400 283,400 H225 Q218,400 218,393 V362 H72 V393 Q72,400 65,400 H7 Q0,400 0,393 V274 Q0,258 14,256 L74,193 Q78,188 84,188 Z M88,196 H202 L259,252 H31 Z M50,283 A24,24 0 1 0 98,283 A24,24 0 1 0 50,283 ZM55,283 A19,19 0 1 0 93,283 A19,19 0 1 0 55,283 ZM59,286 A15,15 0 0 1 89,286 H82 A8,8 0 0 0 66,286 Z M192,283 A24,24 0 1 0 240,283 A24,24 0 1 0 192,283 ZM197,283 A19,19 0 1 0 235,283 A19,19 0 1 0 197,283 ZM201,286 A15,15 0 0 1 231,286 H224 A8,8 0 0 0 208,286 Z M20,288 V300 A33,33 0 0 0 53,333 H237 A33,33 0 0 0 270,300 V288 A3,3 0 0 0 264,288 V300 A27,27 0 0 1 237,327 H53 A27,27 0 0 1 26,300 V288 A3,3 0 0 0 20,288 Z" /></g><circle cx="46" cy="12" r="8" stroke="#f27420" strokeWidth="2.2" fill="#fff" /><path d="M42.2 12.2l2.6 2.6 4.6-5.2" stroke="#f27420" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>,
];

// aside: shown on the title's row, aligned right (MONTHLY: Park Direct contact, owner 2026-12-04)
function SectionHead({ kicker, title, id, aside }) {
  if (!aside) {
    return (
      <div className="section-head">
        <p className="kicker">{kicker}</p>
        <h2 id={id}>{title}</h2>
      </div>
    );
  }
  return (
    <div className="section-head section-head-aside">
      <div>
        <p className="kicker">{kicker}</p>
        <h2 id={id}>{title}</h2>
      </div>
      {aside}
    </div>
  );
}

// Big price with the currency in small type: "100円", "¥100", "100日元"
function Price({ lang, value }) {
  if (lang === 'en') {
    return (
      <>
        <span className="small">¥</span>
        {value}
      </>
    );
  }
  return (
    <>
      {value}
      <span className="small">{lang === 'zh' ? '日元' : '円'}</span>
    </>
  );
}

function jsonLd(c, lang) {
  const data = {
    '@context': 'https://schema.org',
    '@type': 'ParkingFacility',
    name: c.name,
    alternateName: lang === 'ja' ? undefined : SITE.nameJa,
    description: c.description,
    url: `${SITE.url}${href(lang, '/') === '/' ? '' : href(lang, '/')}`,
    inLanguage: lang === 'zh' ? 'zh-Hans' : lang,
    image: `${SITE.url}/images/hero-wide.jpg`,
    telephone: SITE.telIntl,
    address: {
      '@type': 'PostalAddress',
      addressCountry: 'JP',
      addressRegion: SITE.address.region,
      addressLocality: SITE.address.locality,
      streetAddress: SITE.address.street,
    },
    openingHoursSpecification: {
      '@type': 'OpeningHoursSpecification',
      dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
      opens: '00:00',
      closes: '23:59',
    },
    maximumAttendeeCapacity: SITE.capacity,
    paymentAccepted: 'Cash, Credit Card, IC card (PASMO, Suica)',
    amenityFeature: [
      { '@type': 'LocationFeatureSpecification', name: 'EV charging', value: true },
      { '@type': 'LocationFeatureSpecification', name: 'Restroom', value: true },
      { '@type': 'LocationFeatureSpecification', name: 'Wheelchair-accessible parking', value: true },
    ],
    parentOrganization: { '@type': 'Organization', name: c.owner.name, telephone: SITE.telIntl },
  };
  if (SITE.geo) data.geo = { '@type': 'GeoCoordinates', latitude: SITE.geo.lat, longitude: SITE.geo.lng };
  // Escape "<" so the JSON can never close the script tag.
  return JSON.stringify(data).replace(/</g, '\\u003c');
}

// Amounts in FAQ questions and answers never break across lines (project rule).
const FAQ_KEEP = /([\d,]+(?:円札|円|日元|-yen))/;
const faqText = (t) => t.split(FAQ_KEEP).map((part, j) => (j % 2 ? <span key={j} style={{ whiteSpace: 'nowrap' }}>{part}</span> : <span key={j}>{markDate(part)}</span>));
const NOTE_KEEP = /(\d+分\d+円|¥[\d,]+ per \d+ min|每\d+分钟[\d,]+日元|[\d,]+円|[\d,]+日元|\d+ minutes|\d+分钟|\d+分|\d{1,2}:\d{2}[〜–]\d{1,2}:\d{2})/;

export default function HomeView({ lang = 'ja' }) {
  const c = getContent(lang);
  const news = sortedNews(lang).slice(0, 3);
  const hl = lang === 'zh' ? 'zh-CN' : lang;
  const mapsEmbed = `https://www.google.com/maps?q=${encodeURIComponent(SITE.mapsQuery)}&hl=${hl}&output=embed`;
  const mapsDirections = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(SITE.mapsQuery)}&hl=${hl}`;
  const tel = lang === 'ja' ? SITE.tel : SITE.telIntl;

  // News list: phones keep it under the facility cards; PC shows it under MONTHLY (owner, 2026-11-20).
  const newsSection = (hid, cls) => (
        <section className={`wrap section ${cls}`} aria-labelledby={hid}>
          <SectionHead kicker="NEWS" title={c.news.title} id={hid} />
          <ul className="news-list">
            {news.map((n) => (
              <li key={n.slug}>
                <Link href={href(lang, `/news/${n.slug}`)}>
                  <span className="num small muted">{formatNewsDate(n.date)}</span>
                  <span className={`badge ${n.category}`}>{c.news.categories[n.category] || n.category}</span>
                  <span>{markDate(n.title)}</span>
                </Link>
              </li>
            ))}
          </ul>
          <p className="small">
            <Link href={href(lang, '/news')}>{c.news.all}</Link>
          </p>
        </section>
  );

  return (
    // Order: hero, then the hourly area (RATES before VEHICLES on every screen size, owner 2026-12-10).
    <div className="home-flow">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(c, lang) }} />

      <section className="hero">
        <div className="wrap hero-inner">
          <div>
            <p className="eyebrow">
              {/* Each part stays on one line, so 「3分」 never breaks (owner rule: numbers never break) */}
              {c.hero.eyebrow.split(' ').map((part, i) => (
                <Fragment key={i}>
                  {i ? ' ' : ''}
                  <span className="nowrap-part">{part}</span>
                </Fragment>
              ))}
            </p>
            <h1>
              {/* 月極 and 時間貸し lead to their sections (owner, 2026-12-10): they looked like links but were not */}
              {c.hero.h1.map((line, i) =>
                i >= 2 ? (
                  <span key={line} className="h1-line h1-sub">
                    <a href={i === 2 ? '#monthly' : '#rates'}>{line}</a>
                  </span>
                ) : (
                  <span key={line} className="h1-line">
                    {line}
                  </span>
                )
              )}
            </h1>
            <p className="lead">{c.hero.lead}</p>
          </div>
          <div className="hero-photo">
            <Image src="/images/hero.jpg" alt={c.hero.imgAlt} fill priority sizes="(min-width: 700px) 50vw, 100vw" />
          </div>
        </div>
      </section>

      {/* Three service areas, each on its own light background: hourly, monthly, partner stores
          (owner, 2026-12-14). FACILITY, ACCESS, NEWS and FAQ serve everyone and keep the plain one. */}
      <div className="service-area area-hourly">
      <section id="rates" className="wrap section" aria-labelledby="rates-h">
        <SectionHead kicker="RATES" title={c.rates.title} id="rates-h" />
        <div className="rates-layout">
        <div className="rates-left">
        <p className="rates-sub rates-sub-row">
          <strong>
            <span className="rates-mobile">{c.rates.subtitle}</span>
            <span className="rates-pc">{c.rates.subtitlePc ?? c.rates.subtitle}</span>
          </strong>
          <span className="rates-pc rates-tax">{c.rates.taxPc ?? c.rates.notes[0]}</span>
        </p>
        <div className="grid rate-cards">
          {c.rates.cards.map((r) => (
            <div key={r.key} className={`card rate${r.accent ? ' accent' : ''}`}>
              <div className="row">
                <strong>{r.band}</strong>
                <span className="num muted small">{r.hours}</span>
              </div>
              <div className="rate-body">
              <div className="price">
                <Price lang={lang} value={r.price} /> <span className="small muted"><span className="per-slash">/ </span>{String(r.per).match(/^[\d,.]+/)?.[0] ?? ''}<span className="per-unit">{String(r.per).replace(/^[\d,.]+/, '')}</span></span>
              </div>
              <div className="cap">
                <span className="cap-label">{c.rates.max}</span>{' '}
                <strong className="num">
                  <Price lang={lang} value={r.cap} />
                </strong>
              </div>
              </div>
            </div>
          ))}
        </div>
        <div className="notes">
          {c.rates.notes.map((n, i) => (
            <span key={n} className={i === 1 ? 'note-pay' : i === 0 ? 'note-tax' : undefined}>
              {/* Amounts and times never break across lines (project rule). */}
              {n.split(NOTE_KEEP).map((part, j) => (j % 2 ? <span key={j} style={{ whiteSpace: 'nowrap' }}>{part}</span> : <span key={j}>{markDate(part)}</span>))}
            </span>
          ))}
        </div>
        {/* Payment methods under the rate cards, at their width: on PC three tiles side by side that fill the
            column down to the bottom of the simulator (owner, 2026-12-10; replaces the full-width row of PR 191).
            Cash first: the only method in use until 2027-02-02. Phones and tablets: one row per method. */}
        <div id="pay" className="pc-only pay-block">
          <p className="rates-sub rates-sub-row pay-head">
            <strong>{c.rates.payTitle}</strong>
            <span className="rates-tax">{[c.rates.payAt, ...c.rates.payFoot].join(lang === 'en' ? ' · ' : lang === 'ja' ? '' : '・')}</span>
          </p>
          <div className="card pay-card">
            <div className="pay-items">
            {['cash', 'card', 'emoney']
              .map((k) => c.facility.items.find((a) => a.icon === k))
              .filter(Boolean)
              .map((a) => (
                <div key={a.t} className="pay-item">
                  <span className="facility-icon" dangerouslySetInnerHTML={{ __html: facilityIconSvg(a.icon) }} />
                  <div className="pay-name">
                    <strong>{a.t}</strong>
                    {a.note && <div className="small facility-note">{markDate(a.note)}</div>}
                  </div>
                  <div className="pay-brands">
                    {/* Cash has no start date: one sentence, "1,000円札と硬貨がご利用いただけます。" (owner, 2026-11-27; のみ changed to が 2026-12-05) */}
                    {(a.icon === 'cash' ? [c.rates.payCash] : a.brands ?? [a.d]).map((b, i, all) => (
                      <span key={b} className={a.icon === 'cash' ? 'pay-sentence' : undefined}>
                        {b}
                        {i < all.length - 1 ? (lang === 'en' ? ', ' : lang === 'zh' ? '、' : '・') : ''}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
        </div>

        <div id="calc" className="rates-calc" aria-label={c.calc.title}>
          <p className="rates-sub rates-sub-row rates-pc">
            <strong>{c.calc.title}</strong>
            <span className="rates-tax">{c.calc.pcNote}</span>
          </p>
          <div className="card">
            <div className="rates-mobile">
              <h3 style={{ margin: 0, fontSize: 20 }}>{c.calc.title}</h3>
              <p className="small muted" style={{ margin: '4px 0 0' }}>
                {c.calc.intro}
              </p>
            </div>
            <FeeCalculator lang={lang} />
          </div>
        </div>
        </div>
      </section>

      {/* Vehicle limits as on the entrance sign, right after RATES: drivers look for the price first
          (owner, 2026-12-10; was above RATES, owner 2026-11-27). */}
      <section id="vehicles" className="wrap section pc-only" aria-labelledby="veh-pc-h">
        <SectionHead kicker="VEHICLES" title={c.vehicles.limitsTitle} id="veh-pc-h" />
        <div className="veh-strip">
          {c.vehicles.limits.map((v) => (
            <div key={v.icon} className="veh-tile">
              <span className="facility-icon" dangerouslySetInnerHTML={{ __html: vehicleLimitIconSvg(v.icon) }} />
              <div>
                <div className="veh-label">{v.label}</div>
                <strong className="veh-value">{v.value}</strong>
              </div>
            </div>
          ))}
        </div>
        <p className="small veh-other">{c.vehicles.ng.join(c.vehicles.sep)}</p>
      </section>

      {/* For hourly customers, not for partners: which shops cover the parking fee. Stays under RATES and above MONTHLY (owner, 2026-12-04, after PR 87 moved it and was undone). Card with no title; its title moved to the recruitment section below (owner, 2026-11-30). The list is filled once shops agree to be listed (permission_a). */}
      <section id="partner-stores" className="wrap section" aria-label={c.partnersPage.title}>
        {/* Full width so it lines up with the cards above (owner, 2026-11-30) */}
        <div className="card prose" style={{ maxWidth: 'none' }}>
          <p style={{ marginTop: 0 }}>{c.partnersPage.intro}</p>
          <PartnerLogoBox c={c} />
        </div>
      </section>

      {/* SUPPORT: AMS's contact line, the same pattern as Park Direct's and Suzue's (owner, 2026-12-05;
          was a slim navy band with the AMS mark on the title's row, 2026-12-04). It closes the hourly
          part: RATES, the partners logo box, then this. The phone number and the site number stay
          together: both are needed to reach AMS. */}
      <section id="support" className="wrap section" aria-labelledby="sup-h">
        <SectionHead kicker="SUPPORT" title={c.help.title} id="sup-h" />
        <ServiceContact
          label={c.contactLabel}
          logo={<img className="co-img co-img-ams" src="/images/ams-support-center.png" alt={c.support.name} width={640} height={228} />}
          name={c.support.operator}
          hours={c.help.hoursShort}
          note={c.help.intercom}
          chip={{ label: c.help.siteNoLabel, value: SITE.amsSiteNo }}
          tel={c.support.tel}
          telHref={c.support.telHref}
        />
      </section>
      </div>

      <div className="service-area area-monthly">
      <section id="monthly" className="wrap section" aria-labelledby="monthly-h">
        <SectionHead kicker="MONTHLY" title={c.monthly.title} id="monthly-h" />
        {/* Everything inside one frame (owner, 2026-11-27) */}
        <div className="card monthly-card">
          <div>
            {/* Outlined panel with the label on its top edge and the price as the largest element (owner's preview, 2026-12-05) */}
            <div className="m-price">
              <span className="m-tab">{c.monthly.fee}</span>
              <div className="m-fee">
                <strong className="num">{c.yen(SITE.monthlyFee)}</strong>
                <span className="small muted">{c.monthly.feeNote}</span>
              </div>
              <div className="m-init">
                {c.monthly.initial} <strong className="num">{c.yen(SITE.monthlyInitial)}</strong>
                <span className="small muted">{c.monthly.initialNote}</span>
              </div>
            </div>
            <ul className="tags" style={{ marginTop: 12 }}>
              {c.monthly.tags.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          </div>
          <div className="monthly-apply">
            <strong>{c.monthly.stepsTitle}</strong>
            <ol>
              {c.monthly.steps.map((s, i) => (
                <li key={s}>
                  <span className="m-txt">{s}</span>
                  <span className="m-pic">{STEP_PICS[i]}</span>
                </li>
              ))}
            </ol>
            <a className="btn btn-primary btn-ext" href={SITE.parkDirectUrl} target="_blank" rel="noopener noreferrer">
              {c.monthly.cta}
              {/* External link symbol: the button opens Park Direct's site (owner, 2026-12-04) */}
              <svg className="ext-icon" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M10 5H6a1 1 0 0 0-1 1v12a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-4" />
                <path d="M14 4h6v6" />
                <path d="M20 4l-9 9" />
              </svg>
            </a>
          </div>
        </div>
        {/* Park Direct's contact line under the card, the same pattern as AMS's and Suzue's (owner, 2026-12-05;
            was on the title's row, 2026-12-04). Logo supplied by Park Direct with permission to use it on this site (owner, 2026-11-27). */}
        <ServiceContact
          label={c.contactLabel}
          logo={<img className="co-img co-img-pd" src="/images/park-direct-logo.png" alt="Park Direct" width={612} height={112} />}
          name={c.monthly.company}
          hours={c.monthly.telHours}
          tel={SITE.parkDirectTel}
          telHref={SITE.parkDirectTelHref}
          telLabel={`Park Direct ${c.monthly.telLabel} ${SITE.parkDirectTel}`}
        />
      </section>
      </div>

      <div className="service-area area-partners">
      <section id="partners" className="wrap section" aria-labelledby="partners-h">
        {/* Title moved here from the drivers' partner-store card (owner, 2026-11-30) */}
        <SectionHead kicker="PARTNER STORES" title={c.partnersPage.title} id="partners-h" />
        {/* The whole program on the front page, as a bento of tiles; the form is the second page
            (owner, 2026-12-07). Before: a navy card with the headline, four benefits and one button.
            The four benefit tiles are gone: the navy card says them (owner, 2026-12-07). */}
        <PartnerProgram lang={lang} />
        {/* Suzue's contact line under the frame, the same pattern as AMS's and Park Direct's (owner, 2026-12-05).
            The logo is a vector trace of the owner's own file, Logo_Suzue2018.psd (owner, 2026-12-06). */}
        {/* #contact: target of the footer's "contact the operator" link */}
        <div id="contact" style={{ scrollMarginTop: 80 }}>
        <ServiceContact
          label={c.contactLabel}
          logo={<img className="co-img co-img-suzue" src="/images/suzue-logo.svg" alt="" width={526} height={150} />}
          name={c.owner.name}
          hours={c.partnerBand.hours}
          tel={tel}
          telHref={SITE.telHref}
        />
        </div>
      </section>
      </div>

      {/* FACILITY placed above ACCESS (owner, 2026-11-30; directly above it, after the partner section, 2026-12-14) */}
      <section id="facility" className="wrap section" aria-labelledby="facility-h">
        <SectionHead kicker="FACILITY" title={c.facility.title} id="facility-h" />
        <FacilityGrid
          items={c.facility.items.map((a) => ({ ...a, svg: facilityIconSvg(a.icon) }))}
          labels={{ showAll: c.facility.showAll(c.facility.items.filter((a) => !PAY_ICONS.includes(a.icon)).length), showLess: c.facility.showLess }}
        />
      </section>

      <section id="access" className="wrap section" aria-labelledby="access-h">
        <SectionHead kicker="ACCESS" title={c.access.title} id="access-h" />
        <div className="grid" style={{ alignItems: 'start' }}>
          <div className="card">
            <p style={{ marginTop: 0 }}>
              <strong>{c.addressFull}</strong>
            </p>
            <ul>
              {c.access.items.map((i) => (
                <li key={i} className={i.includes('2.10') ? 'rates-mobile' : undefined}>
                  {markDate(i)}
                </li>
              ))}
            </ul>
            {c.access.navNote && (
              <p className="small">
                {c.access.navNote}
                <br />
                <strong lang="ja">{SITE.addressJa}</strong>
                <br />
                TEL <strong className="num">{SITE.tel}</strong>
              </p>
            )}
            <a className="btn btn-primary" href={mapsDirections} target="_blank" rel="noopener noreferrer">
              {c.access.directions}
            </a>
          </div>
          <iframe className="map" title={c.access.mapTitle} src={mapsEmbed} loading="lazy" referrerPolicy="no-referrer-when-downgrade" />
        </div>
      </section>

      {news.length > 0 && newsSection('news-h-pc', 'rates-pc')}

      <section id="faq" className="wrap section faq" aria-labelledby="faq-h">
        <SectionHead kicker="FAQ" title={c.faq.title} id="faq-h" />
        {/* Grouped by what the visitor is doing; each answer is short and links to the section that holds the facts (owner, 2026-12-10) */}
        <div className="faq-groups">
          {c.faq.groups.map((g, i) => (
            <div key={i} className="faq-group">
              {g.items.map((f) => (
                <details key={f.q}>
                  <summary>
                    {/* One span: summary is a flex row, so loose text and date spans would become separate columns */}
                    <span>{faqText(f.q)}</span>
                  </summary>
                  <p>
                    {faqText(f.a)}
                    {AMANO_PLATE_NOT_READ_CONFIRMED && f.aPending && <> {faqText(f.aPending)}</>}
                    {f.link && (
                      <>
                        {' '}
                        <a className="faq-link" href={f.link.href}>
                          {f.link.label}
                          <span aria-hidden="true"> →</span>
                        </a>
                      </>
                    )}
                  </p>
                </details>
              ))}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
