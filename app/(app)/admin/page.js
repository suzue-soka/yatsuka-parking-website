import { guideText } from '@/lib/content/guide';
import Link from 'next/link';
import { requireAdmin } from '@/lib/admin-guard';
import PortalHeader from '@/components/PortalHeader';
import { monthParam, jstDateTime, yen } from '@/lib/dates';
import { getAppLang } from '@/lib/app-lang';
import { appText } from '@/lib/content/app';
import { onbText } from '@/lib/content/onboarding';
import { adminLinks } from '@/lib/admin-links';
import { billingText } from '@/lib/content/billing';
import { loadOccupancy, occupancy } from '@/lib/occupancy';
import { summarize } from '@/lib/monthly-cars';
import { loadPartnerUsage } from '@/lib/partner-usage';
import Notice from '@/components/Notice';
import { amsText } from '@/lib/content/ams';
import { canInvoice } from '@/lib/ams-report';
import StackBar from '@/components/dash/StackBar';
import { dashText } from '@/lib/content/dashboard';
import { occupancyText } from '@/lib/content/occupancy';
import { TOTAL_SPACES, MONTHLY_CAP } from '@/lib/occupancy';

export async function generateMetadata() {
  return { title: appText(await getAppLang()).admin.metaTitle, robots: { index: false, follow: false } };
}
export const dynamic = 'force-dynamic';

const nowrap = { whiteSpace: 'nowrap' };

// Admin home: totals per service and the notices that need action. The detail of each service is
// behind its button in the header (owner, 2026-12-02).
export default async function AdminHome({ searchParams }) {
  const { supabase, claims } = await requireAdmin();
  const lang = await getAppLang();
  const T = appText(lang);
  const t = T.admin;
  const o = onbText(lang).admin;
  const sp = await searchParams;
  const ym = monthParam(null);

  const [usage, occ, { data: cars }, { data: lastRun }, { count: openInquiries }, { count: pendingChanges }, { data: amanoWaiting }, { data: unpaidMachineInvoices }, { data: unshipped }, { data: pendingRequests }, { count: draftCount }, { count: openReports }, { data: amsOpen }, { count: logosWaiting }] = await Promise.all([
    loadPartnerUsage(supabase, ym),
    loadOccupancy(supabase),
    supabase.from('monthly_cars').select('id, source, status, plate_office, plate_class, plate_kana, plate_number'),
    supabase.from('import_runs').select('started_at, status, message').order('id', { ascending: false }).limit(1).maybeSingle(),
    supabase.from('inquiries').select('id', { count: 'exact', head: true }).eq('status', 'open'),
    supabase.from('change_requests').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
    supabase.from('machines').select('id').not('machine_code', 'is', null).is('shipped_on', null).is('cancelled_at', null).is('amano_ordered_on', null),
    supabase.from('invoices').select('partner_id').eq('kind', 'equipment').eq('status', 'published'),
    // Paid machines not shipped yet — also additional machines of partners already 利用中.
    supabase.from('machines').select('partner_id').not('machine_code', 'is', null).is('shipped_on', null).is('cancelled_at', null),
    supabase.from('machine_requests').select('partner_id').eq('kind', 'additional').eq('status', 'pending'),
    supabase.from('invoices').select('id', { count: 'exact', head: true }).eq('kind', 'monthly').eq('status', 'draft'),
    supabase.from('machine_reports').select('id', { count: 'exact', head: true }).eq('status', 'open'),
    // AMS reports still to handle (unpaid exits, accidents) — owner, 2026-12-02.
    supabase.from('ams_cases').select('id, reception_no, kind, status, user_name, address, phone').eq('status', 'new').order('occurred_at', { ascending: false }),
    // Logos sent by stores and not checked yet (owner, 2026-12-06)
    supabase.from('partners').select('id', { count: 'exact', head: true }).not('logo_pending_path', 'is', null),
  ]);
  const toShip = new Set((unshipped || []).map((m) => m.partner_id)).size;
  const awaitingPayment = new Set((unpaidMachineInvoices || []).map((i) => i.partner_id)).size;
  const byStatus = (st) => usage.all.filter((p) => p.status === st).length;
  const partnerTodo = [
    { label: o.counts.applied, n: byStatus('applied'), href: '/admin/partners?status=applied' },
    { label: billingText(lang).todoDrafts, n: draftCount ?? 0, href: '/admin/billing' },
    { label: onbText(lang).status.logo_check, n: logosWaiting ?? 0, href: '/admin/partners?status=logo_check' },
    { label: o.counts.machineRequests, n: new Set((pendingRequests || []).map((r) => r.partner_id)).size, href: '/admin/partners?status=machine_request' },
    { label: o.counts.awaiting_payment, n: awaitingPayment, href: '/admin/partners?status=awaiting_payment' },
    { label: o.counts.preparing, n: toShip, href: '/admin/partners?status=preparing' },
    { label: o.counts.inquiries, n: openInquiries ?? 0, href: '/admin/requests' },
    { label: o.counts.changes, n: pendingChanges ?? 0, href: '/admin/requests' },
    { label: guideText(lang).admin.count, n: openReports ?? 0, href: '/admin/requests' },
  ];
  // Shown only while there is one (older machine flow).
  if ((amanoWaiting || []).length) partnerTodo.push({ label: t.amanoWaiting, n: amanoWaiting.length, href: '/admin/partners' });

  const A = amsText(lang);
  const ams = amsOpen || [];
  const hourlyTodo = [
    { label: A.newUnpaid, n: ams.filter((c) => c.kind === 'unpaid' && c.status === 'new').length, href: '/admin/hourly' },
    { label: A.newAccident, n: ams.filter((c) => c.kind === 'accident' && c.status === 'new').length, href: '/admin/hourly' },
  ];
  // Not enough to address an invoice: show the phone number to call, when AMS gave one.
  const toCall = ams.filter((c) => c.status === 'new' && !canInvoice(c));

  const o2 = occupancy(occ);
  const monthly = summarize(cars);
  const month = T.month(ym);
  const D = dashText(lang);
  const ot = occupancyText(lang);
  const timesOwn = occ.timesCars == null || occ.ownCars == null ? null : occ.timesCars + occ.ownCars;
  // All 300 spaces: kept for monthly contracts, kept for the car share and 鈴江 cars, hourly cars inside. What is left of the bar is the hourly spaces left (the big number).
  const spaces = [
    { key: 'm', label: ot.contracts, value: occ.contracts, tone: 'navy' },
    { key: 't', label: D.timesOwn, value: timesOwn, tone: 'sky' },
    { key: 'h', label: ot.hourlyInside, value: o2.hourlyInside, tone: 'orange' },
  ];
  const maxYen = Math.max(1, ...usage.charges.map((c) => c.total_yen));
  const byYen = usage.partners.map((p, i) => ({ p, c: usage.charges[i] })).sort((a, b) => b.c.total_yen - a.c.total_yen);

  // A to-do tile: all of them stay, also at 0 (owner, 2026-12-06); those above 0 are marked.
  const todo = (x) => (
    <Link key={x.label} href={x.href} className={`todo${x.n > 0 ? ' is-on' : ''}`}>
      <span className="todo-label">{x.label}</span>
      <span className="todo-n num">{x.n}</span>
    </Link>
  );
  const bar = (href, title, side) => (
    <div className="panel-bar">
      <h2>{title}</h2>
      <Link className="panel-bar-side" href={href}>{side} →</Link>
    </div>
  );

  return (
    <section className="wrap section app-page">
      <PortalHeader title={t.title} email={claims.email} links={adminLinks(lang)} />
      <Notice sp={sp} o={onbText(lang)} />

      {/* One frame per service, each with its own colour (owner, 2026-12-06) */}
      <div className="svc-pair">
      <div className="panel svc-hourly">
        {bar('/admin/hourly', A.group, t.open)}
        <div className="panel-body">
          <div className="dz-headline">
            <span className="small muted"><span className="dz-key dz-rest dz-key-inline" aria-hidden="true" />{t.hourlyLeft}</span>
            <span className={`dz-big num${o2.full ? ' warn' : ''}`}>
              {o2.hourlyLeft == null ? '—' : Math.max(o2.hourlyLeft, 0)}
              {o2.full && <span className="dz-big-note">{t.hourlyFull}</span>}
            </span>
          </div>
          <StackBar total={TOTAL_SPACES} parts={spaces} label={D.spaces(TOTAL_SPACES)} />
          <h3 className="panel-sub">{t.noticesTitle}</h3>
          <div className="todos">{hourlyTodo.map(todo)}</div>
          {toCall.length > 0 && (
            <div className="dz-call">
              <h4>{A.needCall}</h4>
              <ul>
                {toCall.map((c) => (
                  <li key={c.id}>
                    <Link href={`/admin/hourly/cases/${c.id}`} style={nowrap}>{A.caseTitle(c.reception_no)}</Link>　{A.kind[c.kind]}　
                    {c.phone ? <a href={`tel:${c.phone}`} style={nowrap}>{c.phone}</a> : <span className="muted">{A.noContact}</span>}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>

      <div className="panel svc-monthly">
        {bar('/admin/monthly', T.admin.nav.monthly, t.open)}
        <div className="panel-body">
          <div className="dz-headline">
            <span className="small muted">{D.monthlyActive}</span>
            <span className="dz-big num">
              {monthly.active}
              <span className="dz-big-note">/ {D.cap(MONTHLY_CAP)}</span>
            </span>
          </div>
          <StackBar
            total={Math.max(MONTHLY_CAP, monthly.active)}
            label={D.cap(MONTHLY_CAP)}
            parts={[
              { key: 'pd', label: 'Park Direct', value: monthly.activeParkDirect, tone: 'navy' },
              { key: 'sz', label: lang === 'ja' ? '鈴江' : lang === 'zh' ? '铃江' : 'Suzue', value: monthly.activeSuzue, tone: 'sky' },
            ]}
          />
        </div>
      </div>

      </div>

      <div className="panel svc-partners">
        {bar('/admin/partners', t.groupPartners, t.open)}
        <div className="panel-body">
          <div className="tiles">
            <Link className="tile" href="/admin/partners">
              <span className="tile-label">{t.partnersActive}</span>
              <span className="tile-value">{usage.partners.length}</span>
            </Link>
            <Link className="tile" href="/admin/partners/usage">
              <span className="tile-label">{t.monthCount(month)}</span>
              <span className="tile-value">{usage.totalCount}</span>
            </Link>
            <Link className="tile" href="/admin/partners/usage">
              <span className="tile-label">{t.monthYen(month)}</span>
              <span className="tile-value" style={nowrap}>{T.yen(yen(usage.totalYen))}</span>
            </Link>
          </div>
          {byYen.length > 0 && (
            <ul className="dz-hbars" aria-label={t.byPartner(month)}>
              {byYen.map(({ p, c }, i) => (
                <li key={p.id}>
                  <span className="dz-hbar-name">{p.name}</span>
                  <span className="dz-hbar-track">
                    <span className="dz-hbar-fill" style={{ width: `${(c.total_yen / maxYen) * 100}%`, animationDelay: `${i * 60}ms` }} />
                  </span>
                  <span className="dz-hbar-val num">
                    <strong>{T.yen(yen(c.total_yen))}</strong>
                    <span className="muted">{T.count(c.validation_count)}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
          <h3 className="panel-sub">{t.noticesTitle}</h3>
          <div className="todos">{partnerTodo.map(todo)}</div>
          <p className="small dz-import">
            <Link href="/admin/import">{t.lastImport}</Link>　
            {lastRun ? (
              <>
                <span className="num">{jstDateTime(lastRun.started_at)}</span>　
                <span className={lastRun.status === 'ok' ? 'ok' : 'warn'}>{t.run[lastRun.status] || lastRun.status}</span>
                {lastRun.message ? `　${lastRun.message}` : ''}
              </>
            ) : (
              <span className="muted">{t.noRuns}</span>
            )}
          </p>
        </div>
      </div>

      <p className="small" style={{ marginTop: 16 }}>{guideText(lang).admin.amsLine}</p>
    </section>
  );
}
