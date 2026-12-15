import Image from 'next/image';
import RevealOnScroll from '@/components/RevealOnScroll';
import { SITE } from '@/lib/site';
import { getContent } from '@/lib/content';
import { programText } from '@/lib/content/program';
import { partnerProgramText } from '@/lib/content/partner-program';
import { href } from '@/lib/i18n';
import { markDate } from '@/lib/mark-date';


const pic = { viewBox: '0 0 48 48', fill: 'none', stroke: 'currentColor', strokeWidth: 2.4, strokeLinecap: 'round', strokeLinejoin: 'round' };
const hot = { stroke: '#f27420' };
// Header of each step: a shop icon for the shop, the Suzue logo above its name, Amano by name
// (owner's design, 2026-12-15)
const SHOP_ICON = (
  <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
    <path d="M9 22v19h30V22" />
    <path d="M6 15l4-9h28l4 9z" fill="#f27420" stroke="#f27420" />
    <path d="M6 15c0 4 6 4 6 0 0 4 6 4 6 0 0 4 6 4 6 0 0 4 6 4 6 0 0 4 6 4 6 0 0 4 6 4 6 0" fill="#f27420" stroke="#f27420" />
    <path d="M20 41V30h8v11" />
  </svg>
);
function Who({ w, name }) {
  if (w === 'shop') {
    return (
      <span className="pp-who-co">
        <span className="pp-who-shop" aria-hidden="true">{SHOP_ICON}</span>
        <span className="pp-who-name">{name}</span>
      </span>
    );
  }
  if (w === 'suzue') {
    return (
      <span className="pp-who-co pp-who-stack">
        <img className="pp-who-logo" src="/images/suzue-logo.svg" alt="" width={526} height={150} />
        <span className="pp-who-name">{name}</span>
      </span>
    );
  }
  return (
    <span className="pp-who-co">
      <span className="pp-who-name">{name}</span>
    </span>
  );
}

// Drawings of the recruitment block (owner's design, 2026-12-15): one per card (machine, tickets used,
// usage on a screen, PDF invoice, bank) and the shop with a parked car beside the headline
const HOOK_PICS = [
  <svg key="a" {...pic}><path d="M13 10l16-3v36H13z" /><path d="M29 7l6 3v30l-6 3" /><rect x="17" y="13" width="8" height="8" rx="1" /><path d="M17 28h8" {...hot} strokeWidth="3.4" /><path d="M39 8l3-4M41 13l5-1" {...hot} /></svg>,
  <svg key="b" {...pic}><ellipse cx="11" cy="24" rx="7" ry="3" /><path d="M4 24v12c0 1.7 3.1 3 7 3s7-1.3 7-3V24M4 30c0 1.7 3.1 3 7 3s7-1.3 7-3" /><path d="M23 9h17l-3 31-2.5-2-2.5 2-2.5-2-2.5 2-2.5-2-2.5 2z" fill="#fff" /><path d="M27 15h3v3h-3zM33 15h3v3h-3zM27 21h3v3h-3zM33 21h3" /><circle cx="39" cy="33" r="7" fill="#f27420" stroke="#f27420" /><path d="M35.8 33.2l2.3 2.3 4.1-4.5" stroke="#fff" /></svg>,
  <svg key="c" {...pic}><rect x="9" y="9" width="30" height="21" rx="2" /><path d="M4 37h40l-3-7H7z" /><path d="M17 25v-3M22 25v-6M27 25v-8M32 25v-11" {...hot} strokeWidth="3" /></svg>,
  <svg key="d" {...pic}><path d="M14 20V6h15l8 8v12" /><path d="M29 6v8h8" /><path d="M14 38v4h13" /><rect x="5" y="22" width="22" height="14" rx="2" fill="#f27420" stroke="#f27420" /><path d="M10 32v-6h1.5a1.8 1.8 0 010 3.6H10M15.5 26v6h1a3 3 0 000-6zM21 32v-6h3M21 29h2.5" stroke="#fff" strokeWidth="1.5" /><path d="M36 30v10M32 36l4 4 4-4M31 44h10" {...hot} /></svg>,
  <svg key="e" {...pic}><path d="M5 18L24 6l19 12z" /><circle cx="24" cy="13.5" r="1.5" /><path d="M9 18v16M39 18v16" /><path d="M16 22v10M24 22v10M32 22v10" {...hot} strokeWidth="3" /><path d="M6 36h36M4 42h40" /></svg>,
];
const HOOK_SCENE = (
  <svg viewBox="0 0 300 150" fill="none" strokeLinecap="round" strokeLinejoin="round">
    <path d="M150 96V42h34v-14h30v68M218 96V20h40v76" fill="#dbe7f7" />
    <path d="M160 52h8M160 64h8M228 32h8M244 32h8M228 46h8M244 46h8" stroke="#fff" strokeWidth="5" />
    <circle cx="74" cy="98" r="13" fill="#c9dcf3" /><path d="M74 104v26" stroke="#c9dcf3" strokeWidth="4" />
    <circle cx="282" cy="104" r="11" fill="#c9dcf3" /><path d="M282 108v22" stroke="#c9dcf3" strokeWidth="4" />
    <rect x="176" y="72" width="96" height="60" fill="#fff" stroke="#00386f" strokeWidth="3.5" />
    <rect x="228" y="88" width="34" height="22" fill="#dbe7f7" stroke="#00386f" strokeWidth="3" /><path d="M236 108l12-18" stroke="#fff" strokeWidth="3" />
    <rect x="188" y="88" width="22" height="44" fill="#dbe7f7" stroke="#00386f" strokeWidth="3" />
    <path d="M168 72l10-26h92l10 26z" fill="#f27420" /><path d="M192 46l-5 26M212 46l-2 26M236 46l2 26M256 46l5 26" stroke="#fff" strokeWidth="7" strokeLinecap="butt" />
    <path d="M168 72c0 9 16 9 16 0 0 9 16 9 16 0 0 9 16 9 16 0 0 9 16 9 16 0 0 9 16 9 16 0 0 9 16 9 16 0 0 9 16 9 16 0" fill="#f27420" stroke="#00386f" strokeWidth="3" />
    <path d="M168 72l10-26h92l10 26" stroke="#00386f" strokeWidth="3.5" />
    <rect x="112" y="52" width="30" height="30" rx="4" fill="#2f7fd8" /><path d="M122 75V60h7a5 5 0 010 10h-7" stroke="#fff" strokeWidth="4" /><path d="M127 82v48" stroke="#00386f" strokeWidth="3.5" />
    <path d="M140 118l7-16c1-2.5 3-4 6-4h26c3 0 5 1.5 6 4l7 16v12h-52z" fill="#00386f" /><path d="M151 104h30l4 10h-38z" fill="#dbe7f7" />
    <circle cx="150" cy="122" r="3.5" fill="#fff" /><circle cx="182" cy="122" r="3.5" fill="#fff" />
    <rect x="142" y="128" width="11" height="9" rx="2" fill="#00386f" /><rect x="179" y="128" width="11" height="9" rx="2" fill="#00386f" />
    <path d="M40 132h256" stroke="#9cc3ee" strokeWidth="3" />
  </svg>
);
const PEOPLE = (
  <svg {...pic}><circle cx="17" cy="15" r="6.5" /><path d="M5 40v-5a12 12 0 0124 0v5" /><circle cx="33" cy="17" r="5.5" /><path d="M33 26a10 10 0 0110 10v4" /></svg>
);

// One drawing per step: form, approval, order form, delivery, QR ticket
const STEP_PICS = [
  <svg key="a" {...pic}><rect x="9" y="6" width="24" height="36" rx="3" /><path d="M15 15h12M15 22h12M15 29h6" /><path d="M27 40l2.5-8 11-11 5.5 5.5-11 11z" {...hot} fill="#fff" /></svg>,
  <svg key="b" {...pic}><rect x="6" y="11" width="36" height="26" rx="3" /><path d="M6 15l18 12 18-12" /><circle cx="37" cy="35" r="8" {...hot} fill="#fff" /><path d="M33.4 35.2l2.6 2.6 4.6-5" {...hot} /></svg>,
  <svg key="c" {...pic}><path d="M11 5h18l9 9v29H11z" /><path d="M29 5v9h9" /><path d="M17 22h14M17 29h14" /><path d="M17 36h7" {...hot} /></svg>,
  <svg key="d" {...pic}><path d="M6 15l18-9 18 9v18l-18 9-18-9z" /><path d="M6 15l18 9 18-9M24 24v18" /><path d="M15 10.5l18 9" {...hot} /></svg>,
  <svg key="e" {...pic}><rect x="7" y="7" width="13" height="13" rx="2" /><rect x="28" y="7" width="13" height="13" rx="2" /><rect x="7" y="28" width="13" height="13" rx="2" /><path d="M28 28h5v5h-5zM37 28h4M41 34v7h-6M28 38v3" {...hot} /></svg>,
];

// Home page: the partner program explained in one bento section (owner, 2026-12-07): value and who can
// apply, what the shop gets, what it costs, the five steps, what happens after applying, common
// questions. The application form is the second page (/partners).
export default function PartnerProgram({ lang = 'ja' }) {
  const c = getContent(lang);
  const t = programText(lang);
  const p = partnerProgramText(lang);
  // Lands on the step 2 title 「ご利用内容」, not inside it, so the visitor sees where they are (owner, 2026-12-10)
  const apply = `${href(lang, '/partners')}#step-service`;
  const loginHref = lang === 'ja' ? '/login' : `/login?lang=${lang}`;
  const h = p.hook;
  // Button of the closing tile
  const cta = (
    <a className="btn btn-primary pp-cta" href={apply}>
      {c.partnerBand.cta.split(/(?<=・| · )/).map((part, i) => (
        <span key={part}>
          {i > 0 && <wbr />}
          <span className="nowrap">{part}</span>
        </span>
      ))}
    </a>
  );
  const points = (list) => (
    <ul className="pp-points">
      {list.map((x) => (
        <li key={x}>{x}</li>
      ))}
    </ul>
  );
  return (
    <div className="pp">
      <RevealOnScroll />
      {/* 1. Recruitment block (owner's design, 2026-12-15): the section title with the headline and a drawing
          beside it, five numbered cards (the second highlighted), who can apply and the button */}
      <div className="pp-hook" data-reveal>
        <div className="pp-hook-head">
          <div className="section-head">
            <p className="kicker">PARTNER STORES</p>
            <h2 id="partners-h">{h.title}</h2>
          </div>
          <div className="pp-hook-say">
            <p className="pp-hook-tag">
              {h.tag[0]}
              <em>{h.tag[1]}</em>
              {h.tag[2]}
            </p>
            <p className="pp-hook-lead">
              {h.lead.map((x) => (
                <span key={x}>{x}</span>
              ))}
            </p>
          </div>
          <span className="pp-hook-scene" aria-hidden="true">{HOOK_SCENE}</span>
        </div>
        <ol className="pp-hook-cards">
          {h.cards.map((x, i) => (
            <li key={x.d} className={i === 1 ? 'is-key' : undefined}>
              <span className="pp-hook-n num" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
              <strong>
                {x.t.map((line) => (
                  <span key={line}>{line}</span>
                ))}
              </strong>
              <span className="pp-hook-pic" aria-hidden="true">{HOOK_PICS[i]}</span>
              <p>{x.d}</p>
              {x.note && <p className="pp-hook-note">{x.note}</p>}
            </li>
          ))}
        </ol>
        <div className="pp-hook-foot">
          <p className="pp-hook-who">
            <span className="pp-hook-who-pic" aria-hidden="true">{PEOPLE}</span>
            <strong>{h.whoLabel}</strong>
            <span>{h.who}</span>
            <small>{h.whoNote}</small>
          </p>
          <a className="btn btn-primary pp-cta" href={apply}>
            {h.cta}
            <span className="pp-cta-arrow" aria-hidden="true">→</span>
          </a>
        </div>
        <p className="pp-member">
          {p.member[0]} <a href={loginHref}>{p.member[1]}</a>
        </p>
      </div>

      {/* 2. Under the summary: the five steps, as the owner drew them (2026-12-15): title with orange rules and a
          line under it; equal cards joined by arrows, each with its number, who does it (icon or logo and name),
          a drawing, the step name on a navy bar and its text */}
      <div className="pp-flow-head">
        <h3 className="pp-flow-title">{p.howTitle}</h3>
        <p className="pp-flow-lead">{p.howLead}</p>
      </div>
      <ol className="pp-flow">
        {t.how.map((s, i) => (
          <li key={s.t} className={`pp-fstep flow-${s.w}`} data-reveal style={{ '--i': i }}>
            <span className="pp-fstep-n num" aria-hidden="true">
              {String(i + 1).padStart(2, '0')}
            </span>
            <span className="pp-fstep-who">
              <Who w={s.w} name={t.who[s.w]} />
            </span>
            <span className="pp-fstep-pic" aria-hidden="true">
              {STEP_PICS[i]}
            </span>
            <strong className="pp-fstep-t">{s.t}</strong>
            <p>{s.d}</p>
          </li>
        ))}
      </ol>

      <h3 className="pp-row-title">{p.costTitle}</h3>
      <div className="pp-tile pp-price pp-price-photo" data-reveal style={{ '--i': 0 }}>
        {/* Machine photo beside the price (owner, 2026-12-07) */}
        <Image className="pp-machine" src={SITE.validatorImage} alt={c.validator.alt} width={440} height={440} sizes="150px" />
        <p className="pp-label">{p.start.label}</p>
        <p className="pp-big">
          <span className="num nowrap">{c.yen(SITE.validatorPrice)}</span> <span className="pp-unit nowrap">{p.start.unit}</span>
        </p>
        <p className="pp-price-lead">{p.start.lead}</p>
        {points(p.start.points(c.validator.paper.items[0].price))}
      </div>
      <div className="pp-tile pp-price" data-reveal style={{ '--i': 1 }}>
        <p className="pp-label">{p.pay.label}</p>
        <p className="pp-big nowrap">{p.pay.price}</p>
        <p className="pp-price-lead">{p.pay.lead}</p>
        {points(p.pay.points)}
      </div>
      <div className="pp-tile pp-next" data-reveal style={{ '--i': 2 }}>
        <h3>{p.nextTitle}</h3>
        <ol>
          {p.next.map((x) => (
            <li key={x.n}>
              <strong className="num nowrap">{markDate(x.n)}</strong>
              <span>{x.t}</span>
            </li>
          ))}
        </ol>
      </div>

      {/* Key points: conditions with a label each (owner, 2026-12-10: was a second よくあるご質問 on the page) */}
      <div className="pp-tile pp-faq" data-reveal>
        <h3>{p.faqTitle}</h3>
        <dl>
          {p.faq.map((x) => (
            <div key={x.q}>
              <dt>{x.q}</dt>
              <dd>{x.a}</dd>
            </div>
          ))}
        </dl>
      </div>

      <div className="pp-tile pp-end" data-reveal>
        <p>{p.ctaLead}</p>
        {cta}
      </div>
    </div>
  );
}
