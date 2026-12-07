import ValidatorCard from '@/components/ValidatorCard';
import ApplyForm, { ServiceGroup } from '@/components/ApplyForm';
import ServiceContact from '@/components/ServiceContact';
import { SimProvider, Simulator, MachineFields } from '@/components/PartnerSim';
import { CategoryField, StoreScene, MachineScene } from '@/components/SimScene';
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
        {/* What the program is and what it costs (owner, 2026-12-06); the price is on the machine card */}
        <p style={{ margin: '8px 0 0' }}>
          {t.intro[0]}
          <a href="#machine-card">{t.intro[1]}</a>
          {t.intro[2]}
        </p>
        {/* When the service starts and how long the machine takes (owner, 2026-12-06) */}
        <p style={{ margin: '8px 0 0' }}>
          {t.startNote.map((x, i) => (i % 2 ? <strong key={i} style={{ whiteSpace: 'nowrap' }}>{x}</strong> : x))}
        </p>
      </div>
      {/* The note for drivers and the partner store list moved to the home page (owner, 2026-11-30) */}

      {/* The flow, the benefits and the costs are on the home page section (owner, 2026-12-07): this page is
          the application form. */}

      {/* The form starts at the simulator (owner, 2026-12-04): the simulator stays where it was, framed as
          step 1 ご利用内容 and saved with a button; steps 2-6 follow right below. The title and the machine card
          was where 「提携店舗に申し込む」 lands (owner, 2026-11-30); the machine card moved below the form
          on 2026-12-05. */}
      <SimProvider persist="apply-sim" withCategory>
      <div id="apply" style={{ marginTop: 32, scrollMarginTop: 80 }}>
        <h2>{t.applyTitle}</h2>
        <p>{t.applyIntro}</p>
        <div className="card apply-steps">
          <div id="apply-progress-slot" />
          {/* Rule B (owner, 2026-11-29): the shop pays what its QR ticket actually took off the fee.
              Simulator in the billing text's frame (owner, 2026-12-02); simulator left, billing text right
              (owner, 2026-12-05) */}
          <ServiceGroup title={t.sections.service} id="step-service">
            {/* 業種 first, so the drawing shows the shop's kind of business (owner, 2026-12-07) */}
            <CategoryField lang={lang} label={t.f.category} choose={t.choose} options={t.categories} required={t.required} />
            <div className="sim-card">
              <Simulator lang={lang} />
              {/* Beside the simulator: the shop and, under it, the QR discount ticket machine, both following
                  the entries (owner, 2026-12-07); the billing text sits below both columns */}
              <div className="sim-side">
                <StoreScene lang={lang} />
                <MachineScene lang={lang} />
              </div>
            </div>
            <div className="sim-billing">
              <h3>{t.billing.title}</h3>
              <ul>
                {t.billing.items.map((x) => (
                  <li key={x}>{x}</li>
                ))}
              </ul>
            </div>
            <MachineFields lang={lang} />
          </ServiceGroup>
          <ApplyForm lang={lang} />
        </div>
        {/* The machine card sits below the form, so the first field follows the title (owner, 2026-12-05) */}
        <div id="machine-card" style={{ marginTop: 24, scrollMarginTop: 80 }}>
          <ValidatorCard lang={lang} />
        </div>
        {/* Same contact line as the home page */}
        <div id="partner-contact" style={{ scrollMarginTop: 80 }}>
        <ServiceContact
          label={c.contactLabel}
          logo={<img className="co-img co-img-suzue" src="/images/suzue-logo.svg" alt="" width={526} height={150} />}
          name={c.owner.name}
          hours={c.partnerBand.hours}
          tel={tel}
          telHref={SITE.telHref}
        />
        </div>
      </div>

      {/* For shops that are partners already: below the form, so a new shop reads the program first
          (owner, 2026-12-06; the header carries the login button on every page) */}
      <div className="card" style={{ marginTop: 16, display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'center', justifyContent: 'space-between' }}>
        <p style={{ margin: 0 }}>
          <strong>{p.loginTitle}</strong>
          <br />
          <span className="small muted">{p.loginDesc}</span>
        </p>
        {/* Outlined: orange is kept for applying (owner's preview, 2026-12-05) */}
        <a className="btn btn-outline-navy" href={loginHref}>
          {c.nav.login}
        </a>
      </div>

      {/* Moved here from the home page (owner, 2026-11-27): the two items that concern partners.
          Below the form since step 1 is the simulator (owner, 2026-12-04). */}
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
      </SimProvider>
    </section>
  );
}
