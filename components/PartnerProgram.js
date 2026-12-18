import Image from 'next/image';
import { FileDown, ChartColumn, Landmark, ArrowRight, CalendarClock, SlidersHorizontal, Wrench, MailCheck, Store } from 'lucide-react';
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
  // Lands at the top of the form page: title, start notice, step 1 (owner, 2026-12-18). It used to open the
  // simulator step, from before the simulator became part of the application form
  const apply = href(lang, '/partners');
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
  const MORE_ICONS = [FileDown, ChartColumn, Landmark, Store];
  // Review, changing the discount, repairs, cancelling
  const FAQ_ICONS = [MailCheck, SlidersHorizontal, Wrench, CalendarClock];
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
          {/* What is billed: the actual fee up to the shop's discount, set apart so it stands out (owner, 2026-12-17) */}
          {billAfter.trim() && <p className="pp-bill-amount">{billAfter.trim()}</p>}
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
        {/* One line only: the former grey line is the title, in the title's size and colour (owner, 2026-12-17) */}
        <h3 className="pp-flow-title">{p.howLead}</h3>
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
            {/* Title only on the home page: the section is read in seconds (owner, 2026-12-17) */}
            <strong className="pp-fstep-t">{s.t}</strong>
          </li>
        ))}
      </ol>

      {/* 3. One card whose job is the apply click (owner, 2026-12-16): the machine large, four short reasons
          to start, then the simulator and apply button. No prices (they are in the /partners order step) and
          no timeline tied to the February start */}
      <div className="pp-tile pp-info" data-reveal>
        <div className="pp-info-machine">
          {/* Machine photo kept large (owner, 2026-12-16), Amano's sample ticket beside it (owner, 2026-12-17) */}
          <figure className="pp-shot">
            {/* Cropped to the machine and enlarged (owner, 2026-12-17) */}
            <Image className="pp-machine" src="/images/qr-validator-machine.png" alt={c.validator.alt} width={470} height={426} sizes="(max-width: 600px) 280px, 320px" />
            <figcaption>
              <strong>{p.machine.name}</strong>
              <span>{p.machine.note}</span>
            </figcaption>
          </figure>
          <figure className="pp-shot pp-shot-ticket">
            <Image className="pp-ticket" src="/images/qr-ticket-sample.png" alt={p.ticket.alt} width={360} height={630} sizes="(max-width: 600px) 126px, 160px" />
            <figcaption>
              <strong>{p.ticket.name}</strong>
            </figcaption>
          </figure>
        </div>
        <div className="pp-info-points">
          {/* No title over the points (owner, 2026-12-17) */}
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
        <div className="pp-end">
          <p>{p.ctaLead}</p>
          {/* Same large button as under the catch line (owner, 2026-12-17) */}
          {cta(true)}
        </div>
      </div>
    </div>
  );
}
