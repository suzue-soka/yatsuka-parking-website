'use client';

// A later approval allows fewer cars: the account picks which ones end that day (owner, 2026-12-22).
import { useState } from 'react';
import { useLang } from '@/components/LangProvider';
import SubmitButton from '@/components/SubmitButton';
import { fleetText } from '@/lib/content/fleet';
import { setFleetLeaving } from '@/lib/actions/fleet';

export default function FleetLeaving({ accountId, day, limit, cars }) {
  const L = fleetText(useLang()).leaving;
  const need = cars.length - limit;
  const [sel, setSel] = useState(cars.filter((c) => c.leaveOn === day).map((c) => c.id));
  return (
    <form action={setFleetLeaving} className="card fleet-leaving">
      <h2>{L.title(day, limit)}</h2>
      <p>{L.pick(need)}</p>
      <input type="hidden" name="account" value={accountId} />
      <input type="hidden" name="day" value={day} />
      <ul className="fleet-cars">
        {cars.map((c) => (
          <li key={c.id} className={`fleet-car${sel.includes(c.id) ? ' is-on' : ''}`}>
            <label>
              <input type="checkbox" name="car" value={c.id} checked={sel.includes(c.id)} onChange={() => setSel((s) => (s.includes(c.id) ? s.filter((x) => x !== c.id) : [...s, c.id]))} />
              <span>
                <span className="fleet-plate">{c.plate}</span>
                {c.meta && <span className="fleet-meta">{c.meta}</span>}
              </span>
            </label>
          </li>
        ))}
      </ul>
      <SubmitButton disabled={sel.length !== need}>{L.save}</SubmitButton>
    </form>
  );
}
