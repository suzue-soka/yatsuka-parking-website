import Link from 'next/link';
import PortalHeader from '@/components/PortalHeader';
import Notice from '@/components/Notice';
import SettingsChangeForm from '@/components/SettingsChangeForm';
import { getAppLang } from '@/lib/app-lang';
import { onbText } from '@/lib/content/onboarding';
import { requirePartner, portalLinks } from '@/lib/portal-guard';
import { changeStartMin } from '@/lib/change-request';
import { requestSettingsChange } from '../actions';

export const dynamic = 'force-dynamic';
export async function generateMetadata() {
  return { title: onbText(await getAppLang()).billing.change.title, robots: { index: false, follow: false } };
}

// Settings change of the shop's QR discount ticket machines with the simulator (owner, 2026-12-06).
export default async function Settings({ searchParams }) {
  const { supabase, claims, partner: p, T, O, lang } = await requirePartner('/portal/settings');
  if (!p) return <p className="wrap section app-page">{T.portal.noPartner}</p>;
  const C = O.billing.change;
  const sp = await searchParams;
  const { data: pending } = await supabase.from('machine_requests').select('id').eq('status', 'pending').limit(1);
  const allowed = ['approved', 'preparing', 'shipped', 'active'].includes(p.status) && !pending?.length;
  // Start from the customer types of the last approved request, when it has them (owner, 2026-12-06)
  const { data: past } = await supabase.from('machine_requests').select('*').eq('status', 'approved').order('id', { ascending: false });
  const types = (past || []).find((r) => Array.isArray(r.sim_types) && r.sim_types.length)?.sim_types || null;
  return (
    <section className="wrap section app-page">
      <PortalHeader title={C.title} email={claims.email} links={portalLinks(O)} />
      <Notice sp={sp} o={O} />
      <div className="card">
        {allowed ? (
          <>
            <p style={{ marginTop: 0 }}>{C.intro}</p>
            <SettingsChangeForm
              lang={lang}
              initial={{ open: p.open_time, close: p.close_time, types }}
              action={requestSettingsChange}
              labels={{ startOn: C.startOn, price: C.price, needSave: C.needSave, submit: C.submit, scope: C.scope, scopeAll: C.scopeAll, scopeOne: C.scopeOne, target: C.target, oneOnly: C.oneOnly }}
              minDate={changeStartMin()}
            />
          </>
        ) : (
          <p style={{ margin: 0 }}>
            {C.notNow} <Link href="/portal/billing">{O.nav.billing}</Link>
          </p>
        )}
      </div>
    </section>
  );
}
