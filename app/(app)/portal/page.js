import Link from 'next/link';
import SortableTable from '@/components/SortableTable';
import PortalHeader from '@/components/PortalHeader';
import { monthParam, monthRange, shiftMonth, jstDate, jstToday, yen } from '@/lib/dates';
import { getAppLang } from '@/lib/app-lang';
import { appText } from '@/lib/content/app';
import { requirePartner, portalLinks } from '@/lib/portal-guard';
import OnboardingCard from '@/components/OnboardingCard';
import FlatContractView from '@/components/FlatContractView';
import { flatText } from '@/lib/content/flat-fee';
import { contractFor, currentOrNext } from '@/lib/flat-fee';
import DailyUsage from '@/components/dash/DailyUsage';
import { dashText } from '@/lib/content/dashboard';

export async function generateMetadata() {
  return { title: appText(await getAppLang()).portal.metaTitle, robots: { index: false, follow: false } };
}
export const dynamic = 'force-dynamic';

import RequestList from '@/components/RequestList';

export default async function Portal({ searchParams }) {
  const { supabase, claims, partner: me, T, O, lang } = await requirePartner('/portal');
  const t = T.portal;
  if (!me) {
    return <p className="wrap section app-page">{t.noPartner}</p>;
  }
  const profile = { partner_id: me.id };

  const sp = await searchParams;
  const ym = monthParam(sp?.m);
  const { from, to } = monthRange(ym);

  const [{ data: partner }, { data: chargeRows }, { data: rows }, { data: invoices }, { data: payments }] = await Promise.all([
    supabase.from('partners').select('partner_code, name').eq('id', profile.partner_id).single(),
    supabase.rpc('monthly_charge', { p_partner: profile.partner_id, p_month: from }),
    supabase.rpc('my_validations', { p_from: from, p_to: to }),
    supabase.from('invoices').select('id, invoice_no, kind, period_month, status, total_yen, due_on, issued_on').order('created_at', { ascending: false }),
    supabase.from('payments').select('id, paid_on, method, amount_yen, invoices(invoice_no)').order('paid_on', { ascending: false }),
  ]);
  const B = O.billing;
  // The shop's own applications and requests with their state (owner, 2026-12-07)
  const [{ data: machineReqs }, { data: infoReqs }] = await Promise.all([
    supabase.from('machine_requests').select('id, kind, status, created_at').order('created_at', { ascending: false }),
    supabase.from('change_requests').select('id, status, created_at').order('created_at', { ascending: false }),
  ]);
  const R = O.requests;
  const requestRows = [
    ...(machineReqs || []).map((r) => ({ key: `m${r.id}`, name: R.kinds[r.kind] || r.kind, at: r.created_at, status: r.status })),
    ...(infoReqs || []).map((r) => ({ key: `c${r.id}`, name: R.kinds.info, at: r.created_at, status: r.status })),
  ]
    .sort((a, b) => (a.at < b.at ? 1 : -1))
    .map((r) => ({ ...r, date: jstDate(r.at), statusLabel: R.status[r.status] || r.status }));
  // Flat-fee partners (owner, 2026-12-02): contract card; usage only when the contract shows it.
  const { data: flatContracts } = await supabase.from('flat_fee_contracts').select('*').order('from_month');
  const { data: flatReceipts } = await supabase.from('flat_fee_receipts').select('id, period_month, received_on, amount_yen').order('period_month', { ascending: false });
  const FP = flatText(lang).portal;
  const shownContract = currentOrNext(flatContracts, jstToday());
  const monthContract = contractFor(flatContracts, from);
  const showUsage = !monthContract || monthContract.show_usage;

  const charge = chargeRows?.[0] || { validation_count: 0, gross_yen: 0, volume_rate: 0, total_yen: 0 };
  const today = jstToday();
  const byDay = new Map();
  for (const r of rows || []) {
    const d = jstDate(r.paid_at);
    const cur = byDay.get(d) || { count: 0, amount: 0, items: [] };
    cur.count += r.quantity;
    // Each ticket of the day, for the row that opens (owner, 2026-12-06)
    cur.items.push({ time: new Date(r.paid_at).toLocaleTimeString('ja-JP', { timeZone: 'Asia/Tokyo', hour: '2-digit', minute: '2-digit' }), label: r.discount_label, yenText: T.yen(yen(r.discount_yen)) });
    cur.amount += r.discount_yen; // rule B: what the QR tickets actually took off (owner, 2026-11-30)
    byDay.set(d, cur);
  }
  const days = [...byDay.entries()].map(([date, v]) => ({ date, count: v.count, amount: v.amount, countText: T.count(v.count), amountText: T.yen(yen(v.amount)), items: v.items }));
  const monthDays = new Date(Date.UTC(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)), 0)).getUTCDate();
  const todayCount = byDay.get(today)?.count || 0;

  return (
    <section className="wrap section app-page">
      <PortalHeader title={`${partner?.name ?? ''}（${partner?.partner_code ?? ''}）`} email={claims.email} links={portalLinks(O)} />
      <OnboardingCard status={me.status} O={O} />

      {shownContract && <FlatContractView c={shownContract} F={FP} T={T} billing receipts={(flatReceipts || []).slice(0, 12)} />}

      {showUsage && (
      <>
      <div className="panel">
        <div className="panel-bar">
          <h2>{t.daily}</h2>
          <span className="panel-bar-side num">{T.month(ym)}</span>
        </div>
        <div className="panel-body">
          <div className="tiles">
            <div className="tile">
              <span className="tile-label">{t.today}</span>
              <span className="tile-value">{T.count(todayCount)}</span>
            </div>
            <div className="tile">
              <span className="tile-label">{t.monthCount(T.month(ym))}</span>
              <span className="tile-value">{T.count(charge.validation_count)}</span>
            </div>
            <div className="tile">
              <span className="tile-label">{t.estimate}</span>
              <span className="tile-value">{T.yen(yen(charge.total_yen))}</span>
            </div>
          </div>
          <p className="small muted" style={{ margin: '8px 0 12px' }}>{t.provisional}</p>
          <DailyUsage
            days={days}
            monthDays={monthDays}
            ym={ym}
            th={t.th}
            none={t.none}
            openLabel={dashText(lang).dayOpen}
            zero={[T.count(0), T.yen(0)]}
            nav={[{ href: `/portal?m=${shiftMonth(ym, -1)}`, label: T.prev }, { href: `/portal?m=${shiftMonth(ym, 1)}`, label: T.next }]}
          />
        </div>
      </div>
      </>
      )}

      <div className="panel" style={{ marginTop: 16 }}>
        <h2 className="panel-bar">{B.invoicesTitle}</h2>
        <div className="panel-body table-wrap">
        <SortableTable initial={0}>
          <table>
            <thead>
              <tr>
                {B.th.map((h) => (
                  <th key={h} scope="col">
                    {h}
                  </th>
                ))}
                <th scope="col" />
              </tr>
            </thead>
            <tbody>
              {(invoices || []).length === 0 && (
                <tr>
                  <td colSpan={7} className="muted">
                    {B.noInvoices}
                  </td>
                </tr>
              )}
              {(invoices || []).map((i) => (
                <tr key={i.id}>
                  <td className="num">{i.invoice_no}</td>
                  <td>{B.kinds[i.kind]}</td>
                  <td className="right num">{T.yen(yen(i.total_yen))}</td>
                  <td className="num">{i.issued_on || '—'}</td>
                  <td className="num">{i.due_on || '—'}</td>
                  <td><span className={`status-pill${i.status === 'paid' ? ' is-ok' : i.status === 'published' ? ' is-due' : ''}`}>{B.invStatus[i.status]}</span></td>
                  <td>
                    <Link href={`/portal/invoices/${i.id}`}>{B.view}</Link>
                    {' ・ '}
                    <a href={`/portal/invoices/${i.id}/pdf`} download>
                      PDF
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </SortableTable>
        </div>
      </div>

      <div className="panel" style={{ marginTop: 16 }}>
        <h2 className="panel-bar">{B.paymentsTitle}</h2>
        <div className="panel-body table-wrap">
        <SortableTable>
          <table>
            <thead>
              <tr>
                {B.pth.map((h) => (
                  <th key={h} scope="col">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {(payments || []).length === 0 && (
                <tr>
                  <td colSpan={4} className="muted">
                    {B.noPayments}
                  </td>
                </tr>
              )}
              {(payments || []).map((x) => (
                <tr key={x.id}>
                  <td className="num">{x.paid_on}</td>
                  <td className="num">{x.invoices?.invoice_no}</td>
                  <td>{B.methods[x.method]}</td>
                  <td className="right num">{T.yen(yen(x.amount_yen))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </SortableTable>
        </div>
      </div>
      <RequestList title={R.title} head={R.head} rows={requestRows} none={R.none} />
    </section>
  );
}
