'use client';

// Choices shown as buttons instead of a menu (owner, 2026-12-15): a shop sees every option at once.
// Native radio buttons under the chips, so keyboard, required and form checks work as before.
// Orange frame = choosing (owner, 2026-12-07); the chosen one is filled orange with a check mark.
// A long choice may wrap on a phone, but an amount never breaks across lines
function nowrapAmounts(text) {
  if (typeof text !== 'string') return text;
  return text.split(/(¥?[\d,]+(?:円|日元)?)/).map((x, i) => (i % 2 ? <span key={i} className="nowrap">{x}</span> : x));
}

export default function ChoiceChips({ name, options, value, onChange, required = false, labelledBy, label, starLabel }) {
  return (
    <div className="choice-chips" role="radiogroup" aria-labelledby={labelledBy} aria-label={labelledBy ? undefined : label}>
      {options.map((o) => (
        <label key={String(o.value)} className="choice-chip">
          <input
            type="radio"
            name={name}
            value={String(o.value)}
            checked={String(value) === String(o.value)}
            required={required}
            onChange={() => onChange(o.value)}
          />
          {o.star && (
            <>
              <span className="choice-star" aria-hidden="true">★</span>
              {starLabel && <span className="sr-only">{starLabel}</span>}
            </>
          )}
          <span>{nowrapAmounts(o.label)}</span>
        </label>
      ))}
    </div>
  );
}
