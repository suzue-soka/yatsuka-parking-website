'use client';

// Information sheet of a partner shop, posted in the car park (owner, 2026-12-07). Its text comes from what
// the shop entered (hours exactly as entered in the simulator, the parking benefit from the settings); the
// shop sees the sheet as it will look next to the consent and changes its lines directly on it, except the
// parking benefit (owner, 2026-12-08: no separate fields repeating the card; keep the editing). Drawn like
// the cards posted today and always in Japanese.
import { useEffect, useState } from 'react';
import SignMap, { SignMapNote } from '@/components/SignMap';
import { useSim } from '@/components/PartnerSim';
import { OTHER_LINE, clinicWho } from '@/lib/content/card-lines';
import { keptSign } from '@/lib/sign-restore';
import { programText } from '@/lib/content/program';
import { applyValuesText } from '@/lib/content/apply-values';
import { scheduleText, closedDaysText } from '@/lib/schedule';
import { FULL } from '@/lib/value-items';
import { websiteUrl } from '@/lib/sign-card';
import { fitLogo } from '@/lib/logo-fit';
import { benefitItems, closedLabel, closedLine, condLines, conditionText, discountText, emWidth, hoursLines, hoursMin, hoursRows, hoursSize, lineMin, offerSizes, fitSize, wordsFor } from '@/lib/sign-card';
import qrcode from 'qrcode-generator';
import { Pencil } from 'lucide-react';

export { websiteUrl };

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

/**
 * The shop's logo in the name box (owner, 2026-12-22, option 2): a logo with one flat background colour fills
 * the box with that colour and is shown without its surplus background, so it reads larger; photos and
 * patterned backgrounds show as before. Worked out in the browser from the file; the file is not changed.
 */
function SignLogo({ src, alt }) {
  const [fit, setFit] = useState(null);
  useEffect(() => {
    let off = false;
    let made = null;
    setFit(null);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const w = img.naturalWidth;
        const h = img.naturalHeight;
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        const ctx = c.getContext('2d', { willReadFrequently: true });
        ctx.drawImage(img, 0, 0);
        const r = fitLogo(ctx.getImageData(0, 0, w, h).data, w, h);
        if (!r) return;
        // The part to show, at the file's own resolution
        const out = document.createElement('canvas');
        out.width = r.box.w;
        out.height = r.box.h;
        out.getContext('2d').drawImage(img, r.box.x, r.box.y, r.box.w, r.box.h, 0, 0, r.box.w, r.box.h);
        out.toBlob((blob) => {
          if (off || !blob) return;
          made = URL.createObjectURL(blob);
          setFit({ url: made, color: r.color });
        }, 'image/png');
      } catch {
        // An image the browser may not read (another site without permission) stays as it is
      }
    };
    img.src = src;
    return () => {
      off = true;
      if (made) URL.revokeObjectURL(made);
    };
  }, [src]);
  if (!fit) return <img className="sign-logo" src={src} alt={alt} />;
  return (
    <span className="sign-logo-fit" style={fit.color ? { background: fit.color } : undefined}>
      <img className="sign-logo" src={fit.url} alt={alt} />
    </span>
  );
}

/** Number on the map pin: the numeric part of the Partner ID without leading zeros (P001 -> 1); "–" before
 * approval, when there is no Partner ID yet (owner, 2026-12-08). */
export function pinNumber(code) {
  const digits = String(code || '').replace(/\D/g, '');
  return digits ? String(Number(digits)) : '–';
}

/** Location marker in the circle while the shop applies: there is no Partner ID yet, so no number (owner,
 * 2026-12-16 "+++"). The admin copy keeps the number (or "–"). */
function PinMark() {
  return (
    <svg className="sign-pin-mark" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13a7 7 0 0 0-7-7zm0 9.6A2.6 2.6 0 1 1 12 6.4a2.6 2.6 0 0 1 0 5.2z" fill="currentColor" />
    </svg>
  );
}

/**
 * The card as posted on the map sign, 170 x 110 mm (owner, 2026-12-16): pin and name (logo) box on top; under
 * them the details on the left (QR, business, phone, hours, closed days) and the discounts on the right, one
 * per row with their purchase condition. Sizes are in percent of the card's width (cqw), so the preview and
 * the admin copy keep the posted proportions. `hours`, `closed`, `name`, `line` and `phone` may be inputs.
 * The closed days are a line only when there are some, 「休診日」 for a clinic, and never for a hotel (owner,
 * 2026-12-25): `closedText` is the text, `closed` what is drawn after the label (the text, or its input).
 */
// A size in percent of the card's width, never under 11 px: on a phone the card is about 300 px wide and its
// small lines fell to 9-10 px (owner, 2026-12-25). `min` false: the lines would not fit at 11 px, so they keep
// the size that shows all of them
const cq = (n, min = true) => (min ? `max(11px, ${n}cqw)` : `${n}cqw`);

function CardLayout({ s, pin, name, qr, line, phone, hours, hoursText, closed, closedText, category, benefit, heading }) {
  const items = benefitItems(benefit);
  const sizes = offerSizes(items);
  const closedShown = closedLine(category, closedText) || (closed && category !== 'hotel' ? `${closedLabel(category)}：` : '');
  const closedSize = fitSize(closedShown, 52, 3.5);
  return (
    <div className="sign-inner">
      <div className="sign-top">
        <span className="sign-pin" aria-hidden={typeof pin === 'string' && pin !== '–' ? undefined : 'true'}>
          {pin}
        </span>
        <span className="sign-name">{name}</span>
      </div>
      <div className="sign-body">
        <div className="sign-main">
          <div className="sign-who">
            {qr && <span className="sign-qr">{qr}</span>}
            <div className="sign-who-text">
              <p className="sign-line">{line}</p>
              <p className="sign-phone">☎ {phone}</p>
            </div>
          </div>
          {hours ?? <SignHours text={hoursText} />}
          {closedShown && (
            <p className="sign-closed" style={{ fontSize: cq(closedSize, lineMin(closedShown, 52)) }}>
              {closedLabel(category)}：{closed ?? closedText}
            </p>
          )}
        </div>
        <div className="sign-offer">
          <p className="sign-offer-head">{heading || s.visitors}</p>
          <div className="sign-offer-items">
            {items.map((i, k) => (
              <p key={k} className="sign-benefit">
                {i.cond && (
                  <small className="sign-cond" style={{ fontSize: cq(sizes.cond, sizes.min) }}>
                    {condLines(i.cond).map((t) => (
                      <span key={t}>{t}</span>
                    ))}
                  </small>
                )}
                <b style={{ fontSize: cq(sizes.label, sizes.min) }}>{i.label}</b>
                {i.note && (
                  <small className="sign-note" style={{ fontSize: cq(sizes.note, sizes.min) }}>
                    {i.note}
                  </small>
                )}
              </p>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/** The hours as rows of days and times, sized to fit their area. */
function SignHours({ text, onClick }) {
  const rows = hoursRows(text);
  return (
    <div className={`sign-hours${onClick ? ' sign-hours-edit' : ''}`} style={{ fontSize: cq(hoursSize(rows), hoursMin(rows)) }} onClick={onClick} role={onClick ? 'button' : undefined} tabIndex={onClick ? 0 : undefined} onKeyDown={onClick ? (e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onClick()) : undefined}>
      {rows.map((r, k) =>
        r.wide != null ? (
          <span key={k} className="sign-hours-wide">
            {r.wide}
          </span>
        ) : (
          <span key={k} className="sign-hours-row">
            <span className="sign-hours-day">{r.day}</span>
            <span>{r.time}</span>
          </span>
        ),
      )}
      {onClick && <Pencil className="sign-pen sign-pen-hours" aria-hidden="true" />}
    </div>
  );
}

/** The sheet as the shop left it under its consent, read-only, for the admin partner page (owner, 2026-12-08). */
export function SignCard({ sheet, code, logo = null, website = '', category = '' }) {
  const s = programText('ja').sign;
  const url = websiteUrl(website);
  return (
    <div className="sign-card sign-card-print" lang="ja">
      <CardLayout
        s={s}
        pin={pinNumber(code)}
        name={logo ? <SignLogo src={logo} alt={sheet.name || ''} /> : <span className="sign-text">{sheet.name}</span>}
        qr={url && <WebsiteQr url={url} />}
        line={sheet.line}
        phone={sheet.phone}
        hoursText={sheet.hours}
        closedText={sheet.closed}
        category={category}
        benefit={sheet.benefit}
        heading={sheet.heading}
      />
    </div>
  );
}

/**
 * The sheet the applicant will see on the re-submission form, drawn from Suzue's corrections (owner,
 * 2026-12-24 "+++"): the same text the form proposes (store name, business, phone, hours, closed days,
 * parking benefit) from the entries and the saved simulator, read-only. The form starts without the shop's
 * own edits to the name, phone, hours and closed days, so they are not shown here either; a hotel keeps its
 * guest parking answers. `stored`: the sheet the shop sent.
 */
export function SignPreview({ entries, stored, waiting, base = null }) {
  const s = programText('ja').sign;
  const { saved, dirty, kind, who, words, open, close, schedule, closedNote } = useSim();
  const ready = saved && !dirty;
  const hotel = entries.category === 'hotel';
  const stayHours = hotel ? [stored.check_in && `チェックイン ${stored.check_in}`, stored.check_out && `チェックアウト ${stored.check_out}`].filter(Boolean).join('\n') : '';
  // The shop's own text on its card stays while the correction leaves its entry as sent (owner, 2026-12-25)
  const kept = keptSign(stored, base, { store: entries.store, public_phone: entries.public_phone, category: entries.category, sim: { open, close, periods: schedule, closedNote } }).edits;
  const ownText = Object.fromEntries(['name', 'phone', 'hours', 'closed'].filter((k) => k in kept).map((k) => [k, kept[k]]));
  const text = { ...proposedSign(ready ? saved : null, entries), ...(stayHours ? { hours: stayHours } : {}), ...ownText };
  const line = entries.category === 'other' || kind === OTHER_LINE ? kept.line || '' : kind || '';
  const heading = hotel ? s.guests : entries.category === 'medical' ? clinicWho(who) : s.visitors;
  const benefit = hotel ? (stored.stay === 'free' ? s.free : stored.stay === 'paid' && stored.night ? s.night(Number(stored.night).toLocaleString('ja-JP')) : '') : ready ? benefitText(saved, s, words) : '';
  const url = websiteUrl(entries.website);
  return (
    <>
      <div className="sign-card sign-card-print" lang="ja">
        <CardLayout
          s={s}
          pin={<PinMark />}
          name={<span className="sign-text">{text.name}</span>}
          qr={url && <WebsiteQr url={url} />}
          line={line}
          phone={text.phone}
          hoursText={text.hours}
          closedText={text.closed}
          category={entries.category}
          benefit={benefit}
          heading={heading}
        />
      </div>
      {!ready && <p className="small simx-warn">{waiting}</p>}
    </>
  );
}

/** Number of characters as the ticket counts them (one per character, emoji included). */
const chars = (v) => [...String(v || '')].length;
const firstChars = (v, n) => [...String(v || '')].slice(0, n).join('');

/** Sample of the QR discount ticket the shop's machine prints, laid out like Amano's 設定定義シート example
 * (owner, 2026-12-11: "the store can see how its name is going to be displayed"). ②店舗名 holds 10 characters;
 * it starts from the store name and is changed on the ticket. ⑥ is button 1's value. An image, not the
 * exact print. */
function TicketSample({ s, name, setName, value, cut = false, title }) {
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
      <p className="ticket-title">{title ?? s.ticketTitle}</p>
      <div className="ticket" lang="ja" aria-label={s.ticketTitle}>
        <p className="ticket-park">谷塚駅東口共同駐車場</p>
        <p className="ticket-shop">
          <input className={`sign-in ticket-in${cut ? ' is-cut' : ''}`} maxLength={10} value={name} aria-label={s.ticketName} onChange={(e) => setName(e.target.value)} />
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

/**
 * Parking benefit line from the saved values, several joined with ／ (owner, 2026-12-22): each value in yen,
 * 「400円割引（1時間分）」 or 「1,200円割引」; 「駐車料金無料」 only for a button that pays the whole fee (全額無料, or
 * 営業時間のすべて with a value that covers opening to closing). A button whose patterns all ask for a purchase
 * gets its condition in front (owner, 2026-12-16): 「税込1,000円以上お買い上げで400円割引（1時間分）」, in the words of
 * the 業種 (`words`, owner 2026-12-25: 「税込4,500円以上のご利用で」, a clinic 「3,000円以上のお支払いで」).
 */
export function benefitText(saved, s, words = 'shop') {
  if (!saved) return '';
  const values = [...new Set(saved.machines.flat().filter((v) => v != null))].sort((a, b) => (a === FULL ? 1 : b === FULL ? -1 : a - b));
  const buy = new Map(Array.isArray(saved.buys) ? saved.buys : []);
  const frees = new Set(Array.isArray(saved.frees) ? saved.frees : []);
  return values.map((v) => (buy.get(v) ? conditionText(buy.get(v), words) : '') + (v === FULL || frees.has(v) ? s.free : discountText(v))).join('／');
}

/** Text the form proposes, from the entries: { name, line, phone, hours, closed }. */
export function proposedSign(saved, entries) {
  const ja = programText('ja');
  const periods = saved?.periods;
  return {
    name: entries.store || '',
    line: ja.categories[entries.category] || '',
    phone: entries.public_phone || '',
    hours: saved ? hoursLines(scheduleText('ja', periods)) || `${saved.open}〜${saved.close}` : '',
    closed: saved ? [closedDaysText('ja', periods), saved.closedNote].filter(Boolean).join('、') : '',
  };
}

// `wanted`: the car park sign box of step 6 is ticked; only then are the hotel's guest parking answers required
// (test 2026-12-23: a hotel that did not ask for the sign could not send its application)
export default function SignSheet({ lang, entries, edits, setEdits, logo = null, wanted = false }) {
  const t = programText(lang);
  const s = t.sign;
  const { saved, dirty, kind, who, open, close, cardDraft, guestFee, guestNight } = useSim();
  const ready = saved && !dirty;
  // The card shows the hours and the discounts as soon as the machine is set, before the visitors are typed
  // (owner, 2026-12-25); what is sent is the saved settings, which the form needs complete before it can be sent
  const card = ready ? saved : cardDraft;
  const words = wordsFor(entries.category);
  // A hotel's card (owner, 2026-12-22): 「ご宿泊のお客様」, the price per night and check-in/out; no price is proposed
  const hotel = entries.category === 'hotel';
  // Free or paid parking for the guests, with the price per night: answered in step 2 (owner, 2026-12-25)
  const stay = hotel ? guestFee : '';
  const night = hotel ? guestNight : '';
  // Check-in and checkout are typed once, in step 1 of the simulator (owner, 2026-12-24)
  const checkIn = hotel ? open : '';
  const checkOut = hotel ? close : '';
  const stayHours = [checkIn && `チェックイン ${checkIn}`, checkOut && `チェックアウト ${checkOut}`].filter(Boolean).join('\n');
  const proposal = { ...proposedSign(card, entries), ...(hotel && stayHours ? { hours: stayHours } : {}) };
  const value = (k) => edits[k] ?? proposal[k];
  // Business line (owner, 2026-12-22, option A): the text picked under the 業種; written with the pencil only for
  // 「その他」 (in the list, or as the 業種); the heading: hotels 「ご宿泊のお客様」, clinics their choice
  const freeLine = entries.category === 'other' || kind === OTHER_LINE;
  const lineText = freeLine ? (edits.line ?? '') : kind || '';
  const heading = hotel ? s.guests : entries.category === 'medical' ? clinicWho(who) : s.visitors;
  // One line of the sheet, written over directly; a pencil beside it shows it can be changed (owner, 2026-12-22)
  const line = (k, max, extra = {}) => (
    <span className={`sign-edit sign-edit-${k}`}>
      <input className={`sign-in sign-in-${k}`} name={`sign_${k}`} maxLength={max} value={value(k)} aria-label={s[k]} onChange={(e) => setEdits({ ...edits, [k]: e.target.value })} {...extra} />
      <Pencil className="sign-pen" aria-hidden="true" />
    </span>
  );
  // Business and phone are centred like the card, so their inputs are as wide as their text (owner, 2026-12-22)
  const fitWidth = (v) => ({ width: `${emWidth(v || '') + 0.5}em`, maxWidth: '100%' });
  const benefit = hotel ? (stay === 'free' ? s.free : stay === 'paid' && night ? s.night(Number(night).toLocaleString('ja-JP')) : '') : card ? benefitText(card, s, words) : '';
  // The hours show as on the card; a click opens them for editing (one line per row)
  const [editHours, setEditHours] = useState(false);
  // The closed days are a line of the card only when there are some; it stays while the shop is typing in it
  const [editClosed, setEditClosed] = useState(false);
  const closedOn = !hotel && (Boolean(value('closed')) || editClosed);
  const [mapState, setMapState] = useState('wait');

  // Right under the car park sign tick, the card beside a map of the car park and the shop (owner, 2026-12-16 "+++")
  return (
    <div className="sign-wrap sign-frame">
      <p className="sign-map-line">{s.mapLine}</p>
      <div className="sign-head">
        <p className="sign-title">{s.title}</p>
        <p className="small muted">
          {s.intro}
          {s.jaOnly}
        </p>
      </div>
      <input type="hidden" name="sign_benefit" value={benefit} />
      <input type="hidden" name="sign_heading" value={heading} />
      {hotel && (
        <>
          <input type="hidden" name="sign_stay" value={stay} />
          <input type="hidden" name="sign_night" value={stay === 'paid' ? night : ''} />
          <input type="hidden" name="sign_check_in" value={checkIn} />
          <input type="hidden" name="sign_check_out" value={checkOut} />
        </>
      )}
      {!closedOn && <input type="hidden" name="sign_closed" value="" />}
      <div className="sign-pair sign-map-pair">
      {/* The sheet as posted: number pin, name (logo) box, details box (lang="ja": always Japanese) */}
      <div className="sign-card" lang="ja" aria-label={s.title}>
        <CardLayout
          s={s}
          pin={<PinMark />}
          name={
            /* The logo when the shop chose one in step 6, otherwise the name (owner, 2026-12-07) */
            logo ? (
              <>
                <SignLogo src={logo} alt={value('name')} />
                <input type="hidden" name="sign_name" value={value('name')} />
              </>
            ) : (
              line('name', 100)
            )
          }
          qr={websiteUrl(entries.website) && <WebsiteQr url={websiteUrl(entries.website)} />}
          line={
            freeLine ? (
              line('line', 100, { value: lineText, style: fitWidth(lineText) })
            ) : (
              <>
                {lineText}
                <input type="hidden" name="sign_line" value={lineText} />
              </>
            )
          }
          phone={line('phone', 30, { inputMode: 'tel', style: fitWidth(value('phone')) })}
          hours={
            editHours ? (
              <textarea
                className="sign-in sign-hours sign-hours-input"
                name="sign_hours"
                maxLength={300}
                rows={Math.max(1, value('hours').split('\n').length)}
                value={value('hours')}
                aria-label={s.hours}
                autoFocus
                onBlur={() => setEditHours(false)}
                onChange={(e) => setEdits({ ...edits, hours: e.target.value })}
              />
            ) : (
              <>
                <input type="hidden" name="sign_hours" value={value('hours')} />
                <SignHours text={value('hours')} onClick={() => setEditHours(true)} />
              </>
            )
          }
          closed={closedOn ? line('closed', 100, { onFocus: () => setEditClosed(true), onBlur: () => setEditClosed(false) }) : null}
          closedText={value('closed')}
          category={entries.category}
          benefit={benefit}
          heading={heading}
        />
      </div>
      <SignMap s={s} address={entries.address} name={value('name')} onState={setMapState} />
      </div>
      <SignMapNote s={s} state={mapState} />
      {!card && <p className="small simx-warn">{s.notSaved}</p>}
    </div>
  );
}

/** ②店舗名 on the ticket: the first 10 characters of the store name until the shop changes it. `cut`: the
 * store name is longer and the shop has not changed the ticket name yet. */
export function ticketName(entries, edits) {
  const name = edits.name ?? entries.store ?? '';
  return { name: edits.ticket ?? firstChars(name, 10), cut: edits.ticket == null && chars(name) > 10 };
}

/** The QR ticket sample, in step 2 under the machine and its buttons (owner, 2026-12-16 "+++": the name is a
 * machine setting; it was under the logo field in the optional step 6). A name cut to 10 characters gets an
 * orange frame and a required tick, so a wrong print cannot go unnoticed (owner, 2026-12-16). */
export function SignTicket({ lang, entries, edits, setEdits, confirmed = false, onConfirm }) {
  const s = programText(lang).sign;
  const a = applyValuesText(lang);
  const { ticketButtons } = useSim();
  const { name, cut } = ticketName(entries, edits);
  // One sample per button (owner, 2026-12-17 "+++"): patterns with the same discount share a button and print
  // the same ticket; the name is one setting, so editing it on one sample changes them all
  const many = ticketButtons.length > 2;
  const setName = (v) => setEdits({ ...edits, ticket: v });
  if (!ticketButtons.length) return <input type="hidden" name="ticket_name" value={name} />;
  return (
    <div className={`sign-ticket${cut ? ' is-cut' : ''}`}>
      <input type="hidden" name="ticket_name" value={name} />
      <p className="ticket-title">{s.ticketTitle}</p>
      <div className="ticket-row">
        {ticketButtons.map((b, k) => (
          <TicketSample
            key={b.value}
            s={s}
            name={name}
            setName={setName}
            value={b.value}
            cut={cut}
            title={`${many ? `${a.machine.replace('{n}', Math.floor(k / 2) + 1)} ` : ''}${a.button((k % 2) + 1)}`}
          />
        ))}
      </div>
      {cut && (
        <div className="ticket-confirm">
          <p className="small" style={{ margin: 0 }}>{s.ticketCut}</p>
          <label className="check">
            <input id="ticket_ok" type="checkbox" required checked={confirmed} onChange={(e) => onConfirm?.(e.target.checked)} />
            <span>{s.ticketConfirm(name)}</span>
          </label>
        </div>
      )}
    </div>
  );
}
