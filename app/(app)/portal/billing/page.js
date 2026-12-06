import Link from 'next/link';
import { itemLabel } from '@/lib/value-items';
import { applyValuesText } from '@/lib/content/apply-values';
import SortableTable from '@/components/SortableTable';
import PortalHeader from '@/components/PortalHeader';
import Notice from '@/components/Notice';
import MachineOrderForm from '@/components/MachineOrderForm';
import ExtraMachinesForm from '@/components/ExtraMachinesForm';
import { valueSteps } from '@/lib/value-items';
import { getAppLang } from '@/lib/app-lang';
import { onbText } from '@/lib/content/onboarding';
import { requirePartner, portalLinks } from '@/lib/portal-guard';
import { yen } from '@/lib/dates';
import ShipmentTable from '@/components/ShipmentTable';
import { requestMachines, withdrawRequest, cancelMyOrder } from '../actions';
import { discountText } from '@/lib/price-label';
import ConfirmButton from '@/components/ConfirmButton';

export const dynamic = 'force-dynamic';
export async function generateMetadata() {
  return { title: onbText(await getAppLang()).billing.title, robots: { index: false, follow: false } };
}

export default async function Billing({ searchParams }) {
  const { supabase, claims, partner: p, T, O, lang } = await requirePartner('/portal/billing');
  if (!p) return <p className="wrap section app-page">{T.portal.noPartner}</p>;
  const B = O.billing;
  const sp = await searchParams;
  const [{ data: invoices }, { data: machines }] = await Promise.all([
    supabase.from('invoices').select('id, invoice_no, kind, status, total_yen, issued_on, due_on').order('created_at', { ascending: false }),
    supabase.from('machines').select('*').order('id'),
  ]);
  const [{ data: requests }, { data: firstUse }, { data: storeRows }] = await Promise.all([
    supabase.from('machine_requests').select('*').order('id', { ascending: false }),
    supabase.rpc('first_use_date', { p_partner: p.id }),
    supabase.from('store_numbers').select('store_no, note'),
  ]);
  // Notes registered for a 店No. (e.g. 透析用), shown next to the discount.
  const storeNotes = Object.fromEntries((storeRows || []).filter((r) => r.note).map((r) => [r.store_no, r.note]));
  // Paid machines (numbered), shipped or not yet, in machine-number order.
  const shippedList = (machines || []).filter((m) => m.machine_code && !m.cancelled_at).sort((a, b) => (a.machine_no ?? 0) - (b.machine_no ?? 0));
  // Only a request still under review blocks a new one; approved requests are listed and the shop can ask again
  // (owner, 2026-11-30).
  const pending = (requests || []).find((r) => r.status === 'pending');
  const approved = (requests || []).filter((r) => r.status === 'approved');
  const openList = [...(pending ? [pending] : []), ...approved];
  const lastRejected = !pending && requests?.[0]?.status === 'rejected' && ['additional', 'change'].includes(requests[0].kind) ? requests[0] : null;
  const unpaidEquipment = (invoices || []).some((i) => i.kind === 'equipment' && i.status === 'published');
  // Machine orders not completely shipped yet (unpaid ones can be cancelled; paid ones are final).
  const openOrders = (invoices || []).filter(
    (i) =>
      i.kind === 'equipment' &&
      ['published', 'paid'].includes(i.status) &&
      (machines || []).some((m) => m.equipment_invoice_id === i.id && !m.shipped_on && !m.cancelled_at),
  );

  return (
    <section className="wrap section app-page">
      <PortalHeader title={B.title} email={claims.email} links={portalLinks(O)} />
      <Notice sp={sp} o={O} extra={{ orderCancelled: B.orderCancelled, requested: B.requested, changeRequested: B.change.requested, withdrawn: B.withdrawn }} />

      {shippedList.length > 0 && (
        <div className="card" style={{ marginBottom: 16 }}>
          <ShipmentTable machines={shippedList} storeNotes={storeNotes} lang={lang} />
          <p className="small" style={{ marginBottom: 0 }}>
            {B.machine.firstUse}：{firstUse || B.machine.notUsedYet}
          </p>
        </div>
      )}
      <div>
        <div className="card">
          <h2 style={{ marginTop: 0, fontSize: 20 }}>{B.machineTitle}</h2>
          {openList.map((open) => (
            <div className="request-box" key={open.id}>
              <h3 className="shipment-title">{open.status === 'approved' ? (open.kind === 'change' ? B.change.approvedTitle : B.approvedTitle) : open.kind === 'change' ? B.change.pendingTitle : B.pendingTitle}</h3>
              {/* Owner's flow (2026-11-30): no order, invoice or payment here. On approval the shop's contact
                  details and these settings go to Amano, and the shop orders from and pays Amano directly. */}
              <p className="small">{open.status === 'approved' ? (open.kind === 'change' ? B.change.approvedText : B.approvedText) : open.kind === 'change' ? B.change.pendingText : B.pendingText}</p>
              {open.kind === 'change' && (
                <p className="small" style={{ margin: '0 0 4px' }}>
                  {B.change.targetLabel}：{open.target || B.change.scopeAll}　{B.change.hours}：<span style={{ whiteSpace: 'nowrap' }}>{open.open_time}〜{open.close_time}</span>　{B.change.start}：<span style={{ whiteSpace: 'nowrap' }}>{open.start_on}</span>
                </p>
              )}
              <ul className="request-items">
                {open.items.map((m, i) => (
                  <li key={i}>
                    {B.orderForm.machine.replace('{n}', i + 1)}：{itemLabel(m, (v) => T.yen(yen(v)), (c) => discountText(T, c), applyValuesText(lang).full)}
                  </li>
                ))}
              </ul>
              {/* An approved request has already gone to Amano, so only a request still under review can be withdrawn here. */}
              {open.status === 'pending' && (
                <form action={withdrawRequest} style={{ marginTop: 8 }}>
                  <input type="hidden" name="request" value={open.id} />
                  <ConfirmButton className="btn btn-line" message={B.withdrawConfirm}>
                    {B.withdraw}
                  </ConfirmButton>
                </form>
              )}
            </div>
          ))}
          {!pending && ['approved', 'preparing', 'shipped', 'active'].includes(p.status) && !unpaidEquipment && (
            <>
              {lastRejected && <p className="small warn">{(lastRejected.kind === 'change' ? B.change.lastRejected : B.lastRejected)(lastRejected.note)}</p>}
              {/* Settings change with the simulator (owner, 2026-12-06) */}
              <p style={{ margin: '0 0 12px' }}>
                <Link className="btn btn-outline-navy" href="/portal/settings">
                  {B.change.button}
                </Link>
              </p>
              <h3 className="shipment-title">{B.requestTitle}</h3>
              <p className="small">{B.requestText}</p>
              {/* Shops with opening hours on record choose the simulator's values, starting from their
                  current machine's buttons (owner, 2026-12-06); the others keep the older list. */}
              {valueSteps(p.open_time, p.close_time).length > 0 ? (
                <ExtraMachinesForm
                  action={requestMachines}
                  lang={lang}
                  open={p.open_time}
                  close={p.close_time}
                  defaults={(approved.find((r) => Array.isArray(r.items?.[0]?.values)) || {}).items?.[0]?.values || []}
                  labels={{ machine: B.orderForm.machine, none: B.orderForm.none, confirm: B.requestConfirm, submit: B.requestSubmit }}
                />
              ) : (
              <MachineOrderForm
                action={requestMachines}
                labels={{
                  ...B.orderForm,
                  choose: B.choose,
                  discount: T.discount('{h}'),
                  yenFormat: T.yen('{n}'),
                  confirm: B.requestConfirm,
                  submit: B.requestSubmit,
                }}
              />
              )}
            </>
          )}
          {p.status === 'applied' && <p className="muted">{B.notYet}</p>}
          {['awaiting_payment', 'preparing', 'shipped'].includes(p.status) && (
            <p>
              <strong>{O.status[p.status]}</strong>：{O.onboarding.next[p.status]}
            </p>
          )}
          {openOrders.length > 0 && (
            <div className="open-orders">
              <h3 className="shipment-title">{B.openOrders}</h3>
              {openOrders.map((i) => {
                const ms = (machines || []).filter((m) => m.equipment_invoice_id === i.id);
                return (
                  <div key={i.id} className="open-order">
                    <p style={{ margin: 0 }}>
                      <Link href={`/portal/invoices/${i.id}`} className="num">
                        {i.invoice_no}
                      </Link>{' '}
                      · {B.machineCount(ms.length)} · {T.yen(yen(i.total_yen))} · {B.invStatus[i.status]}
                    </p>
                    {i.status === 'published' && (
                      <form action={cancelMyOrder}>
                        <p className="small muted" style={{ margin: '4px 0' }}>{B.unpaidHint}</p>
                        <input type="hidden" name="invoice" value={i.id} />
                        <ConfirmButton className="btn btn-line" message={B.cancelOrderConfirm}>
                          {B.cancelOrder}
                        </ConfirmButton>
                      </form>
                    )}
                    {i.status === 'paid' && <p className="small muted" style={{ margin: '4px 0 0' }}>{B.paidFinal}</p>}
                  </div>
                );
              })}
            </div>
          )}
        </div>

      </div>

    </section>
  );
}
