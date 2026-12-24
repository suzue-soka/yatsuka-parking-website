import Link from 'next/link';
import { itemLabel } from '@/lib/value-items';
import { applyValuesText } from '@/lib/content/apply-values';
import SortableTable from '@/components/SortableTable';
import PageTitle from '@/components/portal/PageTitle';
import Notice from '@/components/Notice';
import ExtraMachinesForm from '@/components/ExtraMachinesForm';
import { valueSteps } from '@/lib/value-items';
import { getAppLang } from '@/lib/app-lang';
import { onbText } from '@/lib/content/onboarding';
import { requirePartner } from '@/lib/portal-guard';
import { yen, jstDate, jstToday } from '@/lib/dates';
import { fetchValidations } from '@/lib/portal-data';
import { stillOpen } from '@/lib/machine-requests';
import { requestMachines, withdrawRequest } from '../actions';
import { discountText } from '@/lib/price-label';
import ConfirmButton from '@/components/ConfirmButton';

export const dynamic = 'force-dynamic';
export async function generateMetadata() {
  return { title: onbText(await getAppLang()).billing.title, robots: { index: false, follow: false } };
}

export default async function Billing({ searchParams }) {
  const { supabase, claims, partner: p, T, O, lang } = await requirePartner('/portal/billing');
  if (!p) return <p className="section app-page">{T.portal.noPartner}</p>;
  const B = O.billing;
  const sp = await searchParams;
  const { data: requests } = await supabase.from('machine_requests').select('*').order('id', { ascending: false });
  // Only a request still under review blocks a new one; approved requests are listed and the shop can ask again
  // (owner, 2026-11-30).
  const pending = (requests || []).find((r) => r.status === 'pending');
  const approved = (requests || []).filter((r) => r.status === 'approved');
  // The box with the next steps goes away once the machine is in use (audit P6, 2026-12-13)
  const today = jstToday();
  let buttons = [];
  let tickets = [];
  const extra = p.status === 'active' ? approved.filter((r) => r.kind === 'additional') : [];
  if (extra.length) {
    const { data } = await supabase.from('store_numbers').select('store_no, request_id').not('request_id', 'is', null);
    buttons = (data || []).filter((b) => extra.some((r) => r.id === b.request_id));
    const since = extra.map((r) => jstDate(r.decided_at || r.created_at)).sort()[0];
    const tomorrow = new Date(Date.parse(`${today}T00:00:00Z`) + 86400000).toISOString().slice(0, 10);
    if (buttons.length) tickets = await fetchValidations(supabase, since, tomorrow);
  }
  const openList = [...(pending ? [pending] : []), ...stillOpen(approved, { active: p.status === 'active', today, buttons, tickets })];
  const lastRejected = !pending && requests?.[0]?.status === 'rejected' && ['additional', 'change'].includes(requests[0].kind) ? requests[0] : null;

  return (
    <section className="section app-page pd-page">
      <PageTitle title={B.title} />
      <Notice sp={sp} o={O} extra={{ requested: B.requested, changeRequested: B.change.requested, withdrawn: B.withdrawn }} lang={lang} detail={false} />

      <div>
        <div className="card">
          <h2 style={{ marginTop: 0 }}>{B.machineTitle}</h2>
          {openList.map((open) => (
            <div className="request-box" key={open.id}>
              <h3 className="shipment-title">{open.status === 'approved' ? (open.kind === 'change' ? B.change.approvedTitle : B.approvedTitle) : open.kind === 'change' ? B.change.pendingTitle : B.pendingTitle}</h3>
              {/* Owner's flow (2026-11-30): no order, invoice or payment here. On approval the shop's contact
                  details and these settings go to Amano, and the shop orders from and pays Amano directly. */}
              <p className="small">{open.status === 'approved' ? (open.kind === 'change' ? B.change.approvedText : B.approvedText) : open.kind === 'change' ? B.change.pendingText : B.pendingText}</p>
              {open.kind === 'change' && (
                <p className="small" style={{ margin: '0 0 var(--space-sm)' }}>
                  {B.change.targetLabel}：{open.target || B.change.scopeAll}　{B.change.hours}：<span style={{ whiteSpace: 'nowrap' }}>{open.open_time}〜{open.close_time}</span>　{B.change.start}：<span style={{ whiteSpace: 'nowrap' }}>{open.start_on}</span>
                </p>
              )}
              <ul className="request-items">
                {open.items.map((m, i) => (
                  <li key={i}>
                    {B.orderForm.machine.replace('{n}', i + 1)}：{itemLabel(m, (v) => T.yen(yen(v)), (c) => discountText(T, c), applyValuesText(lang).full, applyValuesText(lang).timeTicket)}
                  </li>
                ))}
              </ul>
              {/* An approved request has already gone to Amano, so only a request still under review can be withdrawn here. */}
              {open.status === 'pending' && (
                <form action={withdrawRequest} style={{ marginTop: 'var(--space-md)' }}>
                  <input type="hidden" name="request" value={open.id} />
                  <ConfirmButton className="btn btn-line" message={B.withdrawConfirm}>
                    {B.withdraw}
                  </ConfirmButton>
                </form>
              )}
            </div>
          ))}
          {!pending && ['approved', 'active'].includes(p.status) && (
            <>
              {lastRejected && <p className="small warn">{(lastRejected.kind === 'change' ? B.change.lastRejected : B.lastRejected)(lastRejected.note)}</p>}
              {/* Settings change with the simulator (owner, 2026-12-06) */}
              <p style={{ margin: '0 0 var(--space-lg)' }}>
                <Link className="btn btn-outline-navy" href="/portal/settings">
                  {B.change.button}
                </Link>
              </p>
              <h3 className="shipment-title">{B.requestTitle}</h3>
              <p className="small">{B.requestText}</p>
              {/* Shops choose the simulator's values from their opening hours, starting from their current
                  machine's buttons (owner, 2026-12-06). Every partner is created by the application form, which
                  saves the hours, so the older fixed value list is gone (owner, 2026-12-11). */}
              {valueSteps(p.open_time, p.close_time).length > 0 && (
                <ExtraMachinesForm
                  action={requestMachines}
                  lang={lang}
                  open={p.open_time}
                  close={p.close_time}
                  hotel={p.category === 'hotel'}
                  defaults={(approved.find((r) => Array.isArray(r.items?.[0]?.values)) || {}).items?.[0]?.values || []}
                  labels={{ machine: B.orderForm.machine, none: B.orderForm.none, confirm: B.requestConfirm, submit: B.requestSubmit }}
                />
              )}
            </>
          )}
          {p.status === 'applied' && <p className="muted">{B.notYet}</p>}
        </div>

      </div>

    </section>
  );
}
