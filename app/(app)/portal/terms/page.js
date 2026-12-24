import PageTitle from '@/components/portal/PageTitle';
import { priceLabel } from '@/lib/price-label';
import { getAppLang } from '@/lib/app-lang';
import { applyValuesText } from '@/lib/content/apply-values';
import { onbText } from '@/lib/content/onboarding';
import { programText } from '@/lib/content/program';
import { requirePartner } from '@/lib/portal-guard';
import { discountType } from '@/lib/program-data';
import { href } from '@/lib/i18n';
import { yen, jstToday } from '@/lib/dates';
import FlatContractView from '@/components/FlatContractView';
import { flatText } from '@/lib/content/flat-fee';
import { flatShop } from '@/lib/flat-fee';
import { buttonValue } from '@/lib/button-ids';

export const dynamic = 'force-dynamic';
export async function generateMetadata() {
  return { title: onbText(await getAppLang()).terms.title, robots: { index: false, follow: false } };
}

export default async function Terms() {
  const { supabase, claims, partner: p, lang, T, O } = await requirePartner('/portal/terms');
  if (!p) return <p className="section app-page">{T.portal.noPartner}</p>;
  const R = O.terms;
  const P = programText(lang);
  const { data: stores } = await supabase.from('store_numbers').select('store_no, discount_code, valid_from, valid_to, machine_no, button, value').order('store_no');
  const dt = discountType;
  // A button without a value (not used) is not listed (owner 2026-12-06). The shop sees machine and button, never the Btn. ID.
  const current = (stores || []).filter((s) => !s.valid_to && (s.machine_no == null || s.value));
  // Flat-fee partners (owner, 2026-12-02): their contract and billing instead of rule B.
  const { data: flatContracts } = await supabase.from('flat_fee_contracts').select('*').order('from_month');
  const flat = flatShop(flatContracts, jstToday());
  const FP = flatText(lang).portal;

  return (
    <section className="section app-page pd-page">
      <PageTitle title={R.title} />
      {flat && <FlatContractView c={flat} F={FP} T={T} billing />}
      <div className="grid" style={{ alignItems: 'start' }}>
        {(current.length > 0 || !flat) && (
        <div className="card">
          {/* The shop's buttons (Btn. IDs). The older 「お申し込みの割引」 list read requested_discounts, which the
              application no longer fills (leftover removed, owner 2026-12-24). */}
          {current.length > 0 && (
            <>
              <h2 style={{ marginTop: 0 }}>{R.yourDiscounts}</h2>
              <ul>
                {current.map((s) => (
                  <li key={s.store_no}>
                    {s.machine_no == null ? R.store(s.store_no) : R.button(s.machine_no, s.button)}：
                    {s.machine_no == null
                      ? priceLabel(T.yen(yen(dt(s.discount_code)?.yen)), P.discountLabel(dt(s.discount_code)?.hours))
                      : buttonValue(s, (v) => T.yen(yen(v)), R.full, null, applyValuesText(lang).timeTicket)}
                  </li>
                ))}
              </ul>
            </>
          )}
          {/* Rule B (owner, 2026-11-30): replaces the volume-discount table. Not for flat-fee partners. */}
          {!flat && (
            <>
              <h2 style={current.length ? undefined : { marginTop: 0 }}>{P.billing.title}</h2>
              <ul>
                {P.portalBilling.map((x) => (
                  <li key={x}>{x}</li>
                ))}
              </ul>
            </>
          )}
        </div>
        )}
        <div className="card">
          <h2 style={{ marginTop: 0 }}>{R.paymentTitle}</h2>
          <ul>
            {/* The first line is about the monthly invoice, which a flat-fee shop does not get (audit P12) */}
            {(flat ? R.payment.slice(1) : R.payment).map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
          <h2>{P.conditionsTitle}</h2>
          <ul>
            {/* The last two conditions (month-end transfer, cancellation after 2 months unpaid) are already
                under お支払い on this page (owner, 2026-12-06: each fact once on a page) */}
            {P.conditions.slice(0, 2).map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
          <p>
            <a className="tap" href={href(lang, '/partners/terms')}>{R.termsLink}</a>
          </p>
        </div>
      </div>
    </section>
  );
}
