import Image from 'next/image';
import RevealOnScroll from '@/components/RevealOnScroll';
import { SITE } from '@/lib/site';
import { getContent } from '@/lib/content';
import { programText } from '@/lib/content/program';
import { partnerProgramText } from '@/lib/content/partner-program';
import { href } from '@/lib/i18n';
import { applyValuesText } from '@/lib/content/apply-values';
import { stayFee, parseTime } from '@/lib/partner-rate';

// Example drawn beside the hook: a shop open 10:00-20:00 with a 1-hour and a 3-hour customer type
const DEMO = { open: '10:00', close: '20:00', visits: [1, 3] };

// Home page: the partner program explained in one bento section (owner, 2026-12-07): value and who can
// apply, what the shop gets, what it costs, the five steps, what happens after applying, common
// questions. The application form is the second page (/partners). `icons` = one SVG per benefit.
export default function PartnerProgram({ lang = 'ja', icons = [] }) {
  const c = getContent(lang);
  const t = programText(lang);
  const p = partnerProgramText(lang);
  const apply = `${href(lang, '/partners')}#simulator`;
  const chart = applyValuesText(lang).chart;
  const pct = (m) => `${(m / 1440) * 100}%`;
  const from = parseTime(DEMO.open);
  const to = parseTime(DEMO.close);
  const loginHref = lang === 'ja' ? '/login' : `/login?lang=${lang}`;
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
        <p className="pp-lead">{t.intro.join('')}</p>
        <p className="pp-who">{p.who}</p>
        <div className="pp-hook-actions">
          {cta}
          <span className="pp-member">
            {p.member[0]} <a href={loginHref}>{p.member[1]}</a>
          </span>
        </div>
      </div>

      {/* 2. Animated example of the simulator inputs (owner, 2026-12-07): opening hours, visit time per
          customer type, and the amount each button gets. Amounts come from the same fee rule as the simulator. */}
      <div className="pp-tile pp-demo" data-reveal aria-label={p.demo.title}>
        <h3>{p.demo.title}</h3>
        <div className="ppd" aria-hidden="true">
          <div className="ppd-row">
            <span className="ppd-label">{chart.band}</span>
            <span className="ppd-track">
              <span className="ppd-band night" style={{ left: 0, width: pct(480) }}>{chart.night}</span>
              <span className="ppd-band day" style={{ left: pct(480), width: pct(840) }}>{chart.day}</span>
              <span className="ppd-band night" style={{ left: pct(1320), width: pct(120) }} />
            </span>
            <span />
          </div>
          <div className="ppd-row">
            <span className="ppd-label">{p.demo.open}</span>
            <span className="ppd-track">
              <span className="ppd-bar open" style={{ left: pct(from), width: pct(to - from) }} />
            </span>
            <span className="ppd-val open num nowrap">{DEMO.open}-{DEMO.close}</span>
          </div>
          {DEMO.visits.map((h, i) => (
            <div className="ppd-row" key={h}>
              <span className="ppd-label">{p.demo.visit(h)}</span>
              <span className="ppd-track">
                <span className={`ppd-bar visit v${i + 1}`} style={{ left: pct(from), width: pct(h * 60) }} />
              </span>
              <span className={`ppd-val v${i + 1} nowrap`}>
                {p.demo.button(i + 1)} <strong className="num">{c.yen(stayFee(from, h * 60).toLocaleString('en-US'))}</strong>
              </span>
            </div>
          ))}
          <div className="ppd-row ppd-axis">
            <span />
            <span className="ppd-track">
              {[0, 6, 12, 18, 24].map((h) => (
                <span key={h} className="num" style={{ left: pct(h * 60) }}>{h}</span>
              ))}
            </span>
            <span />
          </div>
        </div>
        <p className="ppd-note">{p.demo.note}</p>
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

      {/* How it works: five overlapped cards that spread when they come into view */}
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
