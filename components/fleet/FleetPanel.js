// Car cards and "My vehicles" of one fleet account (owner, 2026-12-21): Times staff on /fleet, the admin on
// /admin/monthly/fleet (鈴江's own car and any Times account). One card per car in use; a car is changed by
// choosing another saved car, which edits the same row (pass no. and 契約管理番号 kept).
import SubmitButton from '@/components/SubmitButton';
import HelpTitle from '@/components/HelpTitle';
import { plateText } from '@/lib/monthly-cars';
import { SIZE_FIELDS } from '@/lib/monthly-requests';
import { saveFleetContact, addFleetVehicle, deleteFleetVehicle, requestFleetCar } from '@/lib/actions/fleet';

const nowrap = { whiteSpace: 'nowrap' };

function VehicleChoice({ F, vehicles, exclude, name = 'vehicle' }) {
  const list = vehicles.filter((v) => !exclude.has(v.id));
  if (!list.length) return <p className="small muted">{F.chooseNone}</p>;
  return (
    <label className="fleet-field">
      <span>{F.choose}</span>
      <select name={name} required defaultValue="">
        <option value="" disabled>
          —
        </option>
        {list.map((v) => (
          <option key={v.id} value={v.id}>
            {plateText(v)}
            {v.vehicle ? `（${v.vehicle}）` : ''}
          </option>
        ))}
      </select>
    </label>
  );
}

export default function FleetPanel({ data, F, accountId }) {
  const { account, cars, vehicles, requests } = data;
  const hidden = <input type="hidden" name="account" value={accountId} />;
  const sze = account.kind === 'sze';
  const usedVehicles = new Set([...cars.map((c) => c.vehicle_id), ...requests.map((r) => r.vehicle_id)].filter(Boolean));
  const openNew = requests.filter((r) => r.kind === 'new');
  const free = account.max_active - cars.length - openNew.length;
  const changeFor = new Map(requests.filter((r) => r.kind === 'change').map((r) => [r.car_id, r]));

  return (
    <div className="fleet-panel">
      <div className="card">
        <HelpTitle help={F.contactHelp} style={{ marginTop: 0 }}>{F.contact}</HelpTitle>
        <form action={saveFleetContact} className="fleet-form">
          {hidden}
          <label className="fleet-field">
            <span>{sze ? F.holderName : F.contactName}</span>
            <input name="contact_name" defaultValue={account.contact_name || ''} required maxLength={40} autoComplete="name" />
          </label>
          <label className="fleet-field">
            <span>{sze ? F.holderKana : F.contactKana}</span>
            <input name="contact_kana" defaultValue={account.contact_kana || ''} required maxLength={40} lang="ja" />
          </label>
          <div className="fleet-actions">
            <SubmitButton>{F.save}</SubmitButton>
          </div>
        </form>
      </div>

      <div className="card">
        <h2 style={{ marginTop: 0 }}>{F.spaces(cars.length, account.max_active)}</h2>
        {cars.length === 0 && openNew.length === 0 && <p className="small muted">{F.noSpaces}</p>}
        <div className="fleet-cards">
          {cars.map((c) => {
            const pending = changeFor.get(c.id);
            return (
              <div key={c.id} className="fleet-car">
                <div className="fleet-car-head">
                  <strong style={nowrap}>{F.pass(c.pass_no)}</strong>
                  <span className={`pd-pill ${c.monitor_pending ? 'is-unpaid' : 'is-paid'}`}>{c.monitor_pending ? F.state.pending : F.state.active}</span>
                </div>
                <p className="fleet-plate" style={nowrap}>{plateText(c)}</p>
                {c.vehicle && <p className="small muted">{c.vehicle}</p>}
                {pending ? (
                  <p className="small">
                    <span className="pd-pill is-unpaid">{F.state.waiting}</span> {plateText(pending)}
                  </p>
                ) : (
                  <details className="fleet-change">
                    <summary>{F.change}</summary>
                    <p className="alert small" role="note">{F.changeWarn}</p>
                    <form action={requestFleetCar} className="fleet-form">
                      {hidden}
                      <input type="hidden" name="car" value={c.id} />
                      <VehicleChoice F={F} vehicles={vehicles} exclude={usedVehicles} />
                      <div className="fleet-actions">
                        <SubmitButton>{F.send}</SubmitButton>
                      </div>
                    </form>
                  </details>
                )}
              </div>
            );
          })}
          {openNew.map((r) => (
            <div key={`r${r.id}`} className="fleet-car">
              <div className="fleet-car-head">
                <span className="pd-pill is-unpaid">{F.state.waiting}</span>
              </div>
              <p className="fleet-plate" style={nowrap}>{plateText(r)}</p>
              {r.vehicle && <p className="small muted">{r.vehicle}</p>}
            </div>
          ))}
        </div>
        {free > 0 ? (
          <details className="fleet-change">
            <summary>{F.add}</summary>
            <form action={requestFleetCar} className="fleet-form">
              {hidden}
              <VehicleChoice F={F} vehicles={vehicles} exclude={usedVehicles} />
              <div className="fleet-actions">
                <SubmitButton>{F.send}</SubmitButton>
              </div>
            </form>
          </details>
        ) : (
          <p className="small muted" style={{ marginBottom: 0 }}>{F.noFree}</p>
        )}
      </div>

      <div className="card">
        <HelpTitle help={F.vehiclesHelp} style={{ marginTop: 0 }}>{F.vehicles}</HelpTitle>
        {vehicles.length === 0 ? (
          <p className="small muted">{F.noVehicles}</p>
        ) : (
          <ul className="fleet-vehicles">
            {vehicles.map((v) => (
              <li key={v.id}>
                <div>
                  <strong style={nowrap}>{plateText(v)}</strong>
                  {v.vehicle && <span className="small muted"> {v.vehicle}</span>}
                  <div className="small muted" style={nowrap}>
                    {SIZE_FIELDS.map((f) => `${v[f] ?? '—'}${F.sizeUnit[f]}`).join(' / ')}
                  </div>
                </div>
                {usedVehicles.has(v.id) ? (
                  <span className="pd-pill is-paid">{F.inUse}</span>
                ) : (
                  <form action={deleteFleetVehicle}>
                    {hidden}
                    <input type="hidden" name="vehicle" value={v.id} />
                    <SubmitButton className="btn btn-line" confirm={`${F.remove}：${plateText(v)}`}>
                      {F.remove}
                    </SubmitButton>
                  </form>
                )}
              </li>
            ))}
          </ul>
        )}

        <details className="fleet-change" open={vehicles.length === 0}>
          <summary>{F.newVehicle}</summary>
          <form action={addFleetVehicle} className="fleet-form">
            {hidden}
            <label className="fleet-field">
              <span>{F.vehicle}</span>
              <input name="vehicle" maxLength={60} />
            </label>
            <fieldset className="fleet-plate-in">
              <legend>{F.plate}</legend>
              {Object.entries(F.plateParts).map(([k, label]) => (
                <label key={k} className="fleet-field">
                  <span>{label}</span>
                  <input name={k} required lang="ja" maxLength={k === 'plate_office' ? 8 : 4} inputMode={k === 'plate_class' || k === 'plate_number' ? 'numeric' : undefined} />
                </label>
              ))}
            </fieldset>
            <fieldset className="fleet-plate-in">
              <legend>{F.sizeTitle}</legend>
              {SIZE_FIELDS.map((f) => (
                <label key={f} className="fleet-field">
                  <span>
                    {F.fieldName[f]}（{F.sizeUnit[f]}）
                  </span>
                  <input name={f} required inputMode="numeric" maxLength={6} />
                </label>
              ))}
              <p className="small muted" style={{ gridColumn: '1 / -1', margin: 0 }}>{F.sizeNote}</p>
            </fieldset>
            <div className="fleet-actions">
              <SubmitButton>{F.register}</SubmitButton>
            </div>
          </form>
        </details>
      </div>
    </div>
  );
}
