'use client';

// Information sheet of a partner shop, posted in the car park (owner, 2026-12-07). Its text comes from what
// the shop entered (hours exactly as entered in the simulator, the parking benefit from the settings); the
// shop sees the sheet as it will look next to the consent and changes its lines directly on it, except the
// parking benefit (owner, 2026-12-08: no separate fields repeating the card; keep the editing). Drawn like
// the cards posted today and always in Japanese.
import { useEffect, useState } from 'react';
import { useSim } from '@/components/PartnerSim';
import { programText } from '@/lib/content/program';
import { scheduleText, closedDaysText } from '@/lib/schedule';
import { hoursForValue, parseTime } from '@/lib/partner-rate';
import { FULL } from '@/lib/value-items';
import qrcode from 'qrcode-generator';

/** The website address as a URL to encode, or null while it is not a valid http(s) address. */
export function websiteUrl(text) {
  try {
    // Same as the server when it saves the application: an address without http(s):// gets https:// in front
    const raw = String(text || '').trim();
    const u = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
    return /^https?:$/.test(u.protocol) && u.hostname.includes('.') ? u.href : null;
  } catch {
    return null;
  }
}

/** QR code of the shop's website, drawn from the address entered (owner, 2026-12-08: made from the web address, no upload). */
function WebsiteQr({ url, label = url }) {
  const qr = qrcode(0, 'M');
  qr.addData(url);
  qr.make();
  const n = qr.getModuleCount();
  let d = '';
  for (let r = 0; r < n; r += 1) for (let c = 0; c < n; c += 1) if (qr.isDark(r, c)) d += `M${c} ${r}h1v1h-1z`;
  return (
    <svg viewBox={`-2 -2 ${n + 4} ${n + 4}`} shapeRendering="crispEdges" role="img" aria-label={label}>
      <rect x="-2" y="-2" width={n + 4} height={n + 4} fill="#fff" />
      <path d={d} fill="#000" />
    </svg>
  );
}

/** Number on the map pin: the numeric part of the Partner ID without leading zeros (P001 -> 1); "–" before
 * approval, when there is no Partner ID yet (owner, 2026-12-08). */
export function pinNumber(code) {
  const digits = String(code || '').replace(/\D/g, '');
  return digits ? String(Number(digits)) : '–';
}

/** The sheet as the shop left it under its consent, read-only, for the admin partner page (owner, 2026-12-08). */
export function SignCard({ sheet, code, logo = null, website = '' }) {
  const s = programText('ja').sign;
  const url = websiteUrl(website);
  return (
    <div className="sign-card sign-card-print" lang="ja">
      <div className="sign-top">
        <span className="sign-pin">{pinNumber(code)}</span>
        <span className="sign-name">{logo ? <img className="sign-logo" src={logo} alt={sheet.name || ''} /> : <span className="sign-text">{sheet.name}</span>}</span>
      </div>
      <div className="sign-body">
        {url && (
          <span className="sign-qr">
            <WebsiteQr url={url} />
          </span>
        )}
        <div className="sign-main">
          <p className="sign-row">
            <span className="sign-text">{sheet.line}</span>
            {sheet.phone && <span className="sign-phone">☎ {sheet.phone}</span>}
          </p>
          <p className="sign-row sign-offer">
            <span>{s.visitors}</span>
            <span className="sign-benefit">{sheet.benefit}</span>
          </p>
          <hr />
          <p className="sign-hours sign-text">{sheet.hours}</p>
          <p className="sign-closed">定休日：{sheet.closed || 'なし'}</p>
        </div>
      </div>
    </div>
  );
}

/** Number of characters as the ticket counts them (one per character, emoji included). */
const chars = (v) => [...String(v || '')].length;
const firstChars = (v, n) => [...String(v || '')].slice(0, n).join('');

/** Sample of the QR discount ticket the shop's machine prints, laid out like Amano's 設定定義シート example
 * (owner, 2026-12-11: "the store can see how its name is going to be displayed"). ②店舗名 holds 10 characters;
 * it starts from the store name and is changed on the ticket. ⑥ is button 1's value. An image, not the
 * exact print. */
function TicketSample({ s, name, setName, value }) {
  // Set in the browser: the server's clock is another minute and time zone, and React reports the difference
  const [date, setDate] = useState('\u00a0');
  useEffect(() => {
    const now = new Date();
    const p2 = (x) => String(x).padStart(2, '0');
    setDate(`${now.getFullYear()}/${p2(now.getMonth() + 1)}/${p2(now.getDate())}　${p2(now.getHours())}:${p2(now.getMinutes())}`);
  }, []);
  // ⑥ is the amount in yen (owner, 2026-12-11: 「割引金額 … 円 not time」); 全額割引 for the full fee
  const discount = value == null ? '' : value === FULL ? s.ticketFull : `${Number(value).toLocaleString('ja-JP')}円`;
  return (
    <div className="ticket-wrap">
      <p className="ticket-title">{s.ticketTitle}</p>
      <input type="hidden" name="ticket_name" value={name} />
      <div className="ticket" lang="ja" aria-label={s.ticketTitle}>
        <p className="ticket-park">谷塚駅東口共同駐車場</p>
        <p className="ticket-shop">
          <input className="sign-in ticket-in" maxLength={10} value={name} aria-label={s.ticketName} onChange={(e) => setName(e.target.value)} />
        </p>
        <p className="ticket-kind">サービス券</p>
        <p className="ticket-date">{date}</p>
        <p className="ticket-no">発行機No.000000-0001　発行No.000000001</p>
        <p className="ticket-discount">
          <span>割引金額</span>
          <span>{discount}</span>
        </p>
        <span className="ticket-qr">
          <WebsiteQr url="SAMPLE" label="QR" />
        </span>
        <p className="ticket-valid">＜当日限り有効＞</p>
        <p className="ticket-foot">本券のQRコードを精算機にかざしてください</p>
        <p className="ticket-foot">QRコードは㈱デンソーウェーブの登録商標です</p>
      </div>
      <p className="small muted ticket-count">{s.ticketCount(chars(name))}</p>
    </div>
  );
}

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
  // One line of the sheet, written over directly (dotted underline shows it can be changed)
  const line = (k, max, extra = {}) => (
    <input className={`sign-in sign-in-${k}`} name={`sign_${k}`} maxLength={max} value={value(k)} aria-label={s[k]} onChange={(e) => setEdits({ ...edits, [k]: e.target.value })} {...extra} />
  );
  const benefit = ready ? benefitText(saved, s) : '';
  // ②店舗名 on the ticket: the first 10 characters of the store name until the shop changes it
  const ticketName = edits.ticket ?? firstChars(value('name'), 10);
  const cut = edits.ticket == null && chars(value('name')) > 10;

  return (
    <div className="sign-wrap">
      <div className="sign-head">
        <p className="sign-title">{s.title}</p>
        <p className="small muted">
          {s.intro}
          {s.jaOnly}
        </p>
      </div>
      <input type="hidden" name="sign_benefit" value={benefit} />
      {/* The QR ticket sample on the left of the sheet on a computer, above it on a phone (owner, 2026-12-11) */}
      <div className="sign-pair">
      <TicketSample s={s} name={ticketName} setName={(v) => setEdits({ ...edits, ticket: v })} value={ready ? saved.machines[0]?.[0] : null} />
      {/* The sheet as posted: number pin, name (logo) box, details box (lang="ja": always Japanese) */}
      <div className="sign-card" lang="ja" aria-label={s.title}>
        <div className="sign-top">
          <span className="sign-pin" aria-hidden="true">
            –
          </span>
          {/* The logo when the shop chose one in step 6, otherwise the name (owner, 2026-12-07) */}
          <span className="sign-name">
            {logo ? (
              <>
                <img className="sign-logo" src={logo} alt={value('name')} />
                <input type="hidden" name="sign_name" value={value('name')} />
              </>
            ) : (
              line('name', 100)
            )}
          </span>
        </div>
        <div className="sign-body">
          {websiteUrl(entries.website) && (
            <span className="sign-qr">
              <WebsiteQr url={websiteUrl(entries.website)} />
            </span>
          )}
          <div className="sign-main">
            <p className="sign-row">
              {line('line', 100)}
              <span className="sign-phone">☎ {line('phone', 30, { inputMode: 'tel' })}</span>
            </p>
            <p className="sign-row sign-offer">
              <span>{s.visitors}</span>
              <span className="sign-benefit">{benefit}</span>
            </p>
            <hr />
            <textarea
              className="sign-in sign-hours"
              name="sign_hours"
              maxLength={300}
              rows={Math.max(1, value('hours').split('\n').length)}
              value={value('hours')}
              aria-label={s.hours}
              onChange={(e) => setEdits({ ...edits, hours: e.target.value })}
            />
            <p className="sign-closed">
              定休日：{line('closed', 100, { placeholder: 'なし' })}
            </p>
          </div>
        </div>
      </div>
      </div>
      {cut && <p className="small muted">{s.ticketCut}</p>}
      {!ready && <p className="small simx-warn">{s.notSaved}</p>}
    </div>
  );
}
