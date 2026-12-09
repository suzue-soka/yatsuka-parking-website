import ValidatorCard from '@/components/ValidatorCard';
import ApplyForm, { ServiceGroup } from '@/components/ApplyForm';
import ServiceContact from '@/components/ServiceContact';
import { SimProvider, Simulator, MachineFields } from '@/components/PartnerSim';
import { StoreScene, MachineScene } from '@/components/SimScene';
import { SITE } from '@/lib/site';
import { getContent } from '@/lib/content';
import { programText } from '@/lib/content/program';
import { DISCOUNT_TYPES, VOLUME_TIERS } from '@/lib/program-data';
import { href } from '@/lib/i18n';
import { priceLabel } from '@/lib/price-label';
import { markDate } from '@/lib/mark-date';

const yenNum = (n) => n.toLocaleString('ja-JP');

// The partner directory is filled from the partner system once each shop has
// agreed to be listed on the website (permission_a). Until then no shop names are published.
// `resubmit` (owner, 2026-12-09): the shop's own application opened from Suzue's link, with the simulator
// filled in (`resubmit.sim`) and Suzue's corrections marked; see ApplyForm. `until` is the link's last day.
export default function PartnersView({ lang = 'ja', resubmit = null }) {
  const c = getContent(lang);
  const p = c.partnersPage;
  const t = programText(lang);
  const tel = lang === 'ja' ? SITE.tel : SITE.telIntl;
  const loginHref = lang === 'ja' ? '/login' : `/login?lang=${lang}`;
  return (
    <section className="wrap section">
      {/* The note for drivers and the partner store list moved to the home page (owner, 2026-11-30) */}

      {/* The flow, the benefits and the costs are on the home page section (owner, 2026-12-07): this page is
          the application form. */}

      {/* The form starts at the simulator (owner, 2026-12-04): the simulator stays where it was, framed as
          step 1 ご利用内容 and saved with a button; steps 2-6 follow right below. The title and the machine card
          was where 「提携店舗に申し込む」 lands (owner, 2026-11-30); the machine card moved below the form
          on 2026-12-05. */}
      <SimProvider persist={resubmit ? undefined : 'apply-sim'} initial={resubmit?.sim} withCategory autoSave>
      {/* One heading at the top (owner, 2026-12-07): the PARTNERS label and the 「提携店舗のご案内」 title are gone;
          the application title is the page heading, then the start note (owner, 2026-12-06; the program
          paragraph t.intro is only on the home page) and the form intro. */}
      <div id="apply" style={{ scrollMarginTop: 80 }}>
        {/* Orange label above the title like the other section titles (owner, 2026-12-07); labels are English in every language */}
        <div className="section-head" style={{ marginBottom: 0 }}>
          <p className="kicker">APPLICATION FORM</p>
          <h1 style={{ margin: '4px 0 0', fontSize: 28 }}>{resubmit ? t.resub.title : t.applyTitle}</h1>
        </div>
        {resubmit ? (
          <p style={{ margin: '8px 0 16px' }}>{t.resub.intro(resubmit.untilText)}</p>
        ) : (
          <>
            <p style={{ margin: '8px 0 0' }}>
              {t.startNote.map((x, i) => (i % 2 ? <strong key={i} style={{ whiteSpace: 'nowrap' }}>{markDate(x)}</strong> : x))}
            </p>
            <p>{t.applyIntro}</p>
          </>
        )}
        {/* The drawing is the progress gauge (owner, 2026-12-07): it stays in view while the shop scrolls
            through the form and grows with each entry; beside the form on computers, a slim strip on phones */}
        <div className="apply-layout">
        <aside className="apply-scene">
          <StoreScene lang={lang} />
          <MachineScene lang={lang} />
        </aside>
        <div className="card apply-steps">
          {/* Step 1 店舗・事業者の情報 with 業種, step 2 ご利用内容 (owner, 2026-12-07); ApplyForm places the
              service group after step 1. Rule B (owner, 2026-11-29): the shop pays what its QR ticket actually
              took off the fee. Simulator in the billing text's frame (owner, 2026-12-02); simulator left,
              billing text right (owner, 2026-12-05) */}
          <ApplyForm
            lang={lang}
            resubmit={resubmit ? { token: resubmit.token, fields: resubmit.fields, changed: resubmit.changed, needDoc: resubmit.needDoc, hasDoc: resubmit.hasDoc } : null}
            service={
              <ServiceGroup title={t.sections.service} id="step-service" changed={Boolean(resubmit?.changed?.includes('service'))} changedLabel={t.resub.changed}>
                <Simulator lang={lang} machines={false} apply />
                <div className="sim-billing">
                  <h3>{t.billing.title}</h3>
                  <ul>
                    {t.billing.items.map((x) => (
                      <li key={x}>{x}</li>
                    ))}
                  </ul>
                </div>
                <MachineFields lang={lang} apply />
              </ServiceGroup>
            }
          />
        </div>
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
      {!resubmit && (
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
      )}

      {/* No Security card (owner, 2026-12-07): two-step verification is explained in the invitation email
          (lib/content/mail.js INV); the privacy policy is linked in step 5. */}
      </SimProvider>
    </section>
  );
}
