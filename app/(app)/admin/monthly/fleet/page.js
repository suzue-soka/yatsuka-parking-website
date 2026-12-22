import Link from 'next/link';
import PostcodeInput from '@/components/PostcodeInput';
import { postcodeText } from '@/lib/postcode';
import { requireAdmin } from '@/lib/admin-guard';
import { getAppLang } from '@/lib/app-lang';
import { fleetText } from '@/lib/content/fleet';
import { fleetData } from '@/lib/fleet';
import { fleetEndDate } from '@/lib/monthly-requests';
import PageTitle from '@/components/portal/PageTitle';
import HelpTitle from '@/components/HelpTitle';
import SubmitButton from '@/components/SubmitButton';
import FleetPanel from '@/components/fleet/FleetPanel';
import FleetNotice from '@/components/fleet/FleetNotice';
import { createFleetAccount, saveFleetSettings, inviteFleet, addFleetApproval, attachFleetContract, deleteFleetApproval } from './actions';

export const dynamic = 'force-dynamic';
export async function generateMetadata() {
  return { title: fleetText(await getAppLang()).adminTitle, robots: { index: false, follow: false } };
}

function Approvals({ F, accountId, approvals, current }) {
  const A = F.approvals;
  const C = F.contract;
  const file = <input name="document" type="file" accept="application/pdf" />;
  return (
    <div className="card">
      <HelpTitle as="h3" help={A.help}>{A.title}</HelpTitle>
      {approvals.length === 0 && <p className="muted">{C.none}</p>}
      <ol className="fleet-approvals">
        {approvals.map((a) => (
          <li key={a.id}>
            <span>{C.approved(a.approved_on)}</span>
            <strong>{C.cars(a.cars)}</strong>
            <span className="muted">{C.from(a.starts_on)}</span>
            {a.id === current?.id && <span className="pd-pill is-paid">{C.now}</span>}
            {a.pdf_path ? (
              <a className="btn btn-line" href={`/fleet/contract/${a.id}`} target="_blank" rel="noopener">{C.pdf}</a>
            ) : (
              <form action={attachFleetContract} className="fleet-attach">
                <input type="hidden" name="approval" value={a.id} />
                <label className="fleet-field"><span>{A.file}</span>{file}</label>
                <SubmitButton className="btn btn-line">{A.attach}</SubmitButton>
              </form>
            )}
            <form action={deleteFleetApproval}>
              <input type="hidden" name="approval" value={a.id} />
              <SubmitButton className="btn btn-line" confirm={A.removeAsk(a.approved_on, a.cars)}>{A.remove}</SubmitButton>
            </form>
          </li>
        ))}
      </ol>
      <form action={addFleetApproval} className="fleet-form">
        <input type="hidden" name="account" value={accountId} />
        <label className="fleet-field"><span>{A.approvedOn}</span><input name="approved_on" type="date" required /></label>
        <label className="fleet-field"><span>{A.startsOn}</span><input name="starts_on" type="date" required /></label>
        <label className="fleet-field"><span>{A.cars}</span><input name="cars" type="number" min={0} max={8} required /></label>
        <label className="fleet-field"><span>{A.file}</span>{file}</label>
        <div className="fleet-actions"><SubmitButton>{A.add}</SubmitButton></div>
      </form>
    </div>
  );
}

// Admin: Times car share contracts and 鈴江's own car (owner, 2026-12-21). Settings per contract, and the same
// car forms Times staff see on /fleet. Times: every approval of the contract with its signed PDF (2026-12-22).
export default async function FleetAdminPage({ searchParams }) {
  const { supabase } = await requireAdmin();
  const lang = await getAppLang();
  const F = fleetText(lang);
  const PC = postcodeText(lang);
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
      {error && <p className="alert is-error" role="alert">{F.error.failed}</p>}

      {all.map((d) => {
        const a = d.account;
        return (
          <div key={a.id} className="fleet-account">
            <h2 className="fleet-account-title">{a.kind === 'times' ? a.name : S.sze}</h2>
            <div className="card">
              <HelpTitle as="h3" help={S.help}>{S.title}</HelpTitle>
              <form action={saveFleetSettings} className="fleet-form fleet-settings">
                <input type="hidden" name="account" value={a.id} />
                <label className="fleet-field"><span>{S.name}</span><input name="name" defaultValue={a.name} maxLength={60} required /></label>
                <label className="fleet-field"><span>{S.start}</span><input name="start_date" type="date" defaultValue={a.start_date || ''} /></label>
                <label className="fleet-field"><span>{S.cancel}</span><input name="cancel_date" type="date" defaultValue={a.cancel_date || ''} /></label>
                <div className="fleet-field"><span>{S.end}</span><output className="nowrap">{fleetEndDate(a.start_date, a.cancel_date) || '—'}</output></div>
                <label className="fleet-field"><span>{S.postal}</span><PostcodeInput id={`postal-${a.id}`} name="postal_code" defaultValue={a.postal_code || ''} hint={PC.hint} bad={PC.bad} autoComplete="off" /></label>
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
            {a.kind === 'times' && <Approvals F={F} accountId={a.id} approvals={d.approvals} current={d.current} />}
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
