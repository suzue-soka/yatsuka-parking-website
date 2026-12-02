import ValidatorCard from '@/components/ValidatorCard';
import ApplyForm from '@/components/ApplyForm';
import { SimProvider, Simulator } from '@/components/PartnerSim';
import { SITE } from '@/lib/site';
import { getContent } from '@/lib/content';
import { programText } from '@/lib/content/program';
import { DISCOUNT_TYPES, VOLUME_TIERS } from '@/lib/program-data';
import { href } from '@/lib/i18n';
import { priceLabel } from '@/lib/price-label';

const yenNum = (n) => n.toLocaleString('ja-JP');

// The partner directory is filled from the partner system once each shop has
// agreed to be listed on the website (permission_a). Until then no shop names are published.
export default function PartnersView({ lang = 'ja' }) {
  const c = getContent(lang);
  const p = c.partnersPage;
  const t = programText(lang);
  const tel = lang === 'ja' ? SITE.tel : SITE.telIntl;
  const loginHref = lang === 'ja' ? '/login' : `/login?lang=${lang}`;
  return (
    <section className="wrap section">
      <div className="section-head">
        <p className="kicker">PARTNERS</p>
        <h1 style={{ margin: '4px 0 0', fontSize: 28 }}>{p.title}</h1>
      </div>
      <div className="card" style={{ marginBottom: 24, display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'center', justifyContent: 'space-between' }}>
        <p style={{ margin: 0 }}>
          <strong>{p.loginTitle}</strong>
          <br />
          <span className="small muted">{p.loginDesc}</span>
        </p>
        <a className="btn btn-primary" href={loginHref}>
          {c.nav.login}
        </a>
      </div>
      {/* The note for drivers and the partner store list moved to the home page (owner, 2026-11-30) */}

      <div className="band" style={{ marginTop: 24 }}>
        <p className="kicker" style={{ color: 'inherit', opacity: 0.8 }}>
          {t.kicker}
        </p>
        {/* The benefits stay on the home card; here the card holds the flow, step by step (owner, 2026-12-02) */}
        <h2 id="how" style={{ marginTop: 0 }}>
          {t.howTitle}
        </h2>
        <p>{t.flowIntro}</p>
        <ol className="flow" style={{ '--steps': t.how.length }}>
          {t.how.map((s, i) => (
            <li key={s.t} className={`flow-step flow-${s.w}`}>
              <span className="flow-num" aria-hidden="true">
                {i + 1}
              </span>
              <div>
                <span className="flow-who">{t.who[s.w]}</span>
                <strong className="flow-t">{s.t}</strong>
                <p className="flow-d">{s.d}</p>
              </div>
            </li>
          ))}
        </ol>
        <p style={{ marginBottom: 0 }}>
          <a className="btn btn-primary" href="#apply">
            {t.applyCta}
          </a>
        </p>
      </div>

      {/* Rule B (owner, 2026-11-29): the shop pays what its QR ticket actually took off the fee.
          The fixed price list, the volume-discount table and the 300円 × 80件 example are gone. */}
      {/* Simulator in the billing card, text left and simulator right; the form below reads the
          same entries (owner, 2026-12-02) */}
      <SimProvider>
      <div className="card sim-card" style={{ marginTop: 32 }}>
        <div>
          <h2 style={{ marginTop: 0, fontSize: 20 }}>{t.billing.title}</h2>
          <ul style={{ marginBottom: 0 }}>
            {t.billing.items.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
        </div>
        <Simulator lang={lang} />
      </div>

      <div className="card" style={{ marginTop: 16 }}>
        <h2 style={{ marginTop: 0, fontSize: 20 }}>{t.conditionsTitle}</h2>
        <ul>
          {t.conditions.map((x) => (
            <li key={x}>{x}</li>
          ))}
        </ul>
        <p className="small" style={{ marginBottom: 0 }}>
          <a href={href(lang, '/partners/terms')}>{t.termsLink}</a>
        </p>
      </div>

      {/* Moved here from the home page (owner, 2026-11-27): the two items that concern partners */}
      <div className="card" style={{ marginTop: 16 }}>
        <h2 style={{ marginTop: 0, fontSize: 20 }}>{c.security.title}</h2>
        <ul style={{ marginBottom: 0 }}>
          {c.security.items.map((x) => (
            <li key={x.t}>
              <strong>{x.t}</strong>：{x.d}
            </li>
          ))}
        </ul>
      </div>

      <div id="apply" style={{ marginTop: 40, scrollMarginTop: 80 }}>
        <h2>{t.applyTitle}</h2>
        <p>{t.applyIntro}</p>
        {/* Machine card just above the form, where 「提携店舗に申し込む」 lands (owner, 2026-11-30) */}
        <div style={{ marginBottom: 16 }}>
          <ValidatorCard lang={lang} />
        </div>
        <ApplyForm lang={lang} />
        <p className="small" style={{ marginTop: 16 }}>
          {c.partnerBand.contact}
          {c.owner.name} <a className="nowrap" href={SITE.telHref}>{tel}</a> {c.footer.telHours}
        </p>
      </div>
      </SimProvider>
    </section>
  );
}
