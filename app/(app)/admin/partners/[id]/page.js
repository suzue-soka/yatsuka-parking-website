import { itemLabel } from '@/lib/value-items';
import { applyValuesText } from '@/lib/content/apply-values';
import SubmitButton from '@/components/SubmitButton';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireAdmin } from '@/lib/admin-guard';
import PortalHeader from '@/components/PortalHeader';
import PartnerTabs from '@/components/PartnerTabs';
import Notice, { AmanoNotice } from '@/components/Notice';
import ConfirmButton from '@/components/ConfirmButton';
import StatusBadge from '@/components/StatusBadge';
import { getAppLang } from '@/lib/app-lang';
import { appText } from '@/lib/content/app';
import { onbText } from '@/lib/content/onboarding';
import { programText } from '@/lib/content/program';
import { adminLinks } from '@/lib/admin-links';
import { discountText } from '@/lib/price-label';
import { jstDateTime, jstToday, yen, monthParam, shiftMonth } from '@/lib/dates';
import { contractFor } from '@/lib/flat-fee';
import { approveApplication, rejectApplication, requestApplicationChanges, resendInvite, putInService, confirmPayment, recordShipment, markAmanoOrdered, cancelMachineOrder, decideMachineRequest, resetPartnerMfa, sendAmanoOrder } from '../../actions';
import { CARRIERS } from '@/lib/carriers';
import { loanerText } from '@/lib/content/loaners';
import PaySubmitButton from '@/components/PaySubmitButton';
import FlatContractCard from './FlatContractCard';
import { dashText } from '@/lib/content/dashboard';
import { flatText } from '@/lib/content/flat-fee';
import { logoUrl } from '@/components/PartnerLogoBox';
import { approveLogo, rejectLogo } from './logo-actions';
import RegistryCheck from './RegistryCheck';
import { SignCard } from '@/components/SignSheet';
import { machinesOf, buttonValue, two } from '@/lib/button-ids';

export const dynamic = 'force-dynamic';
export async function generateMetadata() {
  return { title: onbText(await getAppLang()).admin.partners, robots: { index: false, follow: false } };
}

function Row({ label, children }) {
  return (
    <tr>
      <th scope="row">{label}</th>
      <td>{children ?? '—'}</td>
    </tr>
  );
}

export default async function AdminPartner({ params, searchParams }) {
  const { supabase, claims } = await requireAdmin();
  const lang = await getAppLang();
  const T = appText(lang);
  const O = onbText(lang);
  const A = O.admin;
  const F = O.company.fields;
  const P = programText(lang);
  const { id } = await params;
  const sp = await searchParams;

  const { data: p } = await supabase.from('partners').select('*').eq('id', id).maybeSingle();
  if (!p) notFound();
  const [{ data: accounts }, { data: stores }, { data: machines }, { data: invoices }, { data: firstUse }] = await Promise.all([
    supabase.from('profiles').select('id').eq('partner_id', id),
    supabase.from('store_numbers').select('store_no, discount_code, valid_from, valid_to, note, machine_no, button, value').eq('partner_id', id).order('store_no'),
    supabase.from('machines').select('*').eq('partner_id', id).order('id'),
    supabase.from('invoices').select('id, invoice_no, kind, status, total_yen, issued_on, due_on, payments(amount_yen, paid_on, method)').eq('partner_id', id).order('created_at', { ascending: false }),
    supabase.rpc('first_use_date', { p_partner: id }),
  ]);
  // Suzue's loaner machines this store has had (owner, 2026-12-02). Empty until the loaner SQL is run.
  const { data: loans } = await supabase.from('machine_loans').select('id, store_no, lent_on, returned_on').eq('partner_id', id).order('lent_on', { ascending: false });
  const LT = loanerText(lang);
  // Flat-fee contracts (owner, 2026-12-02). Empty until the flat-fee SQL is run.
  const FT = flatText(lang).admin;
  const { data: flatContracts } = await supabase.from('flat_fee_contracts').select('*').eq('partner_id', id).order('from_month');
  // Last 12 months covered by a contract: real cost of the usage (actual discounts) vs the transfer received
  // (owner, 2026-12-02: no invoice for the flat fee; the admin confirms each month's transfer).
  const { data: receipts } = await supabase.from('flat_fee_receipts').select('*').eq('partner_id', id);
  const thisMonth = monthParam(null);
  const flatMonths = Array.from({ length: 12 }, (_, k) => `${shiftMonth(thisMonth, -k)}-01`).filter((m) => contractFor(flatContracts, m));
  const flatRows = await Promise.all(
    flatMonths.map(async (m) => {
      const { data } = await supabase.rpc('monthly_charge', { p_partner: id, p_month: m });
      return { month: m, contract: contractFor(flatContracts, m), usage: data?.[0] || null, receipt: (receipts || []).find((r) => r.period_month === m) || null };
    }),
  );
  const { data: requests } = await supabase.from('machine_requests').select('*').eq('partner_id', id).order('id', { ascending: false });
  const appRequest = (requests || []).find((r) => r.kind === 'application');
  // Machines with their two Btn. IDs (given at approval; owner, 2026-12-06), and the numbers from before.
  const btnMachines = machinesOf(stores);
  const oldStores = (stores || []).filter((s) => s.machine_no == null);
  const btnText = (b) => `${A.btn(two(b.store_no))}：${buttonValue(b, (v) => T.yen(v.toLocaleString('ja-JP')), A.btnFull, A.btnUnused)}`;
  const itemsText = (items) =>
    (items || []).map((m, i) => `${B.orderForm.machine.replace('{n}', i + 1)}：${itemLabel(m, (v) => T.yen(v.toLocaleString('ja-JP')), label)}`);
  const label = (code) => discountText(T, code);
  // Every invoice waiting for payment (machine and monthly), oldest first.
  const unpaidList = (invoices || [])
    .filter((i) => i.status === 'published' && ['equipment', 'monthly', 'balance'].includes(i.kind))
    .map((i) => ({ ...i, rest: i.total_yen - (i.payments || []).reduce((a, p) => a + p.amount_yen, 0) }))
    .reverse();
  const B = O.billing;
  // Paid, numbered machines not shipped yet: shown to Amano (setup request) and in the shipment form.
  const toShip = (machines || []).filter((m) => m.machine_code && !m.shipped_on && !m.cancelled_at);
  const notSentToAmano = toShip.filter((m) => !m.amano_ordered_on);
  // Only unpaid machine orders can be cancelled; paid orders are final (owner, 2026-11-16).
  const cancellable = (invoices || []).filter((i) => i.kind === 'equipment' && i.status === 'published');

  return (
    <section className="wrap section app-page svc-partners">
      <PortalHeader title={`${p.name}${p.partner_code ? `（${p.partner_code}）` : ''}`} email={claims.email} links={adminLinks(lang)} />
      <PartnerTabs lang={lang} />
      <p className="small">
        <Link href="/admin/partners">{A.back}</Link>
      </p>
      <Notice sp={sp} o={O} extra={{ invited: A.invited, warnPrefix: A.approvedNoInvite, shippedMailed: A.shippedMailed, shippedNoMail: A.shippedNoMail, storesSaved: A.storesSaved, amanoOrdered: A.amanoOrderedDone, orderCancelled: A.orderCancelledDone, reqDecided: A.reqDecided, reqNoMail: A.reqNoMail, mfaReset: A.mfaResetDone, mfaResetNoMail: A.mfaResetNoMail, rejectNoMail: A.rejectNoMail, fixSent: A.review.fixSent, fixNoMail: A.review.fixNoMail, serviceStarted: A.serviceStarted, regChecked: A.reg.checked, regBad: A.reg.bad, ...FT.saved }} />

      <AmanoNotice sp={sp} A={A} />

      <div className="detail-layout">
        <div className="card">
          <h2 style={{ marginTop: 0, fontSize: 20 }}>{A.application}</h2>
          <table className="kv">
            <tbody>
              <Row label={F.status}>
                <span className="status-pill">{O.status[p.status] || p.status}</span>
              </Row>
              <Row label={F.partner_code}>{p.partner_code}</Row>
              <Row label={F.name}>{p.name}</Row>
              <Row label={F.category}>{P.categories[p.category] || p.category}</Row>
              <Row label={F.representative}>{p.representative}</Row>
              <Row label={F.contact_name}>{p.contact_name}</Row>
              <Row label={F.address}>{p.address}</Row>
              <Row label={F.phone}>{p.phone}</Row>
              <Row label={F.email}>{p.email}</Row>
              <Row label={F.website}>
                {p.website && (
                  <a href={p.website} target="_blank" rel="noopener noreferrer">
                    {p.website}
                  </a>
                )}
              </Row>
              {p.expected_usage && <Row label={A.usage}>{P.usage[p.expected_usage] || p.expected_usage}</Row>}
              {p.open_time && <Row label={applyValuesText(lang).hours}>{`${p.open_time} – ${p.close_time}`}</Row>}
              <Row label={P.f.machines}>
                {appRequest
                  ? itemsText(appRequest.items).map((t) => <div key={t}>{t}</div>)
                  : (p.requested_discounts || []).map(label).join(' / ') || null}
              </Row>
              <Row label={P.f.docKind}>
                {p.doc_path ? (
                  <a href={`/admin/partners/${p.id}/document`} target="_blank" rel="noopener">
                    {P.docKinds[p.doc_kind] || ''} — {A.document}
                  </a>
                ) : (
                  A.noDocument
                )}
              </Row>
              <Row label={A.consents}>
                {p.terms_agreed_at ? (
                  <>
                    {A.consentTerms} ✓ {A.consentPrivacy} ✓ {A.consentAntisocial} ✓
                  </>
                ) : null}
              </Row>
              <Row label={A.listing}>
                {A.listWeb} {p.permission_a ? '✓' : '—'}　{A.listSign} {p.permission_b ? '✓' : '—'}
              </Row>
              {/* Logo sent by the store in the portal; shows in the home page logo box once approved (owner, 2026-12-04) */}
              <Row label={A.logo}>
                <div id="logo" className="logo-previews">
                  {p.logo_path && (
                    <figure className="store-logo">
                      <img src={logoUrl(p.logo_path)} alt="" />
                      <figcaption className="small muted">{A.logoLive}</figcaption>
                    </figure>
                  )}
                  {p.logo_pending_path && (
                    <figure className="store-logo">
                      <img src={logoUrl(p.logo_pending_path)} alt="" />
                      <figcaption className="small muted">
                        {A.logoPending}
                        {p.logo_uploaded_at ? ` · ${jstDateTime(p.logo_uploaded_at)}` : ''}
                      </figcaption>
                    </figure>
                  )}
                </div>
                {p.logo_pending_path && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                    <form action={approveLogo}>
                      <input type="hidden" name="id" value={p.id} />
                      <SubmitButton className="btn btn-primary">{A.logoApprove}</SubmitButton>
                    </form>
                    <form action={rejectLogo}>
                      <input type="hidden" name="id" value={p.id} />
                      <SubmitButton className="btn btn-line" confirm={A.logoRejectConfirm}>
                        {A.logoReject}
                      </SubmitButton>
                    </form>
                  </div>
                )}
                {!p.logo_path && !p.logo_pending_path && <span className="small muted">{A.logoNone}</span>}
              </Row>
              <Row label={A.applied}>{jstDateTime(p.created_at)}</Row>
              <Row label={A.lang}>{p.applied_lang}</Row>
              <Row label={A.account}>{(accounts || []).length ? `${accounts.length}` : A.noAccount}</Row>
              {p.review_note && <Row label={A.rejectNote}>{p.review_note}</Row>}
              {p.changes_requested_at && <Row label={A.review.fixAt}>{jstDateTime(p.changes_requested_at)}</Row>}
              {p.changes_note && <Row label={A.review.fixNote}>{p.changes_note}</Row>}
            </tbody>
          </table>
        </div>
        {/* The car park information sheet the shop consented to, with its Partner ID on the map pin, for printing
            (owner, 2026-12-08: the number is shown here after approval) */}
        {p.sign_sheet && (
          <div className="card">
            <h2 style={{ marginTop: 0, fontSize: 20 }}>{A.signSheet}</h2>
            <SignCard sheet={p.sign_sheet} code={p.partner_code} logo={p.logo_path ? logoUrl(p.logo_path) : p.logo_pending_path ? logoUrl(p.logo_pending_path) : null} website={p.website} />
          </div>
        )}

        <div>
          {p.status === 'applied' && (
            // Review panel (owner, 2026-12-07): the application's details are beside it; three actions that
            // look different: approve (primary), request changes (outline, with the message that is emailed),
            // and reject, set apart because it cannot be undone. Each asks for confirmation.
            <div className="card review-panel">
              <h2>
                {A.review.title} <StatusBadge status={p.changes_requested_at ? 'changes' : 'applied'} label={p.changes_requested_at ? A.review.fixBadge : O.status.applied} />
              </h2>
              <RegistryCheck p={p} R={A.reg} />
              <form action={approveApplication} className="form review-approve">
                <input type="hidden" name="id" value={p.id} />
                <p className="small" style={{ margin: 0 }}>{A.review.approveHelp}</p>
                <ConfirmButton className="btn btn-primary" message={A.approveConfirm}>
                  ✓ {A.approve}
                </ConfirmButton>
              </form>
              <form action={requestApplicationChanges} className="form review-fix">
                <input type="hidden" name="id" value={p.id} />
                <h3>{A.review.fixTitle}</h3>
                <label htmlFor="fix_note">{A.review.fixLabel}</label>
                <textarea id="fix_note" name="fix_note" required maxLength={1000} style={{ minHeight: 90 }} />
                <SubmitButton className="btn btn-outline-navy" confirm={A.review.fixConfirm}>
                  {A.review.fix}
                </SubmitButton>
              </form>
              <form action={rejectApplication} className="form review-reject">
                <input type="hidden" name="id" value={p.id} />
                <h3>{A.review.rejectTitle}</h3>
                <label htmlFor="note">{A.rejectNote}</label>
                <textarea id="note" name="note" maxLength={1000} style={{ minHeight: 60 }} />
                <SubmitButton className="btn btn-danger" confirm={A.rejectConfirm}>
                  × {A.reject}
                </SubmitButton>
              </form>
            </div>
          )}

          {/* The shop buys from Amano, so 鈴江 records the start of service by hand (owner, 2026-12-06) */}
          {p.status === 'approved' && (
            <div className="card" style={{ marginBottom: 16 }}>
              <h2 style={{ marginTop: 0, fontSize: 20 }}>{A.serviceTitle}</h2>
              <p className="small muted" style={{ marginTop: 0 }}>{A.serviceHint}</p>
              <form action={putInService} className="form">
                <input type="hidden" name="id" value={p.id} />
                <label htmlFor="service_from">{A.serviceFrom}</label>
                <input id="service_from" name="from" type="date" required defaultValue={jstToday()} style={{ maxWidth: 220 }} />
                <SubmitButton className="btn btn-primary" confirm={A.serviceConfirm}>
                  {A.serviceStart}
                </SubmitButton>
              </form>
            </div>
          )}

          {p.partner_code && p.email && !['active', 'rejected', 'terminated'].includes(p.status) && (
            <div className="card" style={{ marginBottom: 16 }}>
              <form action={resendInvite} className="form">
                <input type="hidden" name="id" value={p.id} />
                <p className="small muted" style={{ margin: 0 }}>
                  {A.account}: {(accounts || []).length ? '✓' : A.noAccount} · {p.email}
                </p>
                <SubmitButton className="btn btn-line" confirm={A.inviteConfirm}>
                  {A.invite}
                </SubmitButton>
              </form>
            </div>
          )}

          {p.status !== 'applied' && p.status !== 'rejected' && (
            <FlatContractCard
              D={dashText(lang)}
              p={p}
              contracts={flatContracts || []}
              accounts={(accounts || []).length}
              rows={flatRows}
              sp={sp}
              F={FT}
              T={T}
            />
          )}

          {/* Owner's flow (2026-11-30): the approval emails Amano automatically; this sends it again. */}
          {(requests || []).some((r) => r.status === 'approved') && (
            <div className="card" style={{ marginBottom: 16 }}>
              <h2 style={{ marginTop: 0, fontSize: 20 }}>{A.amanoTitle2}</h2>
              <p className="small muted">{A.amanoResendHint}</p>
              <form action={sendAmanoOrder} className="form" style={{ marginBottom: 0 }}>
                <input type="hidden" name="id" value={p.id} />
                <ConfirmButton className="btn btn-line" message={A.amanoResendConfirm}>
                  {A.amanoResend}
                </ConfirmButton>
              </form>
            </div>
          )}

          {(accounts || []).length > 0 && (
            <div className="card" style={{ marginBottom: 16 }}>
              <h2 style={{ marginTop: 0, fontSize: 20 }}>{A.mfaTitle}</h2>
              <p className="small muted">{A.mfaHint}</p>
              <form action={resetPartnerMfa} className="form" style={{ marginBottom: 0 }}>
                <input type="hidden" name="id" value={p.id} />
                <ConfirmButton className="btn btn-line" message={A.mfaResetConfirm}>
                  {A.mfaReset}
                </ConfirmButton>
              </form>
            </div>
          )}

          {(requests || []).length > 0 && (
            <div className="card" style={{ marginBottom: 16 }}>
              <h2 style={{ marginTop: 0, fontSize: 20 }}>{A.reqTitle}</h2>
              {requests.map((r) => (
                <div key={r.id} className={`request-row${r.status === 'pending' && r.kind !== 'application' ? ' request-box' : ''}`}>
                  <p style={{ margin: 0 }}>
                    <strong>{A.reqKinds[r.kind]}</strong> · {jstDateTime(r.created_at)} · <span className="status-pill">{A.reqStatus[r.status]}</span>
                  </p>
                  <div className="small">
                    {itemsText(r.items).map((t) => (
                      <div key={t}>{t}</div>
                    ))}
                  </div>
                  {r.kind === 'change' && (
                    <p className="small" style={{ margin: '2px 0 0' }}>
                      {A.reqTarget}：{r.target || A.reqTargetAll}　{A.reqHours}：{r.open_time}〜{r.close_time}　{A.reqStart}：{r.start_on}
                    </p>
                  )}
                  {r.note && <p className="small muted" style={{ margin: '2px 0 0' }}>{r.note}</p>}
                  {r.status === 'pending' && r.kind === 'application' && <p className="small muted" style={{ margin: '2px 0 0' }}>{A.reqPendingWithApp}</p>}
                  {r.status === 'pending' && r.kind !== 'application' && (
                    <form action={decideMachineRequest} className="form" style={{ marginTop: 8, marginBottom: 0 }}>
                      <input type="hidden" name="id" value={p.id} />
                      <input type="hidden" name="request" value={r.id} />
                      {r.kind === 'change' && r.target && btnMachines.length > 1 && (
                        <>
                          <label htmlFor={`rm_${r.id}`}>{A.reqMachine}</label>
                          <select id={`rm_${r.id}`} name="machine_no" required defaultValue="">
                            <option value="">—</option>
                            {btnMachines.map((m) => (
                              <option key={m.no} value={m.no}>
                                {`${A.btnMachine(m.no)}（${m.buttons.map(btnText).join('、')}）`}
                              </option>
                            ))}
                          </select>
                        </>
                      )}
                      <label htmlFor={`rq_${r.id}`}>{A.reqNote}</label>
                      <input id={`rq_${r.id}`} name="note" type="text" maxLength={500} />
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                        <ConfirmButton className="btn btn-primary" name="decision" value="approve" message={A.reqApproveConfirm}>
                          {A.reqApprove}
                        </ConfirmButton>
                        <ConfirmButton className="btn btn-line" name="decision" value="reject" message={A.reqRejectConfirm}>
                          {A.reqReject}
                        </ConfirmButton>
                      </div>
                    </form>
                  )}
                </div>
              ))}
            </div>
          )}

          {unpaidList.length > 0 && (
            <div className="card" style={{ marginBottom: 16 }}>
              <h2 style={{ marginTop: 0, fontSize: 20 }}>{A.payTitle}</h2>
              {unpaidList.map((inv) => (
                <form key={inv.id} action={confirmPayment} className="form" style={{ borderTop: '1px solid var(--line)', paddingTop: 10 }}>
                  <p className="small" style={{ margin: 0 }}>
                    <strong className="num">{inv.invoice_no}</strong> · {B.kinds[inv.kind]} · {T.yen(yen(inv.total_yen))} · {A.dueShort}
                    {inv.due_on || '—'}
                  </p>
                  <input type="hidden" name="id" value={p.id} />
                  <input type="hidden" name="invoice" value={inv.id} />
                  <label htmlFor={`paid_on_${inv.id}`}>{A.paidOn}</label>
                  <input id={`paid_on_${inv.id}`} name="paid_on" type="date" required max={jstToday()} defaultValue={jstToday()} />
                  <label htmlFor={`amount_${inv.id}`}>{A.amount}</label>
                  <input id={`amount_${inv.id}`} name="amount" type="number" min="1" required defaultValue={inv.rest} />
                  <label htmlFor={`pnote_${inv.id}`}>{A.note}</label>
                  <input id={`pnote_${inv.id}`} name="note" type="text" maxLength={500} />
                  <PaySubmitButton rest={inv.rest}>{A.confirmPay}</PaySubmitButton>
                </form>
              ))}
            </div>
          )}

          {toShip.length > 0 && (
            <div className="card" style={{ marginBottom: 16 }}>
              <h2 style={{ marginTop: 0, fontSize: 20 }}>{A.amanoTitle}</h2>
              <p className="small muted">{A.amanoHint}</p>
              <table className="kv">
                <thead>
                  <tr>
                    <th scope="col">{A.machineId}</th>
                    <th scope="col">{A.storeNo}・{A.discount}</th>
                    <th scope="col">{A.amanoOrderedOn}</th>
                  </tr>
                </thead>
                <tbody>
                  {toShip.map((m) => (
                    <tr key={m.id}>
                      <td className="num">{m.machine_code}</td>
                      <td>
                        {(m.discount_codes || []).map((code, i) => (
                          <div key={code}>
                            {A.btn((m.store_nos || [])[i] ?? '—')}：{label(code)}
                          </div>
                        ))}
                      </td>
                      <td className="num">{m.amano_ordered_on || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p>
                <a className="btn btn-line" href={`/admin/partners/${p.id}/setup-request`} target="_blank" rel="noopener">
                  {A.setupRequest}
                </a>
              </p>
              {notSentToAmano.length > 0 && (
                <form action={markAmanoOrdered} className="form" style={{ marginBottom: 0 }}>
                  <input type="hidden" name="id" value={p.id} />
                  <label htmlFor="amano_date">{A.amanoOrderedOn}</label>
                  <input id="amano_date" name="date" type="date" required defaultValue={jstToday()} max={jstToday()} />
                  <p className="small muted" style={{ margin: 0 }}>{A.amanoOrderedHint}</p>
                  <ConfirmButton className="btn btn-primary" message={A.amanoOrderedConfirm}>
                    {A.amanoOrdered}
                  </ConfirmButton>
                </form>
              )}
            </div>
          )}

          {cancellable.length > 0 && (
            <div className="card" style={{ marginBottom: 16 }}>
              <h2 style={{ marginTop: 0, fontSize: 20 }}>{A.cancelTitle}</h2>
              <p className="small muted">{A.cancelHint}</p>
              {cancellable.map((i) => (
                <form key={i.id} action={cancelMachineOrder} className="form" style={{ borderTop: '1px solid var(--line)', paddingTop: 10 }}>
                  <input type="hidden" name="id" value={p.id} />
                  <input type="hidden" name="invoice" value={i.id} />
                  <p style={{ margin: 0 }}>
                    <strong className="num">{i.invoice_no}</strong> · {T.yen(yen(i.total_yen))} · {B.invStatus[i.status]}
                  </p>
                  <ConfirmButton className="btn btn-line" message={A.cancelConfirm}>
                    {A.cancelOrder}
                  </ConfirmButton>
                </form>
              ))}
            </div>
          )}

          {toShip.length > 0 && (
            <div className="card" style={{ marginBottom: 16 }}>
              <h2 style={{ marginTop: 0, fontSize: 20 }}>{A.shipTitle}</h2>
              <form action={recordShipment} className="form">
                <input type="hidden" name="id" value={p.id} />
                {toShip.map((m) => (
                  <div key={m.id} className="form">
                    <label htmlFor={`serial_${m.id}`}>
                      {A.serial}（{m.machine_code}）
                    </label>
                    <input id={`serial_${m.id}`} name={`serial_${m.id}`} type="text" maxLength={100} />
                  </div>
                ))}
                <label htmlFor="carrier">{A.carrier}</label>
                <select id="carrier" name="carrier" defaultValue="">
                  <option value="">{A.carrierChoose}</option>
                  {CARRIERS.map((c) => (
                    <option key={c.ja} value={c.ja}>
                      {c.ja}
                    </option>
                  ))}
                </select>
                <label htmlFor="tracking">{A.tracking}</label>
                <input id="tracking" name="tracking" type="text" maxLength={100} />
                <label htmlFor="received_on">{A.receivedOn}</label>
                <input id="received_on" name="received_on" type="date" required max={jstToday()} />
                <label htmlFor="shipped_on">{A.shippedOn}</label>
                <input id="shipped_on" name="shipped_on" type="date" required defaultValue={jstToday()} />
                <SubmitButton className="btn btn-primary">{A.ship}</SubmitButton>
              </form>
            </div>
          )}

          {(stores || []).length > 0 && (
            <div className="card" style={{ marginBottom: 16 }}>
              <h2 style={{ marginTop: 0, fontSize: 20 }}>{A.stores}</h2>
              <ul className="small" style={{ paddingLeft: 20, margin: 0 }}>
                {btnMachines.map((m) => (
                  <li key={`m${m.no}`}>
                    {A.btnMachine(m.no)}：{m.buttons.map(btnText).join('、')}
                  </li>
                ))}
                {oldStores.map((s) => (
                  <li key={`${s.store_no}-${s.valid_from}`}>
                    {A.btn(s.store_no)}：{label(s.discount_code)}（{s.valid_from}〜{s.valid_to || ''}）{s.note ? ` ${s.note}` : ''}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {(loans || []).length > 0 && (
            <div className="card" style={{ marginBottom: 16 }}>
              <h2 style={{ marginTop: 0, fontSize: 20 }}>{LT.shopLoans}</h2>
              <ul className="small" style={{ paddingLeft: 20, margin: 0 }}>
                {loans.map((l) => (
                  <li key={l.id}>
                    <Link href="/admin/partners/loaners">{LT.shopLoan(l.store_no, l.lent_on, l.returned_on)}</Link>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {(machines || []).length > 0 && (
            <div className="card" style={{ marginBottom: 16 }}>
              <h2 style={{ marginTop: 0, fontSize: 20 }}>{A.machines}</h2>
              <p className="small" style={{ marginTop: 0 }}>
                {B.machine.firstUse}：{firstUse || B.machine.notUsedYet}
              </p>
              <ul className="small" style={{ paddingLeft: 20, margin: 0 }}>
                {machines.map((m) => (
                  <li key={m.id}>
                    <strong className="num">{m.machine_code || A.notNumbered}</strong>
                    {m.cancelled_at ? ` （${A.cancelled}）` : ''} ·{' '}
                    {(m.discount_codes || []).map((code, i) => `${A.btn((m.store_nos || [])[i] ?? '—')} ${label(code)}`).join('、')} · {B.machine.serial}{' '}
                    {m.serial_no || '—'} · {B.machine.shipped} {m.shipped_on || '—'} · {m.carrier || ''} {m.tracking_no || ''}
                    {m.warranty_until ? ` · ${B.machine.warranty} ${m.warranty_until}` : ''}
                    {m.delivery_note_no && (
                      <>
                        {' · '}
                        <a href={`/portal/machines/${m.id}/delivery-note`} target="_blank" rel="noopener">
                          {A.deliveryNote} {m.delivery_note_no}
                        </a>
                      </>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {(invoices || []).length > 0 && (
            <div className="card table-wrap">
              <h2 style={{ marginTop: 0, fontSize: 20 }}>{A.invoices}</h2>
              <table>
                <tbody>
                  {invoices.map((i) => (
                    <tr key={i.id}>
                      <td className="num">
                        <Link href={`/portal/invoices/${i.id}`}>{i.invoice_no}</Link>
                      </td>
                      <td>{B.kinds[i.kind]}</td>
                      <td className="right num">{T.yen(yen(i.total_yen))}</td>
                      <td>{B.invStatus[i.status]}</td>
                      <td className="small">
                        {(i.payments || []).map((x) => `${x.paid_on} ${T.yen(yen(x.amount_yen))}`).join(', ')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
