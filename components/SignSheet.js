'use client';

// Information sheet of a partner shop, posted in the car park (owner, 2026-12-07). The form proposes its
// text from what the shop entered (hours exactly as entered in the simulator); the shop can change every
// line except the parking benefit, which comes from the settings saved in step 1, and sees the sheet as it
// will look next to the consent. The sheet is drawn like the cards posted today and is always in Japanese.
import { useSim } from '@/components/PartnerSim';
import { programText } from '@/lib/content/program';
import { scheduleText, closedDaysText } from '@/lib/schedule';
import { hoursForValue, parseTime } from '@/lib/partner-rate';
import { FULL } from '@/lib/value-items';

export const SIGN_FIELDS = ['name', 'line', 'phone', 'hours', 'closed'];

/** Parking benefit line from the saved values: 「1時間割引」, 「駐車料金無料」, several joined with ／. */
export function benefitText(saved, s) {
  if (!saved) return '';
  const start = parseTime(saved.open);
  const values = [...new Set(saved.machines.flat().filter((v) => v != null))].sort((a, b) => (a === FULL ? 1 : b === FULL ? -1 : a - b));
  // The hours a value surely covers (a value at the daily maximum covers more; the sheet names the least)
  return values.map((v) => (v === FULL ? s.free : s.hoursOff(hoursForValue(start, v)[0]))).join('／');
}

/** Text the form proposes, from the entries: { name, line, phone, hours, closed }. */
export function proposedSign(saved, entries) {
  const ja = programText('ja');
  const periods = saved?.periods;
  return {
    name: entries.company || '',
    line: ja.categories[entries.category] || '',
    phone: entries.public_phone || '',
    hours: saved ? scheduleText('ja', periods) || `${saved.open}〜${saved.close}` : '',
    closed: saved ? [closedDaysText('ja', periods), saved.closedNote].filter(Boolean).join('、') : '',
  };
}

export default function SignSheet({ lang, entries, edits, setEdits, logo = null }) {
  const t = programText(lang);
  const s = t.sign;
  const { saved, dirty } = useSim();
  const ready = saved && !dirty;
  const proposal = proposedSign(ready ? saved : null, entries);
  const value = (k) => edits[k] ?? proposal[k];
  const benefit = ready ? benefitText(saved, s) : '';

  return (
    <div className="sign-wrap">
      <div className="sign-head">
        <p className="sign-title">{s.title}</p>
        <p className="small muted">
          {s.intro}
          {s.jaOnly}
        </p>
      </div>
      <div className="sign-edit">
        {SIGN_FIELDS.map((k) => (
          <label key={k} className="sign-field">
            <span>{s[k]}</span>
            {k === 'hours' ? (
              <textarea name={`sign_${k}`} rows={2} maxLength={300} value={value(k)} onChange={(e) => setEdits({ ...edits, [k]: e.target.value })} />
            ) : (
              <input name={`sign_${k}`} maxLength={k === 'phone' ? 30 : 100} value={value(k)} onChange={(e) => setEdits({ ...edits, [k]: e.target.value })} />
            )}
          </label>
        ))}
        <input type="hidden" name="sign_benefit" value={benefit} />
        {!ready && <p className="small simx-warn">{s.notSaved}</p>}
      </div>

      {/* The sheet as posted: number pin, name (logo) box, details box (lang="ja": always Japanese) */}
      <div className="sign-card" lang="ja" aria-label={s.title}>
        <div className="sign-top">
          <span className="sign-pin" aria-hidden="true">
            –
          </span>
          {/* The logo when the shop chose one in step 6, otherwise the name (owner, 2026-12-07) */}
          <span className="sign-name">{logo ? <img className="sign-logo" src={logo} alt={value('name')} /> : value('name') || ' '}</span>
        </div>
        <div className="sign-body">
          {entries.website && (
            <span className="sign-qr" aria-hidden="true">
              {s.qr}
            </span>
          )}
          <div className="sign-main">
            <p className="sign-row">
              <span>{value('line')}</span>
              {value('phone') && <span className="sign-phone">☎ {value('phone')}</span>}
            </p>
            <p className="sign-row sign-offer">
              <span>{s.visitors}</span>
              <span className="sign-benefit">{benefit}</span>
            </p>
            <hr />
            <p className="sign-hours">{value('hours')}</p>
            {value('closed') && <p className="sign-closed">定休日：{value('closed')}</p>}
          </div>
        </div>
      </div>
    </div>
  );
}
