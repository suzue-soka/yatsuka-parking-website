import PortalHeader from '@/components/PortalHeader';
import { priceLabel } from '@/lib/price-label';
import { getAppLang } from '@/lib/app-lang';
import { onbText } from '@/lib/content/onboarding';
import { programText } from '@/lib/content/program';
import { requirePartner, portalLinks } from '@/lib/portal-guard';
import { discountType } from '@/lib/program-data';
import { href } from '@/lib/i18n';
import { yen } from '@/lib/dates';

export const dynamic = 'force-dynamic';
export async function generateMetadata() {
  return { title: onbText(await getAppLang()).terms.title, robots: { index: false, follow: false } };
}

export default async function Terms() {
  const { supabase, claims, partner: p, lang, T, O } = await requirePartner('/portal/terms');
  if (!p) return <p className="wrap section">{T.portal.noPartner}</p>;
  const R = O.terms;
  const P = programText(lang);
  const { data: stores } = await supabase.from('store_numbers').select('store_no, discount_code, valid_from, valid_to').order('store_no');
  const dt = discountType;
  const current = (stores || []).filter((s) => !s.valid_to);

  return (
    <section className="wrap section">
      <PortalHeader title={R.title} email={claims.email} links={portalLinks(O)} />
      <div className="grid" style={{ alignItems: 'start' }}>
        <div className="card">
          <h2 style={{ marginTop: 0, fontSize: 20 }}>{current.length ? R.yourDiscounts : R.requested}</h2>
          <ul>
            {current.length
              ? current.map((s) => (
                  <li key={s.store_no}>
                    {R.store(s.store_no)}：{priceLabel(T.yen(yen(dt(s.discount_code)?.yen)), P.discountLabel(dt(s.discount_code)?.hours))}
                  </li>
                ))
              : (p.requested_discounts || []).map((c) => (
                  <li key={c}>
                    {priceLabel(T.yen(yen(dt(c)?.yen)), P.discountLabel(dt(c)?.hours))}
                  </li>
                ))}
          </ul>
          {/* Rule B (owner, 2026-11-30): replaces the volume-discount table. */}
          <h2 style={{ fontSize: 20 }}>{P.billing.title}</h2>
          <ul>
            {P.portalBilling.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
        </div>
        <div className="card">
          <h2 style={{ marginTop: 0, fontSize: 20 }}>{R.paymentTitle}</h2>
          <ul>
            {R.payment.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
          <h2 style={{ fontSize: 20 }}>{P.conditionsTitle}</h2>
          <ul>
            {P.conditions.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
          <p>
            <a href={href(lang, '/partners/terms')}>{R.termsLink}</a>
          </p>
        </div>
      </div>
    </section>
  );
}
