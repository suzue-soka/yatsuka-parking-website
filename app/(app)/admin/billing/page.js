import Link from 'next/link';
import { requireAdmin } from '@/lib/admin-guard';
import PageTitle from '@/components/portal/PageTitle';
import Notice from '@/components/Notice';
import ConfirmButton from '@/components/ConfirmButton';
import SubmitButton from '@/components/SubmitButton';
import SortableTable from '@/components/SortableTable';
import PaySubmitButton from '@/components/PaySubmitButton';
import { getAppLang } from '@/lib/app-lang';
import { appText } from '@/lib/content/app';
import { onbText } from '@/lib/content/onboarding';
import { billingText } from '@/lib/content/billing';
import { jstToday, yen } from '@/lib/dates';
import { dueDate, addMonths, balanceDueDate } from '@/lib/holidays';
import { billingMonth } from '@/lib/billing';
import AutoPublishToggle from './AutoPublishToggle';
import { askText, plainError } from '@/lib/content/admin-ask';
import { dashText } from '@/lib/content/dashboard';
import ScrollToHash from '@/components/ScrollToHash';
import YearPicker, { yearsFrom } from '@/components/YearPicker';
import { saveAutoPublish, createDraftsNow, publishDrafts, redoDrafts, confirmPaymentInline, settleShortfallAction, settleExcessAction, publishBalanceAction, discardBalanceAction } from './actions';
import HelpTitle from '@/components/HelpTitle';

export const dynamic = 'force-dynamic';
export async function generateMetadata() {
  return { title: billingText(await getAppLang()).title, robots: { index: false, follow: false } };
}

export default async function AdminBilling({ searchParams }) {
  const { supabase, claims } = await requireAdmin();
  const lang = await getAppLang();
  const T = appText(lang);
  const O = onbText(lang);
  const t = billingText(lang);
  const sp = await searchParams;
  const today = jstToday();
  const n = sp?.n || '0';
  const A = O.admin;
  const Q = askText(lang);
  const unpaidOnly = sp?.unpaid === '1';
  // Issued invoices one year at a time (owner, 2026-12-21; it used to load only the newest 300).
  // 「未払いのみ表示」 keeps every year, so an old unpaid invoice is never hidden.
  const thisYear = Number(today.slice(0, 4));
  const asked = Number(sp?.year);
  const year = Number.isInteger(asked) && asked >= 2000 && asked <= thisYear ? asked : thisYear;
  // Database messages in the admin's language (owner, 2026-11-16: a refused write-off was easy to miss)
  const friendlyError = (m) => {
    if (/please enter a note/.test(m)) return t.writeOffNoteMissing;
    const r = m.match(/must equal the overpayment \((\d+)\)/);
    if (r) return t.refundMismatch(T.yen(yen(Number(r[1]))));
    return plainError(lang, m);
  };

  const [{ data: settings }, { data: drafts }, { data: recent }, { data: runs }, { data: firstIssued }] = await Promise.all([
    supabase.from('billing_settings').select('auto_publish').eq('id', 1).maybeSingle(),
    supabase
      .from('invoices')
      .select('id, period_month, validation_count, gross_yen, volume_rate, total_yen, partner_id, partners(partner_code, name)')
      .eq('kind', 'monthly')
      .eq('status', 'draft'),
    supabase
      .from('invoices')
      .select('id, invoice_no, kind, period_month, total_yen, issued_on, due_on, status, settlement, settled_yen, settled_note, settled_ref, partners(partner_code, name), payments(amount_yen)')
      .in('kind', ['monthly', 'balance'])
      .in('status', ['published', 'paid', 'cancelled'])
      .gte('issued_on', unpaidOnly ? '2000-01-01' : `${year}-01-01`)
      .lte('issued_on', unpaidOnly ? `${thisYear}-12-31` : `${year}-12-31`)
      .order('issued_on', { ascending: false }),
    supabase.from('billing_runs').select('month'),
    supabase.from('invoices').select('issued_on').in('kind', ['monthly', 'balance']).not('issued_on', 'is', null).order('issued_on').limit(1),
  ]);
  const years = yearsFrom((firstIssued || []).map((r) => r.issued_on), thisYear);
  const due = dueDate(today);
  // Payment state of each issued invoice: paid so far, shortfall (一部入金) or open overpayment (過入金).
  const allIssued = (recent || []).map((i) => {
    const paid = (i.payments || []).reduce((a, p) => a + p.amount_yen, 0);
    const partial = i.status === 'published' && paid > 0 && paid < i.total_yen;
    const excess = i.status === 'paid' && !i.settlement && paid > i.total_yen ? paid - i.total_yen : 0;
    return { ...i, paid, rest: i.total_yen - paid, partial, excess };
  });
  const noById = Object.fromEntries(allIssued.map((i) => [i.id, i.invoice_no]));
  // 「未払いのみ表示」 also keeps overpayments that still need settling.
  const issued = unpaidOnly ? allIssued.filter((i) => i.status === 'published' || i.excess > 0) : allIssued;
  const { data: balanceDrafts } = await supabase
    .from('invoices')
    .select('id, total_yen, balance_of, partners(partner_code, name)')
    .eq('kind', 'balance')
    .eq('status', 'draft');
  const { data: balanceOrigins } = (balanceDrafts || []).length
    ? await supabase.from('invoices').select('id, invoice_no').in('id', balanceDrafts.map((b) => b.balance_of))
    : { data: [] };
  const originNo = Object.fromEntries((balanceOrigins || []).map((o) => [o.id, o.invoice_no]));
  const balDue = balanceDueDate(today);
  const months = [...new Set((drafts || []).map((d) => d.period_month))].sort();
  const target = billingMonth(today);
  const canCreate = !(runs || []).some((r) => r.month === target) && !months.includes(target);

  // Per month: checks and last month's amounts for comparison.
  const sections = await Promise.all(
    months.map(async (m) => {
      const prev = addMonths(m, -1);
      const [{ data: checks }, { data: prevInv }] = await Promise.all([
        supabase.rpc('billing_checks', { p_month: m }),
        supabase.from('invoices').select('partner_id, total_yen').eq('kind', 'monthly').eq('period_month', prev).neq('status', 'cancelled'),
      ]);
      const prevBy = Object.fromEntries((prevInv || []).map((i) => [i.partner_id, i.total_yen]));
      const rows = (drafts || [])
        .filter((d) => d.period_month === m)
        .sort((a, b) => String(a.partners?.partner_code).localeCompare(String(b.partners?.partner_code), 'ja', { numeric: true }));
      return { m, rows, prevBy, checks: checks?.[0] || { missing_days: [], unknown_stores: [] } };
    }),
  );
  const big = (now, before) => before != null && before >= 1000 && Math.abs(now - before) / before >= 0.5;
  const md = (d) => `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}`;

  return (
    <section className="wrap section app-page pd-page svc-partners">
      <PageTitle title={t.title} help={t.rule} />
      <Notice
        lang={lang}
        sp={sp}
        o={O}
        extra={{
          autoSaved: t.autoSaved,
          created: t.created(n),
          createdNone: t.createdNone,
          published: t.published(n),
          redone: t.redone(n),
          balanceDiscarded: t.balanceDiscarded,
          mail: t.publishedMailErr(n, ''),
        }}
      />

      <div className="card">
        <HelpTitle help={t.autoHint} style={{ marginTop: 0 }}>{t.autoTitle}</HelpTitle>
        <AutoPublishToggle action={saveAutoPublish} on={!!settings?.auto_publish} label={t.auto} yes={dashText(lang).yes} no={dashText(lang).no} ask={Q.autoOn} askYes={Q.autoYes} back={Q.back} />
      </div>

      {sections.length === 0 && (
        <div className="card">
          <p style={{ marginTop: 0 }}>{t.noDrafts}</p>
          {canCreate && (
            <form action={createDraftsNow} className="form" style={{ marginBottom: 0 }}>
              <input type="hidden" name="month" value={target} />
              <p className="small muted" style={{ margin: 0 }}>
                {t.createHint}
              </p>
              <SubmitButton className="btn btn-line">{t.createNow(target)}</SubmitButton>
            </form>
          )}
        </div>
      )}

      {sections.map(({ m, rows, prevBy, checks }) => (
        <div key={m} className="card" style={{ borderColor: 'var(--orange)' }}>
          <h2 style={{ marginTop: 0 }}>{t.draftsTitle(m, rows.length)}</h2>
          {checks.missing_days?.length > 0 && <p className="small warn">{t.missingDays(checks.missing_days.map(md).join('、'))}</p>}
          {checks.unknown_stores?.length > 0 && <p className="small warn">{t.unknownStores(checks.unknown_stores.join('、'))}</p>}
          {!checks.missing_days?.length && !checks.unknown_stores?.length && <p className="small ok">{t.checksOk}</p>}
          <form action={publishDrafts}>
            <input type="hidden" name="month" value={m} />
            <div className="table-wrap">
              <SortableTable>
              <table className="adm-table">
                <thead>
                  <tr>
                    {t.th.map((h, i) => (
                      <th key={h} scope="col" className={i >= 3 && i <= 5 ? 'right' : undefined} data-nosort={i === 0 || i === 6 ? '' : undefined}>
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => {
                    const before = prevBy[r.partner_id];
                    return (
                      <tr key={r.id}>
                        <td className="c-a" data-label={t.th[0]}>
                          <label className="tick">
                            <input type="checkbox" name="ids" value={r.id} defaultChecked aria-label={r.partners?.name} />
                          </label>
                        </td>
                        <td className="num nowrap" data-label={t.th[1]}>{r.partners?.partner_code}</td>
                        <td className="c-s shop" data-label={t.th[2]}>{r.partners?.name}</td>
                        <td className="right num" data-label={t.th[3]}>{r.validation_count}</td>
                        <td className="right num nowrap" data-label={t.th[4]}>
                          <strong>{T.yen(yen(r.total_yen))}</strong>
                        </td>
                        <td className="right num nowrap" data-label={t.th[5]}>{before != null ? T.yen(yen(before)) : '—'}</td>
                        <td data-label={t.th[6]}>
                          <Link href={`/portal/invoices/${r.id}`} target="_blank">
                            {t.preview}
                          </Link>
                          {big(r.total_yen, before) && <div className="small warn">{t.bigChange}</div>}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              </SortableTable>
            </div>
            <p className="small">{t.issueDue(today, due)}</p>
            <p className="small muted">{t.publishHint}</p>
            <ConfirmButton className="btn btn-primary" message={t.publishConfirm}>
              {t.publish}
            </ConfirmButton>
          </form>
          <form action={redoDrafts} style={{ marginTop: 10 }}>
            <input type="hidden" name="month" value={m} />
            <ConfirmButton className="btn btn-line" message={t.redoConfirm}>
              {t.redo}
            </ConfirmButton>
          </form>
        </div>
      ))}

      {(balanceDrafts || []).length > 0 && (
        <div className="card" style={{ borderColor: 'var(--orange)' }}>
          <h2 style={{ marginTop: 0 }}>{t.balanceTitle}</h2>
          <p className="small muted">{t.balanceHint(balDue)}</p>
          {balanceDrafts.map((b) => (
            <div key={b.id} style={{ borderTop: '1px solid var(--line)', padding: '10px 0', display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
              <span>
                {b.partners?.partner_code} {b.partners?.name} · {t.balanceOf(originNo[b.balance_of] || '')} · <strong>{T.yen(yen(b.total_yen))}</strong>
              </span>
              <Link href={`/portal/invoices/${b.id}`} target="_blank">
                {t.preview}
              </Link>
              <form action={publishBalanceAction}>
                <input type="hidden" name="id" value={b.id} />
                <ConfirmButton className="btn btn-primary" message={t.balancePublishConfirm}>
                  {t.balancePublish}
                </ConfirmButton>
              </form>
              <form action={discardBalanceAction}>
                <input type="hidden" name="id" value={b.id} />
                <ConfirmButton className="btn btn-line" message={t.balanceDiscardConfirm}>
                  {t.balanceDiscard}
                </ConfirmButton>
              </form>
            </div>
          ))}
        </div>
      )}

      <ScrollToHash token={`${sp?.paid || ''}${sp?.perr || ''}${sp?.unpaid || ''}`} />
      <div id="issued" className="card table-wrap" style={{ scrollMarginTop: 90 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 'var(--space-md)' }}>
          <h2 style={{ marginTop: 0 }}>{t.recentTitle}</h2>
          <Link className="chip" href={unpaidOnly ? '/admin/billing#issued' : '/admin/billing?unpaid=1#issued'}>
            {unpaidOnly ? t.showAll : t.unpaidOnly}
          </Link>
        </div>
        {!unpaidOnly && <YearPicker years={years} year={year} lang={lang} href={(y) => (y === thisYear ? '/admin/billing#issued' : `/admin/billing?year=${y}#issued`)} />}
        {sp?.paid && <p className="ok small" style={{ marginTop: 0 }}>{t.paidDone(sp.paid)}</p>}
        {sp?.settled && <p className="ok small" style={{ marginTop: 0 }}>{t.settledDone(sp.settled)}</p>}
        {sp?.perr && <p className="alert is-error small" role="alert" style={{ marginTop: 0 }}>{friendlyError(sp.perr)}</p>}
        {issued.length === 0 ? (
          <p className="small muted">{t.noRecent}</p>
        ) : (
          <SortableTable initial={0}>
            <table className="adm-table">
              <thead>
                <tr>
                  {t.recentTh.map((h, i) => (
                    <th key={h} scope="col" className={i === 1 ? 'right nowrap' : undefined}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {issued.map((i) => (
                  <tr key={i.id}>
                    <td className="num nowrap c-a" data-label={t.recentTh[0]}>
                      <Link href={`/portal/invoices/${i.id}`}>{i.invoice_no}</Link>
                    </td>
                    <td className="right num nowrap" data-label={t.recentTh[1]}>{T.yen(yen(i.total_yen))}</td>
                    <td className={`c-s${i.excess > 0 || i.status === 'published' ? ' warn' : i.status === 'paid' ? ' ok' : ''}`} data-label={t.recentTh[2]}>
                      {i.status === 'published' && i.due_on < today && <span className="pd-pill is-overdue">{Q.overdue}</span>}
                      {i.status === 'published' ? (
                        // Unpaid or partly paid: confirm a transfer here; when partly paid, settle the shortfall.
                        <details className="pay-inline">
                          <summary title={i.partial ? t.partial(T.yen(yen(i.rest))) : undefined}>{i.partial ? t.partialShort : O.billing.invStatus[i.status]}</summary>
                          <form action={confirmPaymentInline} className="pay-inline-form">
                            <input type="hidden" name="invoice" value={i.id} />
                            <input type="hidden" name="unpaid" value={unpaidOnly ? '1' : ''} />
                            <label>
                              {A.paidOn}
                              <input name="paid_on" type="date" required max={today} defaultValue={today} />
                            </label>
                            <label>
                              {A.amount}
                              <input name="amount" type="number" min="1" required defaultValue={i.rest} />
                            </label>
                            <PaySubmitButton rest={i.rest}>{A.confirmPay}</PaySubmitButton>
                          </form>
                          {i.partial && (
                            <form action={settleShortfallAction} className="pay-inline-form settle">
                              <input type="hidden" name="invoice" value={i.id} />
                              <input type="hidden" name="unpaid" value={unpaidOnly ? '1' : ''} />
                              <p className="small" style={{ margin: 0, width: '100%' }}>
                                {t.shortfallHint(T.yen(yen(i.rest)))}
                              </p>
                              <label style={{ flex: '1 1 100%' }}>
                                {t.note}
                                <input name="note" type="text" maxLength={300} style={{ width: '100%' }} />
                              </label>
                              <ConfirmButton className="btn btn-line" name="mode" value="invoice" message={t.confirmInvoice}>
                                {t.modeInvoice}
                              </ConfirmButton>
                              <ConfirmButton className="btn btn-line" name="mode" value="carry" message={t.confirmCarry}>
                                {t.modeCarry}
                              </ConfirmButton>
                              <ConfirmButton className="btn btn-line" name="mode" value="write_off" message={t.confirmWriteOff} require="note" requireMsg={t.writeOffNoteMissing}>
                                {t.modeWriteOff}
                              </ConfirmButton>
                            </form>
                          )}
                        </details>
                      ) : i.excess > 0 ? (
                        // Overpaid: record the refund made outside the site, or deduct it from next month's invoice.
                        <details className="pay-inline">
                          <summary title={t.excess(T.yen(yen(i.excess)))}>{t.excessShort}</summary>
                          <form action={settleExcessAction} className="pay-inline-form settle">
                            <input type="hidden" name="invoice" value={i.id} />
                            <input type="hidden" name="unpaid" value={unpaidOnly ? '1' : ''} />
                            <label>
                              {t.refundedOn}
                              <input name="refunded_on" type="date" max={today} defaultValue={today} />
                            </label>
                            <label>
                              {t.refundAmount}
                              <input name="amount" type="number" min="1" max={i.excess} defaultValue={i.excess} />
                            </label>
                            <label>
                              {t.refundFee}
                              <input name="fee" type="number" min="0" defaultValue={0} />
                            </label>
                            <p className="small muted" style={{ margin: 0, width: '100%' }}>
                              {t.refundRule(T.yen(yen(i.excess)))}
                            </p>
                            <label style={{ flex: '1 1 100%' }}>
                              {t.note}
                              <input name="note" type="text" maxLength={300} style={{ width: '100%' }} />
                            </label>
                            <ConfirmButton className="btn btn-line" name="mode" value="refund" message={t.confirmRefund}>
                              {t.modeRefund}
                            </ConfirmButton>
                            <ConfirmButton className="btn btn-line" name="mode" value="offset" message={t.confirmOffset}>
                              {t.modeOffset}
                            </ConfirmButton>
                          </form>
                        </details>
                      ) : (
                        O.billing.invStatus[i.status]
                      )}
                    </td>
                    {/* How a payment difference was settled, in its own column so the status stays on one line (owner, 2026-11-16).
                        Column order (owner, 2026-11-16): 請求書番号 | ご請求額 | 状態 | 差額の処理 | 提携店舗 | 対象月 | 発行日 | お支払期限 */}
                    {/* Compact: (¥75,400) / PKY-PS-202612-000009 — brackets = shortfall; the full sentence and the note show on hover */}
                    <td
                      data-label={t.recentTh[3]}
                      className="small muted num"
                      style={{ whiteSpace: 'nowrap' }}
                      title={
                        i.settlement
                          ? `${t.settled[i.settlement](T.yen(yen(i.settled_yen || 0)), noById[i.settled_ref] || t.draftWord)}${i.settled_note ? `（${i.settled_note}）` : ''}`
                          : undefined
                      }
                    >
                      {i.settlement &&
                        (() => {
                          // Two lines, no "/" (owner, 2026-11-16): "(¥75,400)" then "PKY-PS-202612-000009", so the column is half as wide
                          const [a, b] = t.settledShort[i.settlement](T.yen(yen(i.settled_yen || 0)), noById[i.settled_ref] || t.draftWord).split(' / ');
                          return (
                            <>
                              {a}
                              <br />
                              {b}
                            </>
                          );
                        })()}
                    </td>
                    <td className="shop" data-label={t.recentTh[4]}>
                      {i.partners?.partner_code} {i.partners?.name}
                    </td>
                    <td className="num nowrap" data-label={t.recentTh[5]}>{i.kind === 'balance' ? t.balanceKind : i.period_month?.slice(0, 7)}</td>
                    <td className="num nowrap" data-label={t.recentTh[6]}>{i.issued_on}</td>
                    <td className={`num nowrap${i.status === 'published' && i.due_on < today ? ' is-late' : ''}`} data-label={t.recentTh[7]}>{i.due_on}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </SortableTable>
        )}
      </div>

    </section>
  );
}
