import Image from 'next/image';
import { FileDown, ChartColumn, Landmark, ArrowRight, CalendarClock, SlidersHorizontal, Wrench } from 'lucide-react';
import RevealOnScroll from '@/components/RevealOnScroll';
import { SITE } from '@/lib/site';
import { getContent } from '@/lib/content';
import { programText } from '@/lib/content/program';
import { partnerProgramText } from '@/lib/content/partner-program';
import { href } from '@/lib/i18n';
import { markDate } from '@/lib/mark-date';


// First sentence end (。 or .) included in the first piece
function cutSentence(text) {
  const i = text.search(/[。.]/);
  return i < 0 ? [text, ''] : [text.slice(0, i + 1), text.slice(i + 1).trimStart()];
}

// Last sentence end (。 or .) included in the first piece: the catch line may hold more than one sentence
function cutLastSentence(text) {
  const i = Math.max(text.lastIndexOf('。'), text.lastIndexOf('.'));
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
  // t.intro = [before the linked words, the linked words, after]; cut at the first sentence end of each part
  const [why, needA] = cutLastSentence(t.intro[0]);
  const [needB, billed] = cutSentence(t.intro[2]);
  // big: the apply button under the catch line, larger with an arrow (owner, 2026-12-16)
  const cta = (big) => (
    <a className={`btn btn-primary pp-cta${big ? ' pp-cta-big' : ''}`} href={apply}>
      <span>
        {c.partnerBand.cta.split(/(?<=・| · )/).map((part, i) => (
          <span key={part}>
            {i > 0 && <wbr />}
            <span className="nowrap">{part}</span>
          </span>
        ))}
      </span>
      {big && <ArrowRight className="pp-cta-arrow" aria-hidden="true" strokeWidth={2.6} />}
    </a>
  );
  // The billing row: its highlighted sentence is the program's main selling point, shown on its own line
  const billHit = p.marks.find((m) => billed.includes(m));
  const [billBefore, billRest] = billHit ? billed.split(billHit) : [billed, ''];
  // The full stop after the highlighted words stays with them
  const stop = billRest.match(/^[。.]/)?.[0] || '';
  const billAfter = billRest.slice(stop.length);
  const MORE_ICONS = [FileDown, ChartColumn, Landmark];
  // Cancelling, changing the discount, repairs
  const FAQ_ICONS = [CalendarClock, SlidersHorizontal, Wrench];
  return (
    <div className="pp">
      <RevealOnScroll />
      {/* 1. Value and who can apply (owner, 2026-12-15: less crowded, the sales points easy to find). The same
          words as before, ranked: the catch line large, the billing rule as the one highlighted card, what a
          shop needs, then the three conveniences as a quiet row with icons */}
      <div className="pp-tile pp-hook" data-reveal>
        {/* The headline spans the card; the billing card sits below it, beside the rest (owner, 2026-12-16) */}
        <div className="pp-hook-head">
          <h2 id="partner-h">{c.partnerBand.title}</h2>
          {/* Each sentence kept whole on its own line where it fits (owner, 2026-12-16: 「をつくります。」 was cut) */}
          <p className="pp-catch">
            {cutSentence(why).filter(Boolean).map((x) => (
              <span key={x}>{mark(x, p.marks)}</span>
            ))}
          </p>
        </div>
        <div className="pp-hook-main">
          <p className="pp-need">
            {needA}
            <strong>{t.intro[1]}</strong>
            {needB}
          </p>
          <p className="pp-who">{p.who}</p>
          <div className="pp-hook-actions">
            {cta(true)}
            <span className="pp-member">
              {p.member[0]} <a href={loginHref}>{p.member[1]}</a>
            </span>
          </div>
        </div>
        <div className="pp-bill">
          {/* The owner's billing sentences in their order; the second one highlighted (owner, 2026-12-07) */}
          <p className="pp-bill-rule">{billBefore.trim()}</p>
          {billHit && <p className="pp-bill-hit">{billHit + stop}</p>}
          {billAfter.trim() && <p className="pp-bill-rule">{billAfter.trim()}</p>}
        </div>
        <ul className="pp-perks">
          {p.more.map((x, i) => {
            const Icon = MORE_ICONS[i] || FileDown;
            return (
              <li key={x}>
                <Icon className="pp-perk-icon" aria-hidden="true" strokeWidth={2} />
                <span>{mark(x, p.marks)}</span>
              </li>
            );
          })}
        </ul>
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

      {/* 3. Costs as a price list beside the timeline after applying, the key points underneath (owner asked
          2026-12-16: fewer text sizes, facts grouped by who is paid and when) */}
      <div className="pp-tile pp-info" data-reveal>
        <div className="pp-info-costs">
          <h3 className="pp-info-title">{p.costTitle}</h3>
          <p className="pp-group">
            <strong>{p.start.label}</strong> {p.start.to}
          </p>
          <div className="pp-row">
            {/* Machine photo beside the price (owner, 2026-12-07) */}
            <Image className="pp-machine" src={SITE.validatorImage} alt={c.validator.alt} width={440} height={440} sizes="64px" />
            <div className="pp-row-text">
              <strong>{p.start.machine.name}</strong>
              <span>{p.start.machine.note}</span>
            </div>
            <p className="pp-row-price">
              <span className="pp-amount num nowrap">{c.yen(SITE.validatorPrice)}</span>
              <span className="pp-unit">{p.start.machine.unit}</span>
            </p>
          </div>
          <div className="pp-row">
            <span className="pp-machine pp-machine-none" aria-hidden="true" />
            <div className="pp-row-text">
              <strong>{p.start.rolls.name}</strong>
              <span>{p.start.rolls.note(c.validator.paper.items[0].name)}</span>
            </div>
            <p className="pp-row-price">
              <span className="pp-amount num nowrap">{c.validator.paper.items[0].price}</span>
            </p>
          </div>
          <p className="pp-group">
            <strong>{p.pay.label}</strong> {p.pay.to}
          </p>
          <div className="pp-row">
            <span className="pp-machine pp-machine-none" aria-hidden="true" />
            <div className="pp-row-text">
              <strong>{p.pay.name}</strong>
              <span>{p.pay.note}</span>
            </div>
            <p className="pp-row-price">
              <span className="pp-amount num nowrap">{p.pay.price}</span>
              <span className="pp-unit">{p.pay.unit}</span>
            </p>
          </div>
        </div>

        <div className="pp-info-next">
          <h3 className="pp-info-title">{p.nextTitle}</h3>
          <ol className="pp-next">
            {p.next.map((x) => (
              <li key={x.n}>
                <strong className="num nowrap">{markDate(x.n)}</strong>
                <span>{x.t}</span>
              </li>
            ))}
          </ol>
        </div>

        {/* Key points: conditions with a label each (owner, 2026-12-10: was a second よくあるご質問 on the page) */}
        <div className="pp-info-faq">
          <h3 className="pp-info-title">{p.faqTitle}</h3>
          <dl className="pp-faq">
            {p.faq.map((x, i) => {
              const Icon = FAQ_ICONS[i] || Wrench;
              return (
                <div key={x.q}>
                  <dt>
                    <Icon className="pp-faq-icon" aria-hidden="true" strokeWidth={2} />
                    {x.q}
                  </dt>
                  <dd>{x.a}</dd>
                </div>
              );
            })}
          </dl>
        </div>
      </div>

      <div className="pp-end" data-reveal>
        <p>{p.ctaLead}</p>
        {cta(false)}
      </div>
    </div>
  );
}
