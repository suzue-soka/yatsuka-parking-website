import { itemLabel } from '@/lib/value-items';
import { billingPostcode } from '@/lib/postcode';
import { applyValuesText } from '@/lib/content/apply-values';
import SubmitButton from '@/components/SubmitButton';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireAdmin } from '@/lib/admin-guard';
import { createAdminClient } from '@/lib/supabase/admin';
import PageTitle from '@/components/portal/PageTitle';
import Notice, { AmanoNotice } from '@/components/Notice';
import ConfirmButton from '@/components/ConfirmButton';
import StatusBadge from '@/components/StatusBadge';
import { getAppLang } from '@/lib/app-lang';
import { appText } from '@/lib/content/app';
import { onbText } from '@/lib/content/onboarding';
import { programText } from '@/lib/content/program';
import { discountText } from '@/lib/price-label';
import { jstDate, jstDateTime, jstToday, yen, monthParam, shiftMonth } from '@/lib/dates';
import YearPicker, { yearsFrom, pickYear } from '@/components/YearPicker';
import { contractFor } from '@/lib/flat-fee';
import { approveApplication, rejectApplication, addApplicationCall, resendInvite, confirmPayment, decideMachineRequest, resetPartnerMfa, sendAmanoOrder, resetUsageCheck, scheduleTermination, cancelTermination, sendAmanoDisable, terminatePartner } from '../../actions';
import { loanerText } from '@/lib/content/loaners';
import PaySubmitButton from '@/components/PaySubmitButton';
import FlatContractCard from './FlatContractCard';
import { dashText } from '@/lib/content/dashboard';
import { flatText } from '@/lib/content/flat-fee';
import { logoUrl } from '@/components/PartnerLogoBox';
import { approveLogo, rejectLogo } from './logo-actions';
import { logoPrintCheck } from '@/lib/logo-print';
import { geocode } from '@/lib/sticker-pdf';
import { areaSpot, shopPin, AREA_CREDIT } from '@/lib/map-tiles';
import PinMover from './PinMover';
import RegistryCheck from './RegistryCheck';
import ApplicationEdit from './ApplicationEdit';
import { applicationSnapshot } from '@/lib/application-form';
import { keptSign } from '@/lib/sign-restore';
import { duplicates, settingsFlags } from '@/lib/precheck';
import { SignCard } from '@/components/SignSheet';
import { machinesOf, buttonValue, two } from '@/lib/button-ids';
import { askText } from '@/lib/content/admin-ask';
import { markDate } from '@/lib/mark-date';
import { parsePaperQty, paperText, paperQtyOf } from '@/lib/paper-order';
import { getContent } from '@/lib/content';
import HelpTitle from '@/components/HelpTitle';

const paperNames = (l) => getContent(l).validator.paper.items.map((x) => x.name);

export const dynamic = 'force-dynamic';
export async function generateMetadata({ params }) {
  const { supabase } = await requireAdmin();
  const { data: p } = await supabase.from('partners').select('name').eq('id', (await params).id).maybeSingle();
  const list = onbText(await getAppLang()).admin.partners;
  return { title: p?.name ? `${p.name} | ${list}` : list, robots: { index: false, follow: false } };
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

  // Internal columns (notes, tokens, document path) are not granted to signed-in users, shops and admin alike
  // (Jose 2026-12-22): read the whole row with the service role, after requireAdmin.
  const db = createAdminClient();
  const { data: p } = await db.from('partners').select('*').eq('id', id).maybeSingle();
  if (!p) notFound();
  const [{ data: accounts }, { data: stores }, { data: invoices }] = await Promise.all([
    supabase.from('profiles').select('id').eq('partner_id', id),
    supabase.from('store_numbers').select('store_no, discount_code, valid_from, valid_to, note, machine_no, button, value').eq('partner_id', id).order('store_no'),
    supabase.from('invoices').select('id, invoice_no, kind, status, total_yen, issued_on, due_on, payments(amount_yen, paid_on, method)').eq('partner_id', id).order('created_at', { ascending: false }),
  ]);
  // Registered address from the National Tax Agency check, admin only (Jose 2026-12-22). Empty until its SQL is run.
  // The NTA check itself is admin only too, in the same row (2026-12-22)
  const { data: regAddr } = await supabase.from('partner_registry').select('address, checked_at, registry_check').eq('partner_id', id).maybeSingle();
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
  const flatMonths = Array.from({ length: 12 }, (_, k) => `${shiftMonth(thisMonth, -k)}-01`).filter((m) => contractFor(flatContracts, m, jstToday()));
  const flatRows = await Promise.all(
    flatMonths.map(async (m) => {
      const { data } = await supabase.rpc('monthly_charge', { p_partner: id, p_month: m });
      return { month: m, contract: contractFor(flatContracts, m, jstToday()), usage: data?.[0] || null, receipt: (receipts || []).find((r) => r.period_month === m) || null };
    }),
  );
  const { data: requests } = await supabase.from('machine_requests').select('*').eq('partner_id', id).order('id', { ascending: false });
  const appRequest = (requests || []).find((r) => r.kind === 'application');
  // Review aids (owner, 2026-12-09): automatic pre-check, phone calls, correction and re-submission
  const RT = A.resub;
  const PC = A.pre;
  let pre = null;
  let calls = [];
  if (p.status === 'applied') {
    const [{ data: others }, { data: callRows }] = await Promise.all([
      db.from('partners').select('id, name, email, phone, public_phone, partner_code, status, reg_number, rejected_at, review_note'),
      supabase.from('application_calls').select('*').eq('partner_id', id).order('called_on', { ascending: false }).order('id', { ascending: false }),
    ]);
    calls = callRows || [];
    const st = appRequest?.sim_state;
    pre = {
      dups: duplicates(p, others),
      flags: appRequest ? settingsFlags(st?.open || p.open_time, st?.close || p.close_time, st?.types || appRequest.sim_types, appRequest.items, p.category) : null,
    };
  }
  const snapshot = p.status === 'applied' ? applicationSnapshot(p, appRequest) : null;
  // The correction form opens as last sent, or as the application, with what the shop answered for its card
  // (business line, clinic heading) and its paper roll sets (owner, 2026-12-25, lib/sign-restore.js)
  const sent = Boolean(p.resubmit_token_hash);
  const editFields = snapshot && (sent && p.revision?.fields ? { ...snapshot.fields, ...p.revision.fields } : snapshot.fields);
  const editSimBase = snapshot && (sent && p.revision?.sim ? p.revision.sim : snapshot.sim);
  const keptCard = snapshot && keptSign(p.sign_sheet, snapshot, { store: editFields.store, public_phone: editFields.public_phone, category: editFields.category, sim: editSimBase });
  const editSim = snapshot && { ...editSimBase, kind: editSimBase.kind || keptCard.kind, who: editSimBase.who || keptCard.who, paper: editFields.paper_roll };
  // After approval (owner, 2026-12-09): emails to Amano with their result, 3 months without usage, value check.
  // Each read gives nothing until the SQL of 2026-12-09 is run.
  const W = A.watch;
  const after = ['approved', 'active'].includes(p.status);
  const [{ data: amanoLog }, { data: usageRows }, { data: valueRows }, logoDpi, shopPoint] = await Promise.all([
    supabase.from('amano_mails').select('id, kind, request_id, result, error, at, to_addr, cc_addr, subject, body').eq('partner_id', id).order('at', { ascending: false }),
    after ? supabase.rpc('partner_usage_watch') : Promise.resolve({ data: null }),
    after ? supabase.rpc('button_value_issues') : Promise.resolve({ data: null }),
    p.logo_pending_path ? logoPrintCheck(logoUrl(p.logo_pending_path)) : null,
    p.sign_sheet && p.address ? geocode(p.address) : null,
  ]);
  const usage = (usageRows || []).find((r) => r.partner_id === id) || null;
  // The pin moved by hand wins over the address (owner, 2026-12-25)
  const pin = shopPin(p.map_pin, shopPoint, p.address);
  // Termination (owner, 2026-12-09)
  const TM = A.term;
  const { data: afterRows } = p.status === 'terminated' ? await supabase.rpc('terminated_usage') : { data: null };
  const afterUse = (afterRows || []).filter((r) => r.partner_id === id);
  const valueIssues = (valueRows || []).filter((r) => r.partner_id === id);
  const amanoResult = (r) => (r.result === 'sent' ? W.amanoSent : r.result === 'unset' ? W.amanoUnset : `${W.amanoFailed}：${r.error || ''}`);
  const yenText = (v) => (v === 'full' ? A.btnFull : T.yen(Number(v).toLocaleString('ja-JP')));
  // Machines with their two Btn. IDs (given at approval; owner, 2026-12-06), and the numbers from before.
  const btnMachines = machinesOf(stores);
  const oldStores = (stores || []).filter((s) => s.machine_no == null);
  const btnText = (b) => `${A.btn(two(b.store_no))}：${buttonValue(b, (v) => T.yen(v.toLocaleString('ja-JP')), A.btnFull, A.btnUnused)}`;
  const itemsText = (items) =>
    (items || []).map((m, i) => `${B.orderForm.machine.replace('{n}', i + 1)}：${itemLabel(m, (v) => T.yen(v.toLocaleString('ja-JP')), label)}`);
  const label = (code) => discountText(T, code);
  // Every invoice waiting for payment, oldest first.
  const unpaidList = (invoices || [])
    .filter((i) => i.status === 'published' && ['monthly', 'balance'].includes(i.kind))
    .map((i) => ({ ...i, rest: i.total_yen - (i.payments || []).reduce((a, p) => a + p.amount_yen, 0) }))
    .reverse();
  const B = O.billing;
  // Invoices one year at a time (owner, 2026-12-21); unpaid ones of any year stay in the list above.
  const thisYear = Number(jstToday().slice(0, 4));
  const invYear = (i) => i.issued_on || i.due_on;
  const invYears = yearsFrom((invoices || []).map(invYear), thisYear);
  const invYearShown = pickYear(sp?.year, invYears, thisYear);
  const yearInvoices = (invoices || []).filter((i) => Number(String(invYear(i) || '').slice(0, 4)) === invYearShown);
  return (
    <section className="wrap section app-page pd-page svc-partners">
      <PageTitle title={`${p.name}${p.partner_code ? `（${p.partner_code}）` : ''}`} />
      <p className="small">
        <Link className="tap" href="/admin/partners">{A.back}</Link>
      </p>
      <Notice lang={lang} sp={sp} o={O} extra={{ invited: A.invited, warnPrefix: A.approvedNoInvite, storesSaved: A.storesSaved, reqDecided: A.reqDecided, reqNoMail: A.reqNoMail, mfaReset: A.mfaResetDone, mfaResetNoMail: A.mfaResetNoMail, rejectNoMail: A.rejectNoMail, fixSent: A.review.fixSent, fixNoMail: A.review.fixNoMail, resubSent: RT.sent, resubNoMail: RT.noMail, callSaved: A.calls.saved, usageReset: W.resetDone, termSaved: TM.saved, termCancelled: TM.cancelled, terminated: TM.done, regChecked: A.reg.checked, regBad: A.reg.bad, ...FT.saved }} />

      <AmanoNotice sp={sp} A={A} />

      {/* An applied shop opens on the review panel (owner, 2026-12-11): first on phones, right column on computers */}
      <div className={p.status === 'applied' ? 'detail-layout review-first' : 'detail-layout'}>
        <div className="card">
          <h2 style={{ marginTop: 0 }}>{A.application}</h2>
          <table className="kv">
            <tbody>
              <Row label={F.status}>
                <span className="status-pill">{O.status[p.status] || p.status}</span>
              </Row>
              <Row label={F.partner_code}>{p.partner_code}</Row>
              <Row label={F.name}>{p.name}</Row>
              {p.company_name && <Row label={F.company_name}>{p.company_name}</Row>}
              <Row label={F.category}>{P.categories[p.category] || p.category}</Row>
              <Row label={F.representative}>{p.representative}</Row>
              <Row label={F.contact_name}>{p.contact_name}</Row>
              <Row label={F.postal_code}><span className="nowrap">{p.postal_code}</span></Row>
              <Row label={F.address}>{p.address}</Row>
              {/* Billing address printed on invoices, always shown (owner, 2026-12-24 JST): the one the shop gave, else
                  所在地 (approval copies it, the invoice falls back to it) */}
              <Row label={O.company.fields.billing_address}>
                {/* Its postcode when the shop gave one; the store's when the billing address is the store's */}
                {billingPostcode(p) && <span className="nowrap">〒{billingPostcode(p)} </span>}
                {p.billing_address || p.address}
              </Row>
              {/* From the National Tax Agency check, read only (Jose 2026-12-22) */}
              {regAddr?.address && (
                <Row label={A.reg.registered}>
                  {regAddr.address} <span className="small muted nowrap">{A.reg.registeredAt(jstDate(regAddr.checked_at))}</span>
                </Row>
              )}
              <Row label={F.phone}>{p.phone}</Row>
              <Row label={F.email}>{p.email}</Row>
              {p.invoice_email && <Row label={O.company.invoiceEmail}>{p.invoice_email}</Row>}
              <Row label={F.website}>
                {p.website && (
                  <a href={p.website} target="_blank" rel="noopener noreferrer">
                    {p.website}
                  </a>
                )}
              </Row>
              {p.expected_usage && <Row label={A.usage}>{P.usage[p.expected_usage] || p.expected_usage}</Row>}
              {/* The hours and closed days as the shop entered them (days, lunch breaks, その他の休業日), not only the
                  longest period (test 2026-12-23: Suzue saw them only on the sign card) */}
              {(p.hours || p.open_time) && <Row label={applyValuesText(lang).hours}>{p.hours || `${p.open_time} – ${p.close_time}`}</Row>}
              {p.holidays && <Row label={applyValuesText(lang).closedDay}>{p.holidays}</Row>}
              <Row label={P.f.machines}>
                {appRequest
                  ? itemsText(appRequest.items).map((t) => <div key={t}>{t}</div>)
                  : (p.requested_discounts || []).map(label).join(' / ') || null}
              </Row>
              {/* Paper rolls ordered with the application (owner, 2026-12-11); stored in Japanese for Amano */}
              {appRequest?.paper_roll && (
                <Row label={applyValuesText(lang, 'apply').paperLabel}>
                  {/* The label already says SP-7, so the value lists only the sets and their numbers */}
                  {(paperText(parsePaperQty(paperQtyOf(appRequest.paper_roll, paperNames('ja'))), paperNames(lang), lang === 'en' ? ', ' : '、') || appRequest.paper_roll).replace(/SP-7 /g, '')}
                </Row>
              )}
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
                    {/* 関先生 FAX 2026-12-17: when the applicant agreed, and to which 約款 version */}
                    <br />
                    <span className="small">
                      <span style={{ whiteSpace: 'nowrap' }}>{A.consentAt} {jstDateTime(p.terms_agreed_at)}</span>
                      {p.terms_version && (
                        <>
                          {' · '}
                          <span style={{ whiteSpace: 'nowrap' }}>{A.termsVersion(p.terms_version)}</span>
                        </>
                      )}
                    </span>
                  </>
                ) : null}
              </Row>
              <Row label={A.listing}>
                {A.listWeb} {p.permission_a ? '✓' : '—'}　{A.listSign} {p.permission_b ? '✓' : '—'}
              </Row>
              <Row label={A.ticketName}>{p.ticket_name || '—'}</Row>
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
                {/* Resolution of the logo as printed on the 170 x 110 mm sticker; a notice only, approving stays possible (owner, 2026-12-22) */}
                {p.logo_pending_path && (
                  <p className={`logo-dpi logo-dpi-${logoDpi?.level || 'none'}`}>
                    {logoDpi ? A.logoDpi[logoDpi.level](logoDpi.dpi) : A.logoDpiNone}
                  </p>
                )}
                {p.logo_pending_path && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-md)' }}>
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
              {p.approved_at && <Row label={A.approvedAt}>{jstDateTime(p.approved_at)}</Row>}
              <Row label={A.lang}>{p.applied_lang}</Row>
              <Row label={A.account}>{(accounts || []).length ? `${accounts.length}` : A.noAccount}</Row>
              {p.review_note && <Row label={A.rejectNote}>{p.review_note}</Row>}
              {p.changes_requested_at && <Row label={A.review.fixAt}>{jstDateTime(p.changes_requested_at)}</Row>}
              {p.changes_note && <Row label={A.review.fixNote}>{p.changes_note}</Row>}
              {p.resubmit_until && p.resubmit_token_hash && <Row label={RT.until}>{p.resubmit_until}</Row>}
              {p.revision?.changed?.length > 0 && p.resubmit_token_hash && (
                <Row label={RT.changed}>{p.revision.changed.map((k) => (k === 'service' ? RT.service : k === 'paper_roll' ? applyValuesText(lang, 'apply').paperLabel : P.f[k === 'public_phone' ? 'publicPhone' : k] || k)).join('、')}</Row>
              )}
              {p.resubmitted_at && <Row label={RT.resubmitted}>{jstDateTime(p.resubmitted_at)}</Row>}
            </tbody>
          </table>
          {snapshot && (
            <>
              {/* Correction and re-submission (owner, 2026-12-09), at the bottom of the application, above the shop's
                  card (owner, 2026-12-24) */}
              <details className="review-fix">
                <summary>
                  <h3 style={{ display: 'inline' }}>{RT.title}</h3>
                </summary>
                <p className="small muted">{RT.help}</p>
                {/* A correction already sent opens again as sent, so it can be changed and sent once more */}
                <ApplicationEdit
                  id={p.id}
                  lang={lang}
                  fields={editFields}
                  sim={editSim}
                  R={RT}
                  sheet={p.sign_sheet}
                  base={snapshot}
                />
              </details>
            </>
          )}
        </div>
        {/* The car park information sheet the shop consented to, with its Partner ID on the map pin, for printing
            (owner, 2026-12-08: the number is shown here after approval) */}
        {p.sign_sheet && (
          <div className="card">
            <h2 style={{ marginTop: 0 }}>{A.signSheet}</h2>
            <SignCard sheet={p.sign_sheet} code={p.partner_code} logo={p.logo_path ? logoUrl(p.logo_path) : p.logo_pending_path ? logoUrl(p.logo_pending_path) : null} website={p.website} category={p.category} />
            {p.sign_sheet.comment && (
              <div style={{ marginTop: 'var(--space-md)' }}>
                <p className="small muted" style={{ margin: 0 }}>{A.signComment}</p>
                <p style={{ margin: '4px 0 0', whiteSpace: 'pre-wrap' }}>{p.sign_sheet.comment}</p>
              </div>
            )}
            {/* The shop's position on one static map, the same area as page 2 of the sticker PDF (owner, 2026-12-22) */}
            {/* The admin can move the pin by hand (owner, 2026-12-25), e.g. two shops in one building */}
            <div className="area-map-wrap" id="shop-map">
              <PinMover key={pin ? `${pin.lat},${pin.lng}` : 'none'} id={p.id} point={areaSpot(pin) ? pin : null} name={p.sign_sheet.name || p.name} moved={!!pin?.moved} addressChanged={!!pin?.addressChanged} T={{ pinHelp: A.pinHelp, pinLabel: A.pinLabel(p.sign_sheet.name || p.name), pinSave: A.pinSave, pinUndo: A.pinUndo, pinReset: A.pinReset }} />
              {pin?.addressChanged && <p className="small pin-warn">{A.pinAddrChanged(p.map_pin.address)}</p>}
              <p className="small muted area-map-note">
                {!pin ? A.mapMiss : pin.moved ? A.mapMoved(pin.found?.title) : areaSpot(pin) ? A.mapAt(pin.title) : A.mapOut(pin.title)}{' '}
                <span className="map-credit" lang="ja">{AREA_CREDIT}</span>
              </p>
            </div>
            {/* Files for the sticker printer (owner, 2026-12-16): the card at real size with the map page, and the logo */}
            <div className="sticker-files">
              <a className="btn btn-primary" href={`/admin/partners/${p.id}/sticker`}>
                {A.stickerPdf}
              </a>
              {(p.logo_path || p.logo_pending_path) && (
                <a className="btn btn-line" href={`${logoUrl(p.logo_path || p.logo_pending_path)}?download=logo-${p.partner_code || 'new'}.${String(p.logo_path || p.logo_pending_path).split('.').pop()}`}>
                  {A.logoFile}
                </a>
              )}
            </div>
          </div>
        )}

        <div className="detail-actions">
          {p.status === 'applied' && (
            // Review panel (owner, 2026-12-07): the application's details are beside it; three actions that
            // look different: approve (primary), request changes (outline, with the message that is emailed),
            // and reject, set apart because it cannot be undone. Each asks for confirmation.
            <div className="card review-panel">
              <h2>
                {A.review.title} <StatusBadge status={p.resubmit_token_hash ? 'changes' : 'applied'} label={p.resubmit_token_hash ? RT.waiting : O.status.applied} />
              </h2>
              {/* Automatic pre-check (owner, 2026-12-09): duplicates and settings that do not follow from the
                  customer types; warnings only, the decision stays with Suzue */}
              {pre && (
                <div className="precheck">
                  <h3>{PC.title}</h3>
                  <ul className="small">
                    {pre.dups.length === 0 ? <li>{PC.dupNone}</li> : pre.dups.map((d) => (
                      <li key={d.id}>
                        <Link href={`/admin/partners/${d.id}`}>{PC.dup(d.name, d.code, d.match.map((m) => PC.match[m]).join('・'))}</Link>
                        {d.status === 'rejected' && <> {O.status.rejected}{d.rejectedAt && PC.rejectedOn(jstDate(d.rejectedAt), d.reason)}</>}
                      </li>
                    ))}
                    {!pre.flags ? (
                      <li>{PC.noTypes}</li>
                    ) : pre.flags.above.length === 0 && !pre.flags.full && !pre.flags.machines ? (
                      <li>{PC.setOk}</li>
                    ) : (
                      <>
                        {pre.flags.above.length > 0 && <li>{PC.above(pre.flags.above.map(yenText).join('・'))}</li>}
                        {pre.flags.full && <li>{PC.full}</li>}
                        {pre.flags.machines && <li>{PC.machines(pre.flags.machines.have, pre.flags.machines.need)}</li>}
                      </>
                    )}
                  </ul>
                </div>
              )}
              <RegistryCheck p={p} check={regAddr?.registry_check || null} R={A.reg} />
              <form action={approveApplication} className="form review-approve">
                <input type="hidden" name="id" value={p.id} />
                <p className="small" style={{ margin: 0 }}>{A.review.approveHelp}</p>
                <ConfirmButton className="btn btn-primary" message={A.approveConfirm}>
                  ✓ {A.approve}
                </ConfirmButton>
              </form>
              {/* Phone calls with the applicant (owner, 2026-12-09) */}
              <div className="review-calls">
                <h3>{A.calls.title}</h3>
                {calls.length === 0 ? (
                  <p className="small muted">{A.calls.none}</p>
                ) : (
                  <ul className="small">
                    {calls.map((c) => (
                      <li key={c.id}>
                        <span className="num nowrap">{c.called_on}</span>
                        {c.person ? `（${c.person}）` : ''} {c.note}
                      </li>
                    ))}
                  </ul>
                )}
                <form action={addApplicationCall} className="form">
                  <input type="hidden" name="id" value={p.id} />
                  <label htmlFor="called_on">{A.calls.on}</label>
                  <input id="called_on" name="called_on" type="date" required defaultValue={jstToday()} max={jstToday()} style={{ maxWidth: 220 }} />
                  <label htmlFor="call_person">{A.calls.person}</label>
                  <input id="call_person" name="person" maxLength={100} />
                  <label htmlFor="call_note">{A.calls.note}</label>
                  <textarea id="call_note" name="note" required maxLength={1000} style={{ minHeight: 60 }} />
                  <SubmitButton className="btn btn-line">{A.calls.add}</SubmitButton>
                </form>
              </div>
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

          {p.partner_code && p.email && !['active', 'rejected', 'terminated'].includes(p.status) && (
            <div className="card">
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
              lang={lang}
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
            <div className="card">
              <HelpTitle help={A.amanoResendHint} style={{ marginTop: 0 }}>{A.amanoTitle2}</HelpTitle>
              <h3 style={{ margin: 'var(--space-md) 0 var(--space-sm)' }}>{W.amanoLog}</h3>
              {(amanoLog || []).length ? (
                <ul className="small" style={{ paddingLeft: 20, margin: '0 0 var(--space-lg)' }}>
                  {amanoLog.map((r) => (
                    <li key={r.id} style={{ marginBottom: 'var(--space-md)' }}>
                      <span className={r.result === 'sent' ? '' : 'warn'}>
                        <span style={{ whiteSpace: 'nowrap' }}>{jstDateTime(r.at)}</span>　{r.kind === 'disable' ? TM.kindDisable : (requests || []).find((q) => q.id === r.request_id)?.kind === 'change' ? TM.kindChange : TM.kindOrder}：{amanoResult(r)}
                      </span>
                      {/* A copy of the email as sent (owner, 2026-12-11) */}
                      {r.subject ? (
                        <div style={{ overflowWrap: 'anywhere' }}>
                          <div>{W.mailTo}：{r.to_addr}</div>
                          {r.cc_addr && <div>{W.mailCc}：{r.cc_addr}</div>}
                          <div>{W.mailSubject}：{r.subject}</div>
                          <details>
                            <summary style={{ cursor: 'pointer' }}>{W.mailBody}</summary>
                            <pre style={{ whiteSpace: 'pre-wrap', fontFamily: 'inherit', background: '#f6f8fa', padding: 'var(--space-lg)', borderRadius: 'var(--radius-md)', margin: '6px 0 0' }}>{r.body}</pre>
                          </details>
                        </div>
                      ) : r.result !== 'unset' ? (
                        <div className="muted">{W.mailNoCopy}</div>
                      ) : null}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="small muted">{W.amanoNone}</p>
              )}
              <form action={sendAmanoOrder} className="form" style={{ marginBottom: 0 }}>
                <input type="hidden" name="id" value={p.id} />
                <ConfirmButton className="btn btn-line" message={A.amanoResendConfirm}>
                  {A.amanoResend}
                </ConfirmButton>
              </form>
            </div>
          )}

          {(accounts || []).length > 0 && (
            <div className="card">
              <HelpTitle help={A.mfaHint} style={{ marginTop: 0 }}>{A.mfaTitle}</HelpTitle>
              <form action={resetPartnerMfa} className="form" style={{ marginBottom: 0 }}>
                <input type="hidden" name="id" value={p.id} />
                <ConfirmButton className="btn btn-line" message={A.mfaResetConfirm}>
                  {A.mfaReset}
                </ConfirmButton>
              </form>
            </div>
          )}

          {(requests || []).length > 0 && (
            <div className="card">
              <h2 style={{ marginTop: 0 }}>{A.reqTitle}</h2>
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
                    <p className="small" style={{ margin: 'var(--space-xs) 0 0' }}>
                      {A.reqTarget}：{r.target || A.reqTargetAll}　{A.reqHours}：{r.open_time}〜{r.close_time}　{A.reqStart}：{r.start_on}
                    </p>
                  )}
                  {r.note && <p className="small muted" style={{ margin: 'var(--space-xs) 0 0' }}>{r.note}</p>}
                  {r.status === 'pending' && r.kind === 'application' && <p className="small muted" style={{ margin: 'var(--space-xs) 0 0' }}>{A.reqPendingWithApp}</p>}
                  {r.status === 'pending' && r.kind !== 'application' && (
                    <form action={decideMachineRequest} className="form" style={{ marginTop: 'var(--space-md)', marginBottom: 0 }}>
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
                      <div style={{ display: 'flex', gap: 'var(--space-md)', flexWrap: 'wrap' }}>
                        <ConfirmButton className="btn btn-primary" name="decision" value="approve" message={A.reqApproveConfirm}>
                          {A.reqApprove}
                        </ConfirmButton>
                        <ConfirmButton className="btn btn-line" name="decision" value="reject" formNoValidate message={A.reqRejectConfirm}>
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
            <div className="card">
              <h2 style={{ marginTop: 0 }}>{A.payTitle}</h2>
              {unpaidList.map((inv) => (
                <form key={inv.id} action={confirmPayment} className="form" style={{ borderTop: '1px solid var(--line)', paddingTop: 10 }}>
                  <p className="small" style={{ margin: 0 }}>
                    <strong className="num">{inv.invoice_no}</strong> · {B.kinds[inv.kind]} · {T.yen(yen(inv.total_yen))} · {A.dueShort}
                    {inv.due_on || '—'}
                    {inv.due_on && inv.due_on < jstToday() && <> <span className="pd-pill is-overdue">{askText(lang).overdue}</span></>}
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

          {/* Termination (owner, 2026-12-09) */}
          {(['approved', 'active'].includes(p.status) || p.termination_on) && (
            <div className={`card${p.termination_on && p.status !== 'terminated' ? ' card-warn' : ''}`} style={{ marginBottom: 'var(--space-xl)' }}>
              {p.status === 'terminated' ? (
                <h2 style={{ marginTop: 0 }}>{TM.endedTitle}</h2>
              ) : (
                <HelpTitle help={TM.hint} style={{ marginTop: 0 }}>{TM.title}</HelpTitle>
              )}
              {p.termination_on && (
                <p className="small" style={{ margin: '0 0 var(--space-md)' }}>
                  {TM.notice}：<span style={{ whiteSpace: 'nowrap' }}>{p.termination_notice_on}</span>　{TM.end}：<strong style={{ whiteSpace: 'nowrap' }}>{p.termination_on}</strong>　{TM.by}：{p.termination_by === 'shop' ? TM.byShop : TM.bySuzue}
                  {p.termination_note ? <><br />{p.termination_note}</> : null}
                </p>
              )}
              {p.status === 'terminated' ? (
                <p className="small" style={{ margin: 0 }}>{TM.ended(p.disabled_on)}</p>
              ) : !p.amano_disable_mailed_at ? (
                <>
                  {p.termination_on && <p className="small muted" style={{ marginTop: 0 }}>{TM.mailWait(p.termination_on)}</p>}
                  <form action={scheduleTermination} className="form">
                    <input type="hidden" name="id" value={p.id} />
                    <label htmlFor="term_notice">{TM.notice}</label>
                    <input id="term_notice" name="notice" type="date" required defaultValue={p.termination_notice_on || jstToday()} style={{ maxWidth: 220 }} />
                    <label htmlFor="term_end">{TM.end}</label>
                    <input id="term_end" name="end" type="date" required defaultValue={p.termination_on || ''} style={{ maxWidth: 220 }} />
                    <fieldset style={{ border: 0, padding: 0, margin: 'var(--space-md) 0' }}>
                      <legend style={{ fontWeight: 700 }}>{TM.by}</legend>
                      <label className="check"><input type="radio" name="by" value="shop" required defaultChecked={p.termination_by === 'shop'} /> <span>{TM.byShop}</span></label>
                      <label className="check"><input type="radio" name="by" value="suzue" defaultChecked={p.termination_by === 'suzue'} /> <span>{TM.bySuzue}</span></label>
                    </fieldset>
                    <label htmlFor="term_note">{TM.note}</label>
                    <input id="term_note" name="note" type="text" maxLength={1000} defaultValue={p.termination_note || ''} />
                    <SubmitButton className="btn btn-line" confirm={TM.saveConfirm}>{TM.save}</SubmitButton>
                  </form>
                  {p.termination_on && p.termination_on <= jstToday() && (
                    <form action={sendAmanoDisable} className="form" style={{ marginTop: 'var(--space-md)' }}>
                      <input type="hidden" name="id" value={p.id} />
                      <ConfirmButton className="btn btn-line" message={TM.mailNowConfirm}>{TM.mailNow}</ConfirmButton>
                    </form>
                  )}
                  {p.termination_on && (
                    <form action={cancelTermination} className="form" style={{ marginTop: 'var(--space-md)' }}>
                      <input type="hidden" name="id" value={p.id} />
                      <ConfirmButton className="btn btn-line" message={TM.cancelConfirm}>{TM.cancel}</ConfirmButton>
                    </form>
                  )}
                </>
              ) : (
                <>
                  <p className="small" style={{ marginTop: 0 }}>{TM.mailed}：<span style={{ whiteSpace: 'nowrap' }}>{jstDateTime(p.amano_disable_mailed_at)}</span></p>
                  <form action={terminatePartner} className="form">
                    <input type="hidden" name="id" value={p.id} />
                    <p className="small muted" style={{ margin: 0 }}>{TM.terminateHint}</p>
                    <label htmlFor="term_disabled">{TM.disabledOn}</label>
                    <input id="term_disabled" name="disabled_on" type="date" required min={p.termination_on} max={jstToday()} defaultValue={jstToday()} style={{ maxWidth: 220 }} />
                    <SubmitButton className="btn btn-primary" confirm={TM.terminateConfirm}>{TM.terminate}</SubmitButton>
                  </form>
                </>
              )}
            </div>
          )}

          {afterUse.length > 0 && (
            <div className="card card-warn table-wrap">
              <h2 style={{ marginTop: 0 }}>⚠ {TM.afterTitle}</h2>
              <p className="small muted" style={{ marginTop: 0 }}>{TM.afterHint}</p>
              <table className="small">
                <thead>
                  <tr><th>{W.btn}</th><th>{TM.times}</th><th>{TM.first}</th><th>{TM.last}</th></tr>
                </thead>
                <tbody>
                  {afterUse.map((r) => (
                    <tr key={r.store_no}>
                      <td className="num">{two(r.store_no)}</td>
                      <td className="num">{r.times}</td>
                      <td style={{ whiteSpace: 'nowrap' }}>{r.first_at}</td>
                      <td style={{ whiteSpace: 'nowrap' }}>{r.last_at}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {usage && (
            <div className={`card${usage.no_usage ? ' card-warn' : ''}`} style={{ marginBottom: 'var(--space-xl)' }}>
              <h2 style={{ marginTop: 0 }}>{W.usageTitle}</h2>
              <p style={{ margin: '0 0 var(--space-sm)' }}><strong className={usage.no_usage ? 'warn' : ''}>{usage.no_usage ? `⚠ ${W.noUsage}` : W.usageOk}</strong></p>
              <p className="small" style={{ margin: 0 }}>
                {W.lastUsed}：<span style={{ whiteSpace: 'nowrap' }}>{usage.last_used || W.never}</span>　{W.countedFrom}：<span style={{ whiteSpace: 'nowrap' }}>{usage.counted_from}</span>
              </p>
              <p className="small muted">{markDate(W.usageHint)}</p>
              {usage.no_usage && (
                <form action={resetUsageCheck} className="form" style={{ marginBottom: 0 }}>
                  <input type="hidden" name="id" value={p.id} />
                  <ConfirmButton className="btn btn-line" message={W.resetConfirm}>
                    {W.reset}
                  </ConfirmButton>
                </form>
              )}
            </div>
          )}

          {valueIssues.length > 0 && (
            <div className="card card-warn table-wrap">
              <h2 style={{ marginTop: 0 }}>⚠ {W.valueTitle}</h2>
              <p className="small muted" style={{ marginTop: 0 }}>{W.valueHint}</p>
              <table className="small">
                <thead>
                  <tr><th>{W.btn}</th><th>{W.ordered}</th><th>{W.seen}</th><th>{W.times}</th><th>{W.lastAt}</th></tr>
                </thead>
                <tbody>
                  {valueIssues.map((r) => (
                    <tr key={r.store_no}>
                      <td className="num">{two(r.store_no)}</td>
                      <td className="num" style={{ whiteSpace: 'nowrap' }}>{yenText(String(r.ordered_yen))}</td>
                      <td className="num warn" style={{ whiteSpace: 'nowrap' }}>{yenText(String(r.max_discount_yen))}</td>
                      <td className="num">{r.times}</td>
                      <td style={{ whiteSpace: 'nowrap' }}>{r.last_at}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {(stores || []).length > 0 && (
            <div className="card">
              <h2 style={{ marginTop: 0 }}>{A.stores}</h2>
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
            <div className="card">
              <h2 style={{ marginTop: 0 }}>{LT.shopLoans}</h2>
              <ul className="small" style={{ paddingLeft: 20, margin: 0 }}>
                {loans.map((l) => (
                  <li key={l.id}>
                    <Link href="/admin/partners/loaners">{LT.shopLoan(l.store_no, l.lent_on, l.returned_on)}</Link>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {(invoices || []).length > 0 && (
            <div id="invoices" className="card table-wrap">
              <h2 style={{ marginTop: 0 }}>{A.invoices}</h2>
              <YearPicker years={invYears} year={invYearShown} lang={lang} href={(y) => `/admin/partners/${id}${y === thisYear ? '' : `?year=${y}`}#invoices`} />
              <table className="adm-table">
                <tbody>
                  {yearInvoices.map((i) => (
                    <tr key={i.id}>
                      <td className="num nowrap c-a">
                        <Link href={`/portal/invoices/${i.id}`}>{i.invoice_no}</Link>
                      </td>
                      <td>{B.kinds[i.kind]}</td>
                      <td className="right num nowrap">{T.yen(yen(i.total_yen))}</td>
                      <td className="c-s">{B.invStatus[i.status]}</td>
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
