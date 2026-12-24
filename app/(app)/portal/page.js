import Link from 'next/link';
import { Ticket, Coins, CircleAlert, Calculator, ClipboardList, ScrollText, MessageCircle, Wrench, ChevronRight } from 'lucide-react';
import { jstDate, jstToday, yen } from '@/lib/dates';
import { getAppLang } from '@/lib/app-lang';
import { appText } from '@/lib/content/app';
import { requirePartner } from '@/lib/portal-guard';
import OnboardingCard from '@/components/OnboardingCard';
import FlatContractView from '@/components/FlatContractView';
import { flatText } from '@/lib/content/flat-fee';
import { flatShop } from '@/lib/flat-fee';
import { portalDash } from '@/lib/content/portal-dash';
import { getContent } from '@/lib/content';
import { SITE } from '@/lib/site';
import { fetchValidations } from '@/lib/portal-data';
import { monthToDate, series, lastDays, byWeekday, byTwoHours, byDuration, peak, byButton, invoiceState, addMonths } from '@/lib/portal-analytics';
import { sortedNews } from '@/lib/news';
import { ratesFor, toMinutes } from '@/lib/fees';
import UsageChart from '@/components/portal/UsageChart';
import { priceLabel, discountText } from '@/lib/price-label';
import { itemLabel } from '@/lib/value-items';
import { applyValuesText } from '@/lib/content/apply-values';
import InvoiceTable from '@/components/portal/InvoiceTable';

export async function generateMetadata() {
  return { title: appText(await getAppLang()).portal.metaTitle, robots: { index: false, follow: false } };
}
export const dynamic = 'force-dynamic';

const pct = (p) => (p > 0 ? `▲ ${p}%` : p < 0 ? `▼ ${-p}%` : '± 0%');

function Bars({ title, values, labels, note, empty }) {
  const max = Math.max(...values);
  const top = peak(values);
  return (
    <div className="pd-card pd-pattern">
      <h3>{title}</h3>
      {top == null ? (
        <p className="pd-empty">{empty}</p>
      ) : (
        <>
          <div className="pd-bars" role="img" aria-label={`${title}: ${note}`}>
            {values.map((v, i) => (
              <div key={i}>
                <i className={i === top ? 'is-top' : undefined} style={{ height: `${max ? (v / max) * 100 : 0}%` }} />
                <small>{labels[i]}</small>
              </div>
            ))}
          </div>
          <p className="pd-insight">{note}</p>
        </>
      )}
    </div>
  );
}

export default async function Portal() {
  const { supabase, partner: me, T, O, lang } = await requirePartner('/portal');
  const t = T.portal;
  if (!me) {
    return <p className="section app-page">{t.noPartner}</p>;
  }
  const L = portalDash(lang);
  const C = getContent(lang);
  const B = O.billing;
  const R = O.requests;
  const today = jstToday();
  const ym = today.slice(0, 7);
  // One year for the 1Y chart, plus last month for the month-to-date comparison.
  const from = `${addMonths(ym, -12)}-01`;
  const tomorrow = new Date(Date.parse(`${today}T00:00:00Z`) + 86400000).toISOString().slice(0, 10);

  const [rows, { data: invoices }, { data: machineReqs }, { data: infoReqs }, { data: openInquiries }, { data: flatContracts }, { data: flatReceipts }, { data: approvedReqs }, { data: openInvoices }] = await Promise.all([
    fetchValidations(supabase, from, tomorrow),
    supabase.from('invoices').select('id, invoice_no, kind, period_month, status, total_yen, due_on, issued_on').order('created_at', { ascending: false }).limit(6),
    supabase.from('machine_requests').select('id, kind, status, created_at').eq('status', 'pending').order('created_at', { ascending: false }),
    supabase.from('change_requests').select('id, status, created_at').eq('status', 'pending').order('created_at', { ascending: false }),
    supabase.from('inquiries').select('id, subject, status, created_at').eq('status', 'open').order('created_at', { ascending: false }),
    supabase.from('flat_fee_contracts').select('*').order('from_month'),
    supabase.from('flat_fee_receipts').select('id, period_month, received_on, amount_yen').order('period_month', { ascending: false }),
    supabase.from('machine_requests').select('kind, items, target, created_at').eq('status', 'approved').order('created_at', { ascending: true }),
    supabase.from('invoices').select('id, kind, period_month, total_yen, due_on, payments(amount_yen)').eq('status', 'published').neq('kind', 'cancellation').order('due_on'),
  ]);

  // The shop's button values as approved (owner, 2026-12-11): shown before the first ticket is used. Application and
  // extra-machine requests add machines; an approved change for all machines replaces them.
  let settings = [];
  for (const r of approvedReqs || []) {
    const items = Array.isArray(r.items) ? r.items : [];
    if (r.kind === 'change') {
      if (!r.target) settings = items;
    } else {
      settings = [...settings, ...items];
    }
  }

  // One rule for the whole page (owner, 2026-12-16): a flat-fee shop while it has a contract in force or to come
  // (after renewals); contract card; usage only when the contract shows it. Otherwise per use.
  const FP = flatText(lang).portal;
  const flat = flatShop(flatContracts, today);
  const showUsage = !flat || flat.show_usage;

  const charts = showUsage && rows.length > 0;

  const month = T.month(ym);
  const mtd = monthToDate(rows, today);
  const money = (n) => T.yen(yen(n));
  const label30 = (d) => `${d.slice(5, 7)}/${d.slice(8, 10)}`;
  const labelM = (m) => (lang === 'en' ? new Date(`${m}-01T00:00:00Z`).toLocaleString('en-GB', { month: 'short', timeZone: 'UTC' }) : `${Number(m.slice(5, 7))}月`);
  const chart = Object.fromEntries(
    ['30d', '6m', '1y'].map((r) => [r, series(rows, today, r).map((p) => ({ ...p, label: r === '30d' ? label30(p.key) : labelM(p.key), costText: money(p.cost) }))]),
  );

  // Patterns over the last 90 days (owner, 2026-12-10: busiest days, entry times, exit times, parking duration).
  const recent = lastDays(rows, today, 90);
  const P = L.patterns;
  const wk = byWeekday(recent);
  const ent = byTwoHours(recent, 'entered_at');
  const ext = byTwoHours(recent, 'paid_at');
  const dur = byDuration(recent);
  const hours = Array.from({ length: 12 }, (_, i) => (i % 4 ? '' : P.hour(i * 2)));
  const durTop = peak(dur);
  const durAll = dur.reduce((a, b) => a + b, 0);

  // Requests in progress: requests and inquiries still waiting for Suzue (owner, 2026-12-10).
  const waiting = [
    ...(machineReqs || []).map((r) => ({ key: `m${r.id}`, text: R.kinds[r.kind] || r.kind, at: r.created_at, href: '/portal/billing' })),
    ...(infoReqs || []).map((r) => ({ key: `c${r.id}`, text: R.kinds.info, at: r.created_at, href: '/portal/company' })),
    ...(openInquiries || []).map((q) => ({ key: `q${q.id}`, text: `${L.kpi.inquiry}「${q.subject}」`, at: q.created_at, href: '/portal/inquiries' })),
  ].sort((a, b) => (a.at < b.at ? 1 : -1));

  const invWhat = (i) => `${B.kinds[i.kind] || i.kind}${i.kind === 'monthly' && i.period_month ? `・${L.invoices.period(i.period_month.slice(0, 7))}` : ''}`;
  // Unpaid invoices at the top of the page, with what is still to pay (audit P8)
  const unpaid = (openInvoices || [])
    .map((i) => ({ ...i, left: i.total_yen - (i.payments || []).reduce((s, x) => s + Number(x.amount_yen || 0), 0) }))
    .filter((i) => i.left > 0);
  const firstDue = unpaid.find((i) => i.due_on)?.due_on;
  const late = firstDue && firstDue < today;
  const invRows = (invoices || []).map((i) => ({
    id: i.id,
    no: i.invoice_no,
    issued: i.issued_on,
    desc: invWhat(i),
    state: invoiceState(i, today),
    amountText: money(i.total_yen),
    due: i.kind !== 'cancellation' && ['unpaid', 'overdue'].includes(invoiceState(i, today)) && i.due_on ? t.due(i.due_on) : null,
  }));

  const buttons = byButton(recent);
  // Price first, discount in brackets (owner, 2026-11-16): 400円（1時間無料）.
  const buttonLabel = (b) => {
    const h = /^(\d+)時間$/.exec(b.label || '');
    const d = h ? T.discount(Number(h[1])) : b.label;
    return b.unitYen != null ? priceLabel(money(b.unitYen), d) : d;
  };
  const rates = ratesFor(toMinutes(today, 12, 0));
  const news = sortedNews(lang).slice(0, 3);
  const newsBase = lang === 'ja' ? '/news' : `/${lang}/news`;
  const K = L.kpi;
  const vsLine = (c) => (c == null ? <span className="muted">{K.noPrev}</span> : <span className="pd-change">{K.vs(pct(c))}</span>);

  return (
    <section className="section app-page pd-page">
      <OnboardingCard status={me.status} O={O} hasLogo={Boolean(me.logo_path || me.logo_pending_path)} />

      {unpaid.length > 0 && (
        <p className={`pd-unpaid${late ? ' is-late' : ''}`}>
          <CircleAlert size={20} aria-hidden="true" />
          <span>
            {unpaid.length === 1 ? L.unpaid.one(invWhat(unpaid[0])) : L.unpaid.many(unpaid.length)}
            <strong className="num nowrap">{money(unpaid.reduce((s, i) => s + i.left, 0))}</strong>
            {firstDue && (
              <span className="pd-unpaid-due">
                {unpaid.length === 1 ? L.unpaid.due : L.unpaid.first} <span className="num nowrap">{firstDue}</span>
                {late && <strong>{L.unpaid.late}</strong>}
              </span>
            )}
          </span>
          <Link href={unpaid.length === 1 ? `/portal/invoices/${unpaid[0].id}` : '/portal/invoices'}>{L.unpaid.view}</Link>
        </p>
      )}

      {flat && <FlatContractView c={flat} F={FP} T={T} billing receipts={(flatReceipts || []).slice(0, 12)} />}

      {/* Only the requests card when usage is hidden: one full-width row (owner, 2026-12-16) */}
      <div className={`pd-kpis${showUsage ? '' : ' is-single'}`}>
        {showUsage && (
          <>
            <div className="pd-card pd-kpi">
              <p className="pd-kpi-label"><Ticket size={17} aria-hidden="true" />{K.tickets(month)}</p>
              <p className="pd-kpi-value num">{mtd.now.tickets.toLocaleString('ja-JP')}</p>
              <p className="pd-kpi-sub">{vsLine(mtd.change.tickets)}</p>
            </div>
            <div className="pd-card pd-kpi">
              <p className="pd-kpi-label"><Calculator size={17} aria-hidden="true" />{K.avg(month)}</p>
              <p className="pd-kpi-value num">{mtd.now.avg == null ? '—' : money(mtd.now.avg)}</p>
              <p className="pd-kpi-sub">{vsLine(mtd.change.avg)}</p>
            </div>
            <div className="pd-card pd-kpi">
              <p className="pd-kpi-label"><Coins size={17} aria-hidden="true" />{flat ? K.costFlat(month) : K.cost(month)}</p>
              <p className="pd-kpi-value num">{money(mtd.now.cost)}</p>
              <p className="pd-kpi-sub">{vsLine(mtd.change.cost)}</p>
            </div>
          </>
        )}
        <div className="pd-card pd-kpi">
          <p className="pd-kpi-label"><ClipboardList size={17} aria-hidden="true" />{K.requests}</p>
          <p className="pd-kpi-value num">{waiting.length}</p>
          {waiting.length === 0 ? (
            <p className="pd-kpi-sub muted">{K.none}</p>
          ) : (
            <ul className="pd-kpi-list">
              {waiting.slice(0, 2).map((w) => (
                <li key={w.key}>
                  <Link href={w.href}>{w.text}</Link> <span className="num muted nowrap">{jstDate(w.at)}</span>
                </li>
              ))}
              {waiting.length > 2 && <li className="muted">{K.more(waiting.length - 2)}</li>}
            </ul>
          )}
        </div>
      </div>
      {showUsage && <p className="small muted pd-note">{flat ? L.usage.provisional : t.provisional}</p>}

      {/* Without charts the two side cards share the row instead of leaving the wide column empty (audit P16) */}
        {/* Before the first QR ticket: one line instead of six empty boxes (owner, 2026-12-11) */}
        {showUsage && rows.length === 0 && (
          <div className="pd-card pd-full">
            <p className="pd-empty" style={{ margin: 0 }}>{L.firstTicket}</p>
          </div>
        )}
      <div className={`pd-row${charts ? '' : ' is-even'}`}>
        {charts && (
        <div className="pd-stack">
            <UsageChart series={chart} lang={lang} />
            <div className="pd-section-head">
              <h2>{P.title}</h2>
              <span className="small muted">{P.side}</span>
            </div>
            <div className="pd-patterns">
              <Bars title={P.weekday} values={wk} labels={P.days} empty={P.empty} note={peak(wk) == null ? '' : P.peakDay((P.dayNames || P.days)[peak(wk)])} />
              <Bars title={P.entry} values={ent} labels={hours} empty={P.empty} note={peak(ent) == null ? '' : P.peakEntry(peak(ent) * 2, peak(ent) * 2 + 2)} />
              <Bars title={P.exit} values={ext} labels={hours} empty={P.empty} note={peak(ext) == null ? '' : P.peakExit(peak(ext) * 2, peak(ext) * 2 + 2)} />
              <Bars title={P.duration} values={dur} labels={P.durations} empty={P.empty} note={durTop == null ? '' : P.peakDuration(Math.round((dur[durTop] / durAll) * 100), P.durations[durTop])} />
            </div>
        </div>
        )}
        <div className={charts ? 'pd-stack' : 'pd-split-cards'}>
        {/* Quick actions, the paper roll card right under them (owner, 2026-12-13), then news (owner, 2026-12-14) */}
        <div className="pd-stack">
        <div className="pd-card pd-quick">
          <h2>{L.quick.title}</h2>
          <div className="pd-actions">
            <Link className="pd-action" href="/portal/guide">
              <ScrollText size={18} aria-hidden="true" />
              <span>{L.quick.guide}</span>
              <ChevronRight size={16} aria-hidden="true" />
            </Link>
            <Link className="pd-action" href="/portal/inquiries">
              <MessageCircle size={18} aria-hidden="true" />
              <span>{L.quick.contact}</span>
              <ChevronRight size={16} aria-hidden="true" />
            </Link>
          </div>
          {/* Machine faults go to the AMS centre first (portal guide 「3. 故障・修理」); public number with the site number (owner, 2026-12-04). */}
          <p className="pd-fault">
            <Wrench size={16} aria-hidden="true" />
            <span>
              {L.quick.fault}
              {L.quick.ams} <a className="num nowrap" href="tel:0120951365">{L.quick.tel}</a>
              <span className="nowrap">{L.quick.site}</span>
            </span>
          </p>
        </div>
        <div className="pd-card pd-rolls">
          <h2>{L.rolls.title}</h2>
          <ul className="cart-rows shop-rows">
            {C.validator.paper.items.map((x, k) => (
              <li key={x.name} className="cart-row">
                <img className="cart-photo" src={`/images/sp7-${k ? 60 : 10}.jpg`} alt="" width={192} height={192} />
                <div className="supply-info">
                  <span className="supply-name">SP-7 {x.name}</span>
                  <span className="supply-price nowrap">
                    <strong className="num">{x.price}</strong> <span className="small">{C.validator.priceNote}</span>
                  </span>
                </div>
                <a className="btn btn-primary shop-btn" href={SITE.paperRollUrls[k]} target="_blank" rel="noopener noreferrer" aria-label={`SP-7 ${x.name} ${L.rolls.shop}`}>
                  {L.rolls.shop}
                </a>
              </li>
            ))}
          </ul>
        </div>
        {/* お知らせ in its own card under the roll card (owner, 2026-12-14) */}
        <div className="pd-card pd-news">
          <h2>{L.quick.news}</h2>
          <ul>
            {news.map((n) => (
              <li key={n.slug}>
                {/* Same date style as the rest of the portal: 2026-12-02 (dashboard audit 7) */}
                <time className="num" dateTime={n.date}>{n.date}</time>
                <Link href={`${newsBase}/${n.slug}`}>{n.title}</Link>
              </li>
            ))}
          </ul>
        </div>
        </div>
        <div className="pd-card pd-rates">
          <h2>{showUsage ? L.buttons.title : settings.length > 0 ? L.buttons.settings : L.buttons.rates}</h2>
          {/* The shop's button values: before the first ticket, and always for a flat-fee shop whose usage is hidden
              (owner, 2026-12-16) */}
          {showUsage && buttons.length > 0 ? (
            <>
              <div className="pd-split" aria-hidden="true">
                {buttons.map((b, i) => (
                  <i key={i} className={`c${i % 4}`} style={{ width: `${b.share}%` }} />
                ))}
              </div>
              <ul className="pd-kv">
                {buttons.map((b, i) => (
                  <li key={i}>
                    <span><b className={`pd-sw c${i % 4}`} aria-hidden="true" />{buttonLabel(b)}</span>
                    <span className="num">{L.buttons.share(b.share)}</span>
                  </li>
                ))}
              </ul>
            </>
          ) : settings.length > 0 ? (
            <ul className="pd-kv">
              {settings.map((m, i) => (
                <li key={i}>
                  <span>{B.orderForm.machine.replace('{n}', i + 1)}</span>
                  <span className="num">{itemLabel(m, (v) => T.yen(yen(v)), (c) => discountText(T, c), applyValuesText(lang).full, applyValuesText(lang).timeTicket)}</span>
                </li>
              ))}
            </ul>
          ) : (
            showUsage && <p className="pd-empty">{L.buttons.none}</p>
          )}
          {(showUsage || settings.length > 0) && <p className="pd-rates-title">{L.buttons.rates}</p>}
          <ul className="pd-kv pd-rate-list">
            <li>
              <span>{L.buttons.day}<br /><b className="num nowrap">{L.buttons.per(rates.day.price, rates.day.unit)}</b></span>
              <span className="num nowrap muted">{L.buttons.max(rates.day.cap.toLocaleString('ja-JP'))}</span>
            </li>
            <li>
              <span>{L.buttons.night}<br /><b className="num nowrap">{L.buttons.per(rates.night.price, rates.night.unit)}</b></span>
              <span className="num nowrap muted">{L.buttons.max(rates.night.cap.toLocaleString('ja-JP'))}</span>
            </li>
          </ul>
        </div>
        </div>
      </div>

      {/* A flat-fee shop gets no invoices, so an empty list is left out (audit P12) */}
      {(invRows.length > 0 || !flat) && (
        <div className="pd-full">
          <InvoiceTable rows={invRows} lang={lang} title={L.invoices.recent} more={{ href: '/portal/invoices', label: L.invoices.all }} />
        </div>
      )}
    </section>
  );
}
