'use client';

// Register a car with the fields of the 車検証 (owner, 2026-12-22). A 車名 + 型式 we already have fills in the sizes;
// a different size is a warning, a size over the car park's limit is an error and the car cannot be registered.
import { useActionState, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { useLang } from '@/components/LangProvider';
import SubmitButton from '@/components/SubmitButton';
import { fleetText } from '@/lib/content/fleet';
import { VEHICLE_FIELDS, PLATE_FIELDS, SIZE_FIELDS, readField, findModel, formUnit, formLimit } from '@/lib/monthly-requests';
import { addFleetVehicle } from '@/lib/actions/fleet';

const shown = (f, saved) => String(saved / formUnit(f).per);

export default function FleetCarForm({ accountId, models, open }) {
  const F = fleetText(useLang());
  const [v, setV] = useState({});
  const [left, setLeft] = useState({}); // fields the person has left, or all after pressing the button
  const [state, action] = useActionState(addFleetVehicle, {});
  const [sent, setSent] = useState(null); // the values the server answered about
  const form = useRef(null);
  const model = findModel(models, v.vehicle, v.model_code);
  const uid = (f) => `car-${accountId}-${f}`;

  function change(f, value) {
    const next = { ...v, [f]: value };
    if (f === 'vehicle' || f === 'model_code') {
      const now = findModel(models, next.vehicle, next.model_code);
      if (now !== model) {
        for (const s of SIZE_FIELDS) {
          const filled = model && next[s] === shown(s, model[s]);
          if (now && (!next[s] || filled)) next[s] = shown(s, now[s]);
          else if (!now && filled) next[s] = '';
        }
      }
    }
    setV(next);
  }

  function message(f) {
    const [label] = F.field[f];
    const r = readField(f, v[f]);
    const size = SIZE_FIELDS.includes(f);
    const err = r.error || (sent?.[f] === v[f] && state.errors?.[f]);
    if (err === 'dup') return { cls: ' is-bad', text: F.fieldError.dup };
    if (err === 'empty' && !left.all) return { cls: '', text: '' };
    // A limit is shown while typing; the other errors after leaving the field.
    if (err && (left[f] || left.all || err === 'over')) {
      const text = err === 'empty' ? F.fieldError.empty(label) : err === 'over' ? F.fieldError.over(label, formLimit(f), formUnit(f).unit) : size ? F.fieldError.number(label) : F.fieldError[f];
      return { cls: ' is-bad', text };
    }
    if (err || !size || !model) return { cls: '', text: '' };
    if (r.value !== model[f]) return { cls: ' is-warn', text: F.differs(shown(f, model[f]), formUnit(f).unit) };
    return { cls: ' is-auto', text: '' };
  }

  function submit(e) {
    const bad = VEHICLE_FIELDS.find((f) => readField(f, v[f]).error);
    setLeft({ all: true });
    setSent(v);
    if (!bad) return;
    e.preventDefault();
    form.current?.elements.namedItem(bad)?.focus();
  }

  const field = (f) => {
    const [label, hint] = F.field[f];
    const size = SIZE_FIELDS.includes(f);
    const m = message(f);
    const { unit } = formUnit(f);
    const help = [size && F.upTo(formLimit(f), unit), hint].filter(Boolean).join(F.sep);
    return (
      <div key={f} className={`fleet-in${m.cls}`}>
        <label htmlFor={uid(f)}>
          {label}
          <small>{help}</small>
        </label>
        <span className="fleet-in-box">
          <input
            id={uid(f)}
            name={f}
            value={v[f] || ''}
            onChange={(e) => change(f, e.target.value)}
            onBlur={() => v[f] && setLeft((l) => ({ ...l, [f]: true }))}
            autoComplete="off"
            lang="ja"
            maxLength={40}
            inputMode={size || f === 'plate_class' || f === 'plate_number' ? 'numeric' : undefined}
            aria-invalid={m.cls === ' is-bad'}
            aria-describedby={`${uid(f)}-m`}
          />
          {size && <span>{unit}</span>}
        </span>
        <p id={`${uid(f)}-m`} className="fleet-in-msg">{m.text}</p>
      </div>
    );
  };

  return (
    <details className="card fleet-fold" open={open}>
      <summary>
        <h2>{F.add}</h2>
        <ChevronDown size={18} aria-hidden="true" />
      </summary>
      <form ref={form} action={action} onSubmit={submit} noValidate className="fleet-car-form">
        <input type="hidden" name="account" value={accountId} />
        <p className="muted">{F.addNote}</p>
        <fieldset>
          <legend>{F.plate}</legend>
          <div className="fleet-in-grid is-plate">{PLATE_FIELDS.map(field)}</div>
        </fieldset>
        <div className="fleet-in-grid">{['vehicle', 'model_code'].map(field)}</div>
        <p className="fleet-found" role="status">{model ? F.found : ''}</p>
        <div className="fleet-in-grid is-size">{SIZE_FIELDS.map(field)}</div>
        {state.failed && <p className="alert is-error" role="alert">{F.error.failed}</p>}
        <SubmitButton>{F.register}</SubmitButton>
      </form>
    </details>
  );
}
