import Image from 'next/image';
import RevealOnScroll from '@/components/RevealOnScroll';
import { SITE } from '@/lib/site';
import { getContent } from '@/lib/content';
import { programText } from '@/lib/content/program';
import { partnerProgramText } from '@/lib/content/partner-program';
import { href } from '@/lib/i18n';


// First sentence end (。 or .) included in the first piece
function cutSentence(text) {
  const i = text.search(/[。.]/);
  return i < 0 ? [text, ''] : [text.slice(0, i + 1), text.slice(i + 1).trimStart()];
}

const pic = { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' };
// Returning customer, ticket printer, receipt with a tick, tick
const HOOK_PICS = [
  <svg key="a" {...pic}><path d="M20 12a8 8 0 1 1-2.6-5.9" /><path d="M20 4v4.5h-4.5" /><path d="M12 15.5s-3-1.8-3-3.9a1.7 1.7 0 0 1 3-1 1.7 1.7 0 0 1 3 1c0 2.1-3 3.9-3 3.9z" /></svg>,
  <svg key="b" {...pic}><path d="M7 9V4h10v5" /><rect x="3" y="9" width="18" height="8" rx="2" /><path d="M7 14h10v6H7z" /><path d="M17 12h.01" /></svg>,
  <svg key="c" {...pic}><path d="M6 3h12v18l-3-2-3 2-3-2-3 2z" /><path d="M9 11.5l2.2 2.2L15.2 9.5" /></svg>,
  <svg key="d" {...pic} strokeWidth={3}><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>,
];

// Home page: the partner program explained in one bento section (owner, 2026-12-07): value and who can
// apply, what the shop gets, what it costs, the five steps, what happens after applying, common
// questions. The application form is the second page (/partners). `icons` = one SVG per benefit.
export default function PartnerProgram({ lang = 'ja', icons = [] }) {
  const c = getContent(lang);
  const t = programText(lang);
  const p = partnerProgramText(lang);
  const apply = `${href(lang, '/partners')}#simulator`;
  const loginHref = lang === 'ja' ? '/login' : `/login?lang=${lang}`;
  // t.intro = [before the linked words, the linked words, after]; cut at the first sentence end of each part
  const [why, needA] = cutSentence(t.intro[0]);
  const [needB, billed] = cutSentence(t.intro[2]);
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
      {/* 1. Value and who can apply */}
      <div className="pp-tile pp-hook" data-reveal>
        <h2 id="partner-h">{c.partnerBand.title}</h2>
        {/* The same words as before, one sentence group per row with a picture: why, what to buy, how it is
            billed; then who can apply (owner, 2026-12-07: a block of plain text is difficult to read) */}
        <ul className="pp-facts">
          <li>
            <span className="pp-fact-pic" aria-hidden="true">{HOOK_PICS[0]}</span>
            <p>{why}</p>
          </li>
          <li>
            <span className="pp-fact-pic" aria-hidden="true">{HOOK_PICS[1]}</span>
            <p>
              {needA}
              <strong>{t.intro[1]}</strong>
              {needB}
            </p>
          </li>
          <li>
            <span className="pp-fact-pic" aria-hidden="true">{HOOK_PICS[2]}</span>
            <p>{billed}</p>
          </li>
        </ul>
        <p className="pp-who">
          <span aria-hidden="true">{HOOK_PICS[3]}</span>
          {p.who}
        </p>
        <div className="pp-hook-actions">
          {cta}
          <span className="pp-member">
            {p.member[0]} <a href={loginHref}>{p.member[1]}</a>
          </span>
        </div>
      </div>

      {/* 2. Beside the summary: the five steps, one card each; a card opens its text under the mouse or on focus
          (owner, 2026-12-07: value summary on one side, step-by-step on the other) */}
      <div className="pp-tile pp-how" data-reveal>
        <h3>{p.howTitle}</h3>
        <ol className="pp-deck">
          {t.how.map((s, i) => (
            <li key={s.t} className={`pp-step flow-${s.w}`} style={{ '--i': i }} tabIndex={0}>
              <span className="pp-step-n num" aria-hidden="true">
                {i + 1}
              </span>
              <span className="flow-who">{t.who[s.w]}</span>
              <strong>{s.t}</strong>
              <p>{s.d}</p>
            </li>
          ))}
        </ol>
      </div>

      {/* What the shop gets */}
      <h3 className="pp-row-title">{p.getTitle}</h3>
      {c.partnerBand.features.map((f, i) => (
        <div key={f.t} className="pp-tile pp-get" data-reveal style={{ '--i': i }}>
          {icons[i] && <span className="partner-icon" dangerouslySetInnerHTML={{ __html: icons[i] }} />}
          <strong>{f.t}</strong>
          <p>{f.d}</p>
        </div>
      ))}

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
              <strong className="num nowrap">{x.n}</strong>
              <span>{x.t}</span>
            </li>
          ))}
        </ol>
      </div>

      {/* Short answers to common questions */}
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
