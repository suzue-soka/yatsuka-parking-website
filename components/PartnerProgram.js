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

// The words of `text` listed in `marks` in bold (the highlight of the hook rows)
function mark(text, marks) {
  const hit = marks.find((m) => text.includes(m));
  if (!hit) return text;
  const [before, after] = text.split(hit);
  return (
    <>
      {before}
      <strong>{hit}</strong>
      {after}
    </>
  );
}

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
        {/* The same words as before, one sentence group per row with its key words in bold: why, what to buy,
            how it is billed; then who can apply (owner, 2026-12-07: a block of plain text is difficult to read) */}
        <ul className="pp-facts">
          <li>{mark(why, p.marks)}</li>
          <li>
            {needA}
            <strong>{t.intro[1]}</strong>
            {needB}
          </li>
          <li>{mark(billed, p.marks)}</li>
        </ul>
        <p className="pp-who">{p.who}</p>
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
