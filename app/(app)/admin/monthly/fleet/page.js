import Link from 'next/link';
import { requireAdmin } from '@/lib/admin-guard';
import { getAppLang } from '@/lib/app-lang';
import { fleetText, monthlyListsText } from '@/lib/content/monthly-lists';
import { fleetData } from '@/lib/fleet';
import { fleetEndDate } from '@/lib/monthly-requests';
import PageTitle from '@/components/portal/PageTitle';
import HelpTitle from '@/components/HelpTitle';
import SubmitButton from '@/components/SubmitButton';
import FleetPanel from '@/components/fleet/FleetPanel';
import FleetNotice from '@/components/fleet/FleetNotice';
import { createFleetAccount, saveFleetSettings, inviteFleet } from './actions';

export const dynamic = 'force-dynamic';
export async function generateMetadata() {
  return { title: fleetText(await getAppLang()).adminTitle, robots: { index: false, follow: false } };
}

// Admin: Times car share contracts and 鈴江's own car (owner, 2026-12-21). Settings per contract, and the same
// car forms Times staff see on /fleet. Saving a car creates a request in list 1 of /admin/monthly.
export default async function FleetAdminPage({ searchParams }) {
  const { supabase } = await requireAdmin();
  const lang = await getAppLang();
  const F = { ...fleetText(lang), fieldName: monthlyListsText(lang).field };
  const S = F.settings;
  const sp = await searchParams;
  const { data: accounts, error } = await supabase.from('fleet_accounts').select('id, kind').order('kind').order('id');
  const all = await Promise.all((accounts || []).map((a) => fleetData(a.id)));
  const hasSze = (accounts || []).some((a) => a.kind === 'sze');

  return (
    <section className="wrap section app-page pd-page svc-monthly">
      <PageTitle title={F.adminTitle} />
      <p>
        <Link href="/admin/monthly">← {F.back}</Link>
      </p>
      <FleetNotice F={F} sp={sp} />
      {error && <p className="alert is-error" role="alert">{F.errors.failed}</p>}

      {all.map((d) => {
        const a = d.account;
        return (
          <div key={a.id} className="fleet-account">
            <h2 className="fleet-account-title">{a.kind === 'times' ? a.name : S.kind.sze}</h2>
            <div className="card">
              <HelpTitle as="h3" help={S.help} style={{ marginTop: 0 }}>{S.title}</HelpTitle>
              <form action={saveFleetSettings} className="fleet-form fleet-settings">
                <input type="hidden" name="account" value={a.id} />
                <label className="fleet-field"><span>{S.name}</span><input name="name" defaultValue={a.name} maxLength={60} required /></label>
                <label className="fleet-field"><span>{S.max}</span><input name="max_active" type="number" min={0} max={a.kind === 'sze' ? 1 : 8} defaultValue={a.max_active} required /></label>
                <label className="fleet-field"><span>{S.start}</span><input name="start_date" type="date" defaultValue={a.start_date || ''} /></label>
                <label className="fleet-field"><span>{S.cancel}</span><input name="cancel_date" type="date" defaultValue={a.cancel_date || ''} /></label>
                <div className="fleet-field"><span>{S.end}</span><output className="nowrap">{fleetEndDate(a.start_date, a.cancel_date) || '—'}</output></div>
                <label className="fleet-field"><span>{S.postal}</span><input name="postal_code" defaultValue={a.postal_code || ''} maxLength={10} autoComplete="off" /></label>
                <label className="fleet-field fleet-wide"><span>{S.address}</span><input name="address" defaultValue={a.address || ''} maxLength={120} autoComplete="off" /></label>
                <label className="fleet-field"><span>{S.phone}</span><input name="phone" defaultValue={a.phone || ''} maxLength={20} autoComplete="off" /></label>
                {a.kind === 'times' && (
                  <label className="fleet-field"><span>{S.email}</span><input name="email" type="email" defaultValue={a.email || ''} maxLength={200} autoComplete="off" /></label>
                )}
                <div className="fleet-actions"><SubmitButton>{F.save}</SubmitButton></div>
              </form>
              {a.kind === 'times' && a.email && (
                <form action={inviteFleet} className="fleet-actions">
                  <input type="hidden" name="account" value={a.id} />
                  <SubmitButton className="btn btn-line" confirm={S.inviteConfirm(a.email)}>{S.invite}</SubmitButton>
                </form>
              )}
            </div>
            <FleetPanel data={d} F={F} accountId={a.id} />
          </div>
        );
      })}

      <div className="card fleet-actions">
        <form action={createFleetAccount}>
          <input type="hidden" name="kind" value="times" />
          <SubmitButton className="btn btn-line">{S.newTimes}</SubmitButton>
        </form>
        {!hasSze && (
          <form action={createFleetAccount}>
            <input type="hidden" name="kind" value="sze" />
            <SubmitButton className="btn btn-line">{S.newSze}</SubmitButton>
          </form>
        )}
      </div>
    </section>
  );
}
