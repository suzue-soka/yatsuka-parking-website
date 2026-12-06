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
  const totals = [
    { label: t.hourlyLeft, value: o2.hourlyLeft == null ? '—' : o2.full ? `${o2.hourlyLeft}（${t.hourlyFull}）` : o2.hourlyLeft, href: '/admin/hourly', warn: !!o2.full },
    { label: t.monthlyActive(monthly), value: monthly.active, href: '/admin/monthly' },
    { label: t.partnersActive, value: usage.partners.length, href: '/admin/partners' },
    { label: t.monthCount(month), value: usage.totalCount, href: '/admin/partners/usage' },
    { label: t.monthYen(month), value: T.yen(yen(usage.totalYen)), href: '/admin/partners/usage' },
  ];

  const card = (x, attention) => (
    <Link key={x.label} href={x.href} className={`card stat${attention ? ' attention' : ''}`} style={{ textDecoration: 'none' }}>
      <span className="small muted">{x.label}</span>
      <span className="value" style={nowrap}>{x.value ?? x.n}</span>
    </Link>
  );

  return (
    <section className="wrap section">
      <PortalHeader title={t.title} email={claims.email} links={adminLinks(lang)} />
      <Notice sp={sp} o={onbText(lang)} />

      <h2 style={{ fontSize: 20 }}>{t.totalsTitle}</h2>
      <div className="grid compact" style={{ marginBottom: 24 }}>{totals.map((x) => card(x, x.warn))}</div>

      <h2 style={{ fontSize: 20 }}>{t.noticesTitle}</h2>
      <h3 style={{ fontSize: 16, margin: '8px 0' }}>{A.group}</h3>
      <div className="grid compact" style={{ marginBottom: toCall.length ? 8 : 16 }}>{hourlyTodo.map((x) => card(x, x.n > 0))}</div>
      {toCall.length > 0 && (
        <div className="card" style={{ marginBottom: 16 }}>
          <h4 style={{ marginTop: 0, fontSize: 15 }}>{A.needCall}</h4>
          <ul style={{ margin: 0, paddingLeft: 18 }}>
            {toCall.map((c) => (
              <li key={c.id}>
                <Link href={`/admin/hourly/cases/${c.id}`} style={nowrap}>{A.caseTitle(c.reception_no)}</Link>　{A.kind[c.kind]}　
                {c.phone ? <a href={`tel:${c.phone}`} style={nowrap}>{c.phone}</a> : <span className="muted">{A.noContact}</span>}
              </li>
            ))}
          </ul>
        </div>
      )}

      <h3 style={{ fontSize: 16, margin: '8px 0' }}>{t.groupPartners}</h3>
      <div className="grid compact" style={{ marginBottom: 16 }}>{partnerTodo.map((x) => card(x, x.n > 0))}</div>

      <div className="card" style={{ marginBottom: 16 }}>
        <h3 style={{ marginTop: 0, fontSize: 16 }}>
          <Link href="/admin/import">{t.lastImport}</Link>
        </h3>
        {lastRun ? (
          <p className="small" style={{ margin: 0 }}>
            <span className="num">{jstDateTime(lastRun.started_at)}</span>　
            <span className={lastRun.status === 'ok' ? 'ok' : 'warn'}>{t.run[lastRun.status] || lastRun.status}</span>
            {lastRun.message ? `　${lastRun.message}` : ''}
          </p>
        ) : (
          <p className="small muted" style={{ margin: 0 }}>{t.noRuns}</p>
        )}
      </div>

      <p className="small" style={{ marginTop: 16 }}>{guideText(lang).admin.amsLine}</p>
    </section>
  );
}
