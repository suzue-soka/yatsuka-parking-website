// Cars of one fleet account (owner, 2026-12-22): Times staff on /fleet, the admin on /admin/monthly/fleet
// (鈴江's own car and any Times account). Two lists and one button, the car form, and the contact.
import SubmitButton from '@/components/SubmitButton';
import HelpTitle from '@/components/HelpTitle';
import FleetSwap from '@/components/fleet/FleetSwap';
import FleetLeaving from '@/components/fleet/FleetLeaving';
import FleetCarForm from '@/components/fleet/FleetCarForm';
import { plateText } from '@/lib/monthly-cars';
import { saveFleetContact } from '@/lib/actions/fleet';

export default function FleetPanel({ data, F, accountId }) {
  const { account, cars, vehicles, models, limit, fewer } = data;
  const sze = account.kind === 'sze';
  const used = new Set(cars.map((c) => c.vehicle_id));
  const active = cars.map((c) => ({ id: c.id, plate: plateText(c), meta: c.vehicle, monitor: c.monitor_pending, leaveOn: c.leave_on }));
  const saved = vehicles.filter((v) => !used.has(v.id)).map((v) => ({ id: v.id, plate: plateText(v), meta: [v.vehicle, v.model_code].filter(Boolean).join(' ') }));

  return (
    <div className="fleet-panel">
      {fewer && <FleetLeaving key={`${fewer.id}-${active.map((c) => c.id)}`} accountId={accountId} day={fewer.starts_on} limit={fewer.cars} cars={active} />}
      <FleetSwap accountId={accountId} cars={active} vehicles={saved} limit={limit} contactOk={Boolean(account.contact_name && account.contact_kana)} />
      <FleetCarForm key={Math.max(0, ...vehicles.map((v) => v.id))} accountId={accountId} models={models} open={vehicles.length === 0} />
      <div className="card">
        <HelpTitle help={F.contactHelp}>{sze ? F.holder : F.contact}</HelpTitle>
        <form action={saveFleetContact} className="fleet-form">
          <input type="hidden" name="account" value={accountId} />
          <label className="fleet-field">
            <span>{sze ? F.holderName : F.contactName}</span>
            <input name="contact_name" defaultValue={account.contact_name || ''} required maxLength={40} autoComplete="name" />
          </label>
          <label className="fleet-field">
            <span>{sze ? F.holderKana : F.contactKana}</span>
            <input name="contact_kana" defaultValue={account.contact_kana || ''} required maxLength={40} lang="ja" />
          </label>
          <div className="fleet-actions">
            <SubmitButton className="btn btn-line">{F.save}</SubmitButton>
          </div>
        </form>
      </div>
    </div>
  );
}
