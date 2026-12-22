'use client';

// Active cars and registered cars with one button (owner, 2026-12-22): the button works only when the same number
// is selected in both lists. Free places are rows of the active list while the contract allows more cars.
import { useEffect, useRef, useState } from 'react';
import { ArrowLeftRight, Trash2 } from 'lucide-react';
import { useLang } from '@/components/LangProvider';
import SubmitButton from '@/components/SubmitButton';
import { fleetText } from '@/lib/content/fleet';
import { swapFleetCars, deleteFleetVehicle } from '@/lib/actions/fleet';

function Row({ id, on, toggle, plate, meta, note, children }) {
  return (
    <li className={`fleet-car${on ? ' is-on' : ''}`}>
      <label>
        <input type="checkbox" checked={on} onChange={() => toggle(id)} />
        <span>
          <span className="fleet-plate">{plate}</span>
          {meta && <span className="fleet-meta">{meta}</span>}
          {note && <span className="fleet-meta is-warn">{note}</span>}
        </span>
      </label>
      {children}
    </li>
  );
}

/** cars: [{ id, plate, meta, monitor, leaveOn }], vehicles: [{ id, plate, meta }] not in use. */
export default function FleetSwap({ accountId, cars, vehicles, limit, contactOk }) {
  const F = fleetText(useLang());
  const [sel, setSel] = useState([]);
  const [asking, setAsking] = useState(null); // 'swap' or the car to delete
  const box = useRef(null);

  // New data from the server (after a form): close the question and start again.
  useEffect(() => {
    box.current?.close();
    setSel([]);
  }, [cars, vehicles]);

  const toggle = (id) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const ask = (what) => {
    setAsking(what);
    box.current?.showModal();
  };
  const free = Array.from({ length: Math.max(limit - cars.length, 0) }, (_, i) => `f${i}`);
  const out = cars.filter((c) => sel.includes(`a${c.id}`));
  const places = free.filter((f) => sel.includes(f)).length;
  const into = vehicles.filter((v) => sel.includes(`r${v.id}`));
  const o = out.length + places;
  const same = o > 0 && o === into.length;
  const status = !contactOk ? F.pickContact : same ? F.pickOk(o) : o || into.length ? F.pickDiff(o, into.length) : F.pickNone;
  const del = asking && asking !== 'swap' ? asking : null;

  return (
    <div className="card fleet-lists">
      <div className="fleet-active">
        <h2>
          {F.active} <span className="fleet-count">{F.count(cars.length, limit)}</span>
        </h2>
        <p className="small muted">{F.activeNote}</p>
        <ul className="fleet-cars">
          {cars.map((c) => (
            <Row
              key={c.id}
              id={`a${c.id}`}
              on={sel.includes(`a${c.id}`)}
              toggle={toggle}
              plate={c.plate}
              meta={c.meta}
              note={c.leaveOn ? F.leaves(c.leaveOn) : c.monitor ? F.monitor : null}
            />
          ))}
          {free.map((f) => (
            <Row key={f} id={f} on={sel.includes(f)} toggle={toggle} plate={F.free} meta={F.freeNote} />
          ))}
          {cars.length + free.length === 0 && <li className="fleet-empty">{F.noActive}</li>}
        </ul>
      </div>

      <div className="fleet-bar">
        <p id={`fleet-status-${accountId}`} aria-live="polite">{status}</p>
        <button type="button" className="btn btn-primary" disabled={!same || !contactOk} aria-describedby={`fleet-status-${accountId}`} onClick={() => ask('swap')}>
          <ArrowLeftRight size={18} aria-hidden="true" />
          {F.swap}
        </button>
      </div>

      <div className="fleet-registered">
        <h2>{F.registered}</h2>
        <p className="small muted">{F.registeredNote}</p>
        <ul className="fleet-cars">
          {vehicles.map((v) => (
            <Row key={v.id} id={`r${v.id}`} on={sel.includes(`r${v.id}`)} toggle={toggle} plate={v.plate} meta={v.meta}>
              <button type="button" className="fleet-bin" aria-label={`${F.remove} ${v.plate}`} onClick={() => ask(v)}>
                <Trash2 size={18} aria-hidden="true" />
              </button>
            </Row>
          ))}
          {vehicles.length === 0 && <li className="fleet-empty">{F.noRegistered}</li>}
        </ul>
      </div>

      <dialog ref={box} className="fleet-dialog" aria-labelledby={`fleet-ask-${accountId}`}>
        <form action={del ? deleteFleetVehicle : swapFleetCars}>
          <h2 id={`fleet-ask-${accountId}`}>{del ? F.removeAsk : F.ask}</h2>
          <input type="hidden" name="account" value={accountId} />
          {del ? (
            <>
              <input type="hidden" name="vehicle" value={del.id} />
              <p className="fleet-plate">{del.plate}</p>
            </>
          ) : (
            <>
              <input type="hidden" name="free" value={places} />
              {out.map((c) => <input key={c.id} type="hidden" name="out" value={c.id} />)}
              {into.map((v) => <input key={v.id} type="hidden" name="in" value={v.id} />)}
              <dl>
                {out.length > 0 && (
                  <>
                    <dt>{F.out}</dt>
                    <dd>{out.map((c) => <span key={c.id} className="fleet-plate">{c.plate}</span>)}</dd>
                  </>
                )}
                <dt>{F.in}</dt>
                <dd>{into.map((v) => <span key={v.id} className="fleet-plate">{v.plate}</span>)}</dd>
              </dl>
              {out.length > 0 && <p className="fleet-outside">{F.outside}</p>}
            </>
          )}
          <div className="fleet-dialog-acts">
            <button type="button" className="btn btn-line" onClick={() => box.current?.close()}>{F.cancel}</button>
            <SubmitButton className={del ? 'btn btn-danger' : 'btn btn-primary'}>{del ? F.removeDo : F.swap}</SubmitButton>
          </div>
        </form>
      </dialog>
    </div>
  );
}
