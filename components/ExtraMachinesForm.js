'use client';

// Request for extra QR discount ticket machines with the same values as the simulator (owner, 2026-12-06):
// the fee after each whole hour from the shop's opening time, or 全額無料. The older form offered the
// discount codes of the paper-ticket rate (300円（1時間無料）…), which no longer match a shop's settings.
// Field names as in the application: count, v_<machine>_0, v_<machine>_1 (lib/value-items.js).
import { useState } from 'react';
import SubmitButton from '@/components/SubmitButton';
import { nearSteps } from '@/components/PartnerSim';
import { valueChoices, hotelStays, labelHours, FULL, MAX_MACHINES, valueRank } from '@/lib/value-items';
import { applyValuesText } from '@/lib/content/apply-values';
import { getContent } from '@/lib/content';

export default function ExtraMachinesForm({ action, lang = 'ja', open, close, defaults = [], labels, hotel = false }) {
  const t = applyValuesText(lang);
  const c = getContent(lang);
  const steps = valueChoices(open, close, { hotel });
  const ok = (v) => v === FULL || steps.includes(v);
  const first = ok(defaults[0]) ? defaults[0] : steps[0];
  const second = ok(defaults[1]) ? defaults[1] : '';
  const [count, setCount] = useState(1);
  const [items, setItems] = useState(() => Array.from({ length: MAX_MACHINES }, () => (second !== '' && valueRank(first) > valueRank(second) ? [second, first] : [first, second])));
  const [all, setAll] = useState(false);
  // A hotel's stays read 「1泊（3,000円）」 (owner, 2026-12-24)
  const stays = hotel ? hotelStays(open, close) : [];
  const label = (v) => {
    if (v === FULL) return t.full;
    const stay = stays.find((x) => x.value === v);
    const yenText = c.yen(v.toLocaleString('ja-JP'));
    return stay ? t.stayValue(stay.nights, yenText) : t.amountValue(yenText, labelHours(open, v));
  };
  const setValue = (i, j, raw) => {
    const v = raw === '' ? '' : raw === FULL ? FULL : Number(raw);
    // Lower value on button 1 (owner, 2026-12-26): a pair the other way round is swapped as soon as it is chosen
    const inOrder = ([a, b]) => (a !== '' && b !== '' && valueRank(a) > valueRank(b) ? [b, a] : [a, b]);
    setItems(items.map((row, k) => (k === i ? inOrder(j === 0 ? [v, row[1]] : [row[0], v]) : row)));
  };
  const options = (i, j) => (all ? steps : nearSteps(steps, first, second, items[i][j]));

  return (
    <form action={action} className="form">
      <label htmlFor="count">{t.count}</label>
      {/* No 1–5 limit (owner, 2026-12-10) */}
      <input id="count" name="count" type="number" min={1} max={MAX_MACHINES} step={1} value={count} onChange={(e) => setCount(Math.min(Math.max(Number(e.target.value) || 1, 1), MAX_MACHINES))} style={{ maxWidth: 120 }} />
      {Array.from({ length: count }, (_, i) => (
        <fieldset key={i} className="order-machine">
          <legend>{labels.machine.replace('{n}', i + 1)}</legend>
          <div className="order-machine-row">
            <div className="form">
              <label htmlFor={`v_${i}_0`}>{t.value1}</label>
              <select id={`v_${i}_0`} name={`v_${i}_0`} value={items[i][0]} required onChange={(e) => setValue(i, 0, e.target.value)}>
                {options(i, 0).map((v) => (
                  <option key={v} value={v}>
                    {label(v)}
                  </option>
                ))}
                <option value={FULL}>{label(FULL)}</option>
              </select>
            </div>
            <div className="form">
              <label htmlFor={`v_${i}_1`}>{t.value2}</label>
              <select id={`v_${i}_1`} name={`v_${i}_1`} value={items[i][1]} onChange={(e) => setValue(i, 1, e.target.value)}>
                <option value="">{labels.none}</option>
                {options(i, 1).map((v) => (
                  <option key={v} value={v}>
                    {label(v)}
                  </option>
                ))}
                <option value={FULL}>{label(FULL)}</option>
              </select>
            </div>
          </div>
        </fieldset>
      ))}
      {steps.length > nearSteps(steps, first, second).length && (
        <label className="check small">
          <input type="checkbox" checked={all} onChange={(e) => setAll(e.target.checked)} />
          <span>{t.showAll}</span>
        </label>
      )}
      <SubmitButton className="btn btn-primary" confirm={labels.confirm}>
        {labels.submit}
      </SubmitButton>
    </form>
  );
}
