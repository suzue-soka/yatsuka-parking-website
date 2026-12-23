import Link from 'next/link';
import SortableTable from '@/components/SortableTable';
import { requireAdmin } from '@/lib/admin-guard';
import PageTitle from '@/components/portal/PageTitle';
import SubmitButton from '@/components/SubmitButton';
import SpaceFileForm from './SpaceFileForm';
import CustomerListForm from './CustomerListForm';
import { applyCount, setCarKana, setApprovalMode, approveRequest, sendPdFaultMail, discardPdFaultMail, setPdMailMode } from './actions';
import TableSearch from '@/components/admin/TableSearch';
import { plainError } from '@/lib/content/admin-ask';
import { getAppLang } from '@/lib/app-lang';
import { parkDirectText } from '@/lib/content/parkdirect';
import { monthlyListsText } from '@/lib/content/monthly-lists';
import { summarize, plateText } from '@/lib/monthly-cars';
import { flagContext, requestFlags, isClean, monitorRow, missingFields, MONITOR_REQUIRED } from '@/lib/monthly-requests';
import HelpTitle from '@/components/HelpTitle';
import { createAdminClient } from '@/lib/supabase/admin';

export async function generateMetadata() {
  return { title: parkDirectText(await getAppLang()).title, robots: { index: false, follow: false } };
}
export const dynamic = 'force-dynamic';

const num = { whiteSpace: 'nowrap' };
const jst = (iso) => new Date(iso).toLocaleString('sv-SE', { timeZone: 'Asia/Tokyo' }).slice(0, 16).replaceAll('-', '/');
const day = (iso) => (iso ? iso.replaceAll('-', '/') : '');
const jstDay = (iso) => jst(iso).slice(0, 10);
const TABS = ['new', 'incomplete', 'cancel', 'active'];
const MONITOR_SOURCES = ['parkdirect', 'times', 'sze'];

// Admin: monthly contracts as 4 lists (owner, 2026-12-21). 1 new applications (every source passes here),
// 2 incomplete Park Direct data, 3 cancellations (information only), 4 active contracts = the Control Monitor
// upload list (Park Direct + Times + 鈴江's own car). No row buttons: 鈴江 never cancels a contract.
export default async function MonthlyPage({ searchParams }) {
  const { supabase } = await requireAdmin();
  const lang = await getAppLang();
  const t = parkDirectText(lang);
  const L = t.list;
  const M = monthlyListsText(lang);
  const sp = await searchParams;
  const tab = TABS.includes(sp?.tab) ? sp.tab : 'new';

  const [{ data: cars, error }, { data: occ }, { data: notices }, { data: requests }, { data: settings }, ctx] = await Promise.all([
    supabase.from('monthly_cars').select('*').order('id'),
    supabase.from('parking_occupancy').select('monthly_contracts').eq('id', 1).maybeSingle(),
    supabase.from('parkdirect_notices').select('id, kind, space_no, date_text, received_at, synced_at, sync_detail').order('received_at', { ascending: false }).limit(10),
    supabase.from('monthly_requests').select('*').in('state', ['open', 'queued', 'sent']).order('created_at'),
    supabase.from('monthly_settings').select('approval_mode, mode_changed_at, mode_changed_by').eq('id', 1).maybeSingle(),
    flagContext(supabase),
  ]);
  // Daily Park Direct check (owner, 2026-12-23). Read apart, so the page still works before its migration runs.
  const [{ data: pdSet }, { data: runs }, { data: faults }, { data: mails }] = await Promise.all([
    supabase.from('monthly_settings').select('pd_mail_mode').eq('id', 1).maybeSingle(),
    supabase.from('parkdirect_runs').select('*').order('created_at', { ascending: false }).limit(1),
    supabase.from('parkdirect_faults').select('*').is('resolved_at', null).order('first_seen'),
    supabase.from('parkdirect_fault_mails').select('*').in('state', ['draft', 'sent']).order('created_at', { ascending: false }).limit(6),
  ]);
  const lastRun = runs?.[0] || null;
  const draft = (mails || []).find((m) => m.state === 'draft') || null;
  const sentMails = (mails || []).filter((m) => m.state === 'sent').slice(0, 5);
  const pdAuto = pdSet?.pd_mail_mode === 'auto';
  const panel = occ?.monthly_contracts ?? null;
  const N = t.notices;
  const list = cars || [];
  const s = summarize(list);
  const accounts = ctx.accounts;

  let changedBy = '';
  if (settings?.mode_changed_by) {
    const { data: u } = await createAdminClient().auth.admin.getUserById(settings.mode_changed_by);
    changedBy = u?.user?.email || '';
  }
  const auto = settings?.approval_mode === 'auto';
  const modeName = auto ? M.mode.auto : M.mode.manual;

  // List 1: open requests with their flags, then approved Park Direct ones waiting for the PC or the contract.
  const reqRows = (requests || []).map((r) => ({ r, flags: r.state === 'open' ? requestFlags(r, ctx) : [] }));
  // List 2: active Park Direct contracts missing a Control Monitor field, or with a guessed reading.
  const pdActive = list.filter((c) => c.source === 'parkdirect' && c.status === 'active');
  const incomplete = pdActive
    .map((c) => ({ c, missing: missingFields(c) }))
    .filter((x) => x.missing.length || (x.c.customer_kana && x.c.kana_auto));
  // List 3: Park Direct contracts with a cancellation date, newest first.
  const cancels = list
    .filter((c) => c.source === 'parkdirect' && (c.status === 'cancelled' || c.cancel_date))
    .sort((a, b) => String(b.cancel_date || '').localeCompare(String(a.cancel_date || '')));
  // List 4: the Control Monitor list.
  const active = list.filter((c) => c.status === 'active' && MONITOR_SOURCES.includes(c.source)).sort((a, b) => (a.pass_no ?? 1e9) - (b.pass_no ?? 1e9));
  // Control Monitor list, Park Direct rows with an open item (owner, 2026-12-23): red = the day it went into the
  // email waiting for the button; yellow = the day the email asking it was last sent.
  const askDate = new Map();
  for (const f of faults || []) {
    const cur = askDate.get(f.external_ref);
    if (draft && f.draft_mail_id === draft.id) {
      if (!cur?.red || f.drafted_at > cur.at) askDate.set(f.external_ref, { red: true, at: f.drafted_at });
    } else if (!cur?.red && (f.reminded_at || f.asked_at)) {
      const at = f.reminded_at || f.asked_at;
      if (!cur || at > cur.at) askDate.set(f.external_ref, { red: false, at });
    }
  }
  const counts = { new: reqRows.length, incomplete: incomplete.length, cancel: cancels.length, active: active.length };

  const flagText = (f) => {
    const v = M.req.flags[f.code];
    const names = (f.fields || []).map((k) => M.field[k]).join('、');
    return typeof v === 'function' ? v(names) : v;
  };
  const sizeCell = (r) => (
    <>
      {r.length_mm || r.width_mm ? <span style={num}>{`${r.length_mm ?? '—'} × ${r.width_mm ?? '—'} mm`}</span> : null}
      {r.pd_fit && <div className="small">{M.req.pdFit(r.pd_fit)}</div>}
      <div className="small muted">{M.req.notChecked}</div>
    </>
  );

  return (
    <section className="wrap section app-page pd-page svc-monthly">
      <PageTitle title={t.title} />

      {sp?.ok === 'applied' && <p className="ok">{L.applied(Number(sp.n) || 0)}</p>}
      {sp?.ok === 'kana' && <p className="ok">{L.kanaSaved}</p>}
      {sp?.ok === 'approved' && <p className="ok">{M.req.approved}</p>}
      {sp?.ok === 'mode' && <p className="ok">{M.mode.saved}</p>}
      {M.done[sp?.ok] && <p className="ok">{M.done[sp.ok]}</p>}
      {M.errs[sp?.err] && <p className="alert is-error" role="alert">{M.errs[sp.err]}</p>}
      {sp?.err === 'kana' && <p className="alert is-error" role="alert">{L.kanaBad}</p>}
      {sp?.err === 'flagged' && <p className="alert is-error" role="alert">{M.req.errFlagged}</p>}
      {sp?.err === 'request' && <p className="alert is-error" role="alert">{M.req.errRequest}</p>}
      {sp?.err && !['kana', 'flagged', 'request'].includes(sp.err) && !M.errs[sp.err] && <p className="alert is-error" role="alert">{plainError(lang, sp.err)}</p>}

      <div className="card">
        <h2 style={{ marginTop: 0 }}>{L.title}</h2>
        <p className="small muted" style={{ marginTop: 0 }}>{L.formula}</p>
        {error ? (
          <p className="alert is-error" role="alert">{L.notReady}</p>
        ) : (
          <>
            <div className="grid compact" style={{ marginBottom: 'var(--space-lg)' }}>
              {[
                [L.parkdirect, s.activeParkDirect],
                [L.suzue, s.activeSuzue],
                [L.activeTotal, s.active],
              ].map(([label, n]) => (
                <div key={label} className="card stat">
                  <span className="small muted">{label}</span>
                  <span className="value" style={num}>{L.cars(n)}</span>
                </div>
              ))}
            </div>
            <p className="small" style={{ marginTop: 0 }}>{L.otherCounts(0, s.cancelled)}</p>
            <p style={{ marginBottom: 'var(--space-md)' }}>{panel == null ? L.panelNone : L.panelNow(panel)}</p>
            {list.length === 0 ? (
              <p className="small muted" style={{ marginBottom: 0 }}>{L.empty}</p>
            ) : panel === s.active ? (
              <p className="small muted">{L.panelSame}</p>
            ) : (
              <form action={applyCount}>
                <SubmitButton>{L.apply(s.active)}</SubmitButton>
              </form>
            )}
          </>
        )}
      </div>

      {/* Loading and Park Direct mail come before the long lists (owner, 2026-12-21, audit item 1) */}
      <div className="mc-tools">
        <div className="card">
          <HelpTitle help={N.intro} style={{ marginTop: 0 }}>{N.title}</HelpTitle>
          {!notices?.length ? (
            <p className="small muted" style={{ marginBottom: 0 }}>{N.none}</p>
          ) : (
            <div className="table-wrap">
              <SortableTable><table className="adm-table">
                <thead>
                  <tr>
                    {N.th.map((h) => (
                      <th key={h}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {notices.map((n) => (
                    <tr key={n.id}>
                      <td className="c-a" style={num} data-label={N.th[0]}>{jst(n.received_at)}</td>
                      <td className="c-s" data-label={N.th[1]}>{N.kind[n.kind]}</td>
                      <td style={num} data-label={N.th[2]}>{n.space_no || ''}</td>
                      <td style={num} data-label={N.th[3]}>{n.date_text || ''}</td>
                      <td data-label={N.th[4]}>{n.synced_at ? N.synced(jst(n.synced_at)) : <span className="warn">{n.sync_detail?.error ? N.failed : N.pending}</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table></SortableTable>
            </div>
          )}
        </div>

        <CustomerListForm />
        <SpaceFileForm />
        <div className="card">
          <HelpTitle help={t.plates} style={{ margin: 0 }}>{t.platesTitle}</HelpTitle>
        </div>
      </div>

      <nav className="pd-tabs mc-tabs" aria-label={L.listTitle}>
        {TABS.map((k) => (
          <Link key={k} href={`/admin/monthly?tab=${k}`} className={k === tab ? 'is-current' : undefined} aria-current={k === tab ? 'page' : undefined}>
            {M.tabs[k]} <span className="mc-count">{counts[k]}</span>
          </Link>
        ))}
        <Link href="/admin/monthly/fleet" className="mc-fleet-link">{M.fleetLink}</Link>
      </nav>

      {tab === 'new' && (
        <div className="card">
          <HelpTitle help={M.req.help} style={{ marginTop: 0 }}>{M.req.title}</HelpTitle>
          <div className="mc-mode">
            <HelpTitle as="h3" help={M.mode.help} style={{ margin: 0 }}>{M.mode.title}</HelpTitle>
            <p style={{ margin: 0 }}>
              <strong>{settings?.mode_changed_at ? M.mode.changed(modeName, changedBy, jst(settings.mode_changed_at)) : M.mode.never}</strong>
            </p>
            <form action={setApprovalMode}>
              <input type="hidden" name="mode" value={auto ? 'manual' : 'auto'} />
              <SubmitButton className="btn btn-line" confirm={auto ? undefined : M.mode.switchTo(M.mode.auto)}>
                {M.mode.switchTo(auto ? M.mode.manual : M.mode.auto)}
              </SubmitButton>
            </form>
          </div>
          {reqRows.length === 0 ? (
            <p className="pd-empty">{M.req.none}</p>
          ) : (
            <div className="table-wrap">
              <SortableTable><table className="adm-table mc-req">
                <thead>
                  <tr>
                    {M.req.th.map((h) => (
                      <th key={h}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {reqRows.map(({ r, flags }) => {
                    const clean = isClean(flags);
                    return (
                      <tr key={r.id}>
                        <td style={num} data-label={M.req.th[0]}>
                          {M.source[r.source]}
                          <div className="small muted">{M.req.kind[r.kind]}</div>
                        </td>
                        <td style={num} data-label={M.req.th[1]}>{jst(r.created_at)}</td>
                        <td className="c-a" data-label={M.req.th[2]}>
                          {r.customer_name}
                          <div className="small muted">{r.customer_kana || ''}</div>
                          {r.pd_status && <div className="small">{r.pd_status}</div>}
                        </td>
                        <td style={num} data-label={M.req.th[3]}>
                          {r.space_no ? M.req.space(r.space_no) : ''}
                        </td>
                        <td data-label={M.req.th[4]}>
                          <span style={num}>{plateText(r)}</span>
                          {r.vehicle && <div className="small muted">{r.vehicle}</div>}
                        </td>
                        <td data-label={M.req.th[5]}>{sizeCell(r)}</td>
                        <td data-label={M.req.th[6]}>
                          {r.state === 'open' ? (
                            flags.length === 0 ? (
                              <span className="pd-pill is-paid">{M.req.ok}</span>
                            ) : (
                              <ul className="mc-flags">
                                {flags.map((f) => (
                                  <li key={f.code} className={f.red ? 'is-red' : 'is-note'}>{flagText(f)}</li>
                                ))}
                              </ul>
                            )
                          ) : null}
                        </td>
                        <td className="c-x" data-label={M.req.th[7]}>
                          {r.state === 'queued' ? (
                            <span className="pd-pill is-unpaid">{M.req.queued}</span>
                          ) : r.state === 'sent' ? (
                            <span className="small">{M.req.sent(jst(r.sent_at || r.updated_at))}</span>
                          ) : clean && !auto ? (
                            <form action={approveRequest}>
                              <input type="hidden" name="id" value={r.id} />
                              <SubmitButton>{M.req.approve}</SubmitButton>
                            </form>
                          ) : null}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table></SortableTable>
            </div>
          )}
        </div>
      )}

      {tab === 'incomplete' && (
        <div className="card">
          <HelpTitle help={M.daily.help} style={{ marginTop: 0 }}>{M.daily.title}</HelpTitle>
          {!lastRun ? (
            <p>{M.daily.never}</p>
          ) : (
            <>
              <p style={{ marginBottom: 'var(--space-sm)' }}>
                {M.daily.last(`${jst(lastRun.created_at)}（${M.daily.kind[lastRun.kind] || lastRun.kind}）`)}
              </p>
              {lastRun.ok ? (
                <p className="ok" style={{ marginTop: 0 }}>{M.daily.ok(lastRun.read_total ?? '—')}</p>
              ) : (
                <p className="alert is-error" role="alert">{M.daily.failed(lastRun.stage || '—', lastRun.error || '')}</p>
              )}
              {lastRun.ok && lastRun.detail && (
                <details>
                  <summary>{M.daily.diffTitle}</summary>
                  <ul className="small">
                    {lastRun.detail.added?.length > 0 && <li>{M.daily.diff.added(lastRun.detail.added.map((x) => x.space).join('、'))}</li>}
                    {lastRun.detail.updated?.length > 0 && (
                      <li>{M.daily.diff.updated(lastRun.detail.updated.map((x) => `${M.inc.th[0]} ${x.space}（${x.fields.join("・")}）`).join('、'))}</li>
                    )}
                    {['onListNoData', 'inFileNotOnList', 'storedNotOnList'].map((k) =>
                      lastRun.detail[k]?.length ? <li key={k} className="warn">{M.daily.diff[k](lastRun.detail[k].join('、'))}</li> : null
                    )}
                    <li>{M.daily.diff.faults(lastRun.detail.faults?.length ?? 0)}</li>
                    {!lastRun.detail.added?.length && !lastRun.detail.updated?.length && <li>{M.daily.diff.nothing}</li>}
                  </ul>
                </details>
              )}
            </>
          )}
        </div>
      )}

      {tab === 'incomplete' && (
        <div className="card">
          <HelpTitle help={M.pdMail.help} style={{ marginTop: 0 }}>{M.pdMail.title}</HelpTitle>
          <div className="mc-mode">
            <h3 style={{ margin: 0 }}>{M.pdMail.mode.title}</h3>
            <p style={{ margin: 0 }}>
              <strong>{M.pdMail.mode.now(pdAuto ? M.pdMail.mode.auto : M.pdMail.mode.manual)}</strong>
            </p>
            <form action={setPdMailMode}>
              <input type="hidden" name="mode" value={pdAuto ? 'manual' : 'auto'} />
              <SubmitButton className="btn btn-line" confirm={pdAuto ? undefined : M.pdMail.mode.switchTo(M.pdMail.mode.auto)}>
                {M.pdMail.mode.switchTo(pdAuto ? M.pdMail.mode.manual : M.pdMail.mode.auto)}
              </SubmitButton>
            </form>
          </div>
          {!draft ? (
            <p className="pd-empty">{M.pdMail.none}</p>
          ) : (
            <div className="mc-mail">
              <p className="small" style={{ margin: 0 }}>
                {M.pdMail.to}：<span style={num}>{draft.to_address}</span>
                {draft.cc_address && <>　{M.pdMail.cc}：<span style={num}>{draft.cc_address}</span></>}
              </p>
              <p style={{ margin: 'var(--space-sm) 0' }}>
                {M.pdMail.subject}：<strong>{draft.subject}</strong>
              </p>
              <pre lang="ja" style={{ whiteSpace: 'pre-wrap', fontFamily: 'inherit', margin: 0 }}>{draft.body}</pre>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-sm)', marginTop: 'var(--space-md)' }}>
                <form action={sendPdFaultMail}>
                  <input type="hidden" name="id" value={draft.id} />
                  <SubmitButton confirm={M.pdMail.sendConfirm}>{M.pdMail.send}</SubmitButton>
                </form>
                <form action={discardPdFaultMail}>
                  <input type="hidden" name="id" value={draft.id} />
                  <SubmitButton className="btn btn-line">{M.pdMail.discard}</SubmitButton>
                </form>
              </div>
            </div>
          )}
          {faults?.length > 0 && (
            <>
              <h3>{M.pdMail.faultsTitle}</h3>
              <div className="table-wrap">
                <SortableTable><table className="adm-table">
                  <thead>
                    <tr>
                      {M.pdMail.faultsTh.map((h) => (
                        <th key={h}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {faults.map((f) => (
                      <tr key={f.id}>
                        <td style={num} data-label={M.pdMail.faultsTh[0]}>{f.space_no || ''}</td>
                        <td data-label={M.pdMail.faultsTh[1]}>{M.pdMail.field[f.field] || f.field}</td>
                        <td data-label={M.pdMail.faultsTh[2]}><span className="warn">{M.pdMail.problem[f.problem]}</span></td>
                        <td style={num} data-label={M.pdMail.faultsTh[3]}>{jst(f.first_seen)}</td>
                        <td data-label={M.pdMail.faultsTh[4]}>
                          {f.reminded_at ? M.pdMail.reminded(jst(f.reminded_at)) : f.asked_at ? M.pdMail.asked(jst(f.asked_at)) : M.pdMail.notAsked}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table></SortableTable>
              </div>
            </>
          )}
          {sentMails.length > 0 && (
            <details>
              <summary>{M.pdMail.sent}</summary>
              {sentMails.map((m) => (
                <div key={m.id} className="small" style={{ marginTop: 'var(--space-sm)' }}>
                  <strong>{M.pdMail.sentAt(jst(m.sent_at))}</strong>
                  <pre lang="ja" style={{ whiteSpace: 'pre-wrap', fontFamily: 'inherit', margin: 0 }}>{m.body}</pre>
                </div>
              ))}
            </details>
          )}
        </div>
      )}

      {tab === 'incomplete' && (
        <div className="card">
          <HelpTitle help={M.inc.help} style={{ marginTop: 0 }}>{M.inc.title}</HelpTitle>
          {incomplete.length === 0 ? (
            <p className="pd-empty">{M.inc.none}</p>
          ) : (
            <>
              <div className="table-wrap">
                <SortableTable><table className="adm-table">
                  <thead>
                    <tr>
                      {M.inc.th.map((h) => (
                        <th key={h}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {incomplete.map(({ c, missing }) => (
                      <tr key={c.id}>
                        <td style={num} data-label={M.inc.th[0]}>{c.space_no || ''}</td>
                        <td className="c-a" data-label={M.inc.th[1]}>
                          {c.customer_name}
                          <div className="small muted">
                            {c.customer_kana || L.kanaNone}
                            {c.customer_kana && c.kana_auto && <span className="warn">（{M.inc.kanaAuto}）</span>}
                          </div>
                          <details className="small">
                            <summary>{L.kanaEdit}</summary>
                            <form action={setCarKana} style={{ display: 'flex', gap: 6, marginTop: 'var(--space-sm)' }}>
                              <input type="hidden" name="id" value={c.id} />
                              <input name="kana" defaultValue={c.customer_kana || ''} aria-label={L.kanaEdit} lang="ja" style={{ minWidth: 0 }} />
                              <SubmitButton className="btn btn-line">{L.kanaSave}</SubmitButton>
                            </form>
                          </details>
                        </td>
                        <td style={num} data-label={M.inc.th[2]}>{plateText(c)}</td>
                        <td data-label={M.inc.th[3]}>
                          <span className="warn">{missing.length ? missing.map((k) => M.monitorField[k]).join('、') : M.monitorField.kana}</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table></SortableTable>
              </div>
            </>
          )}
        </div>
      )}

      {tab === 'cancel' && (
        <div className="card">
          <HelpTitle help={M.can.help} style={{ marginTop: 0 }}>{M.can.title}</HelpTitle>
          {cancels.length === 0 ? (
            <p className="pd-empty">{M.can.none}</p>
          ) : (
            <div className="table-wrap">
              <SortableTable><table className="adm-table">
                <thead>
                  <tr>
                    {M.can.th.map((h) => (
                      <th key={h}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {cancels.map((c) => (
                    <tr key={c.id} className={c.status === 'cancelled' ? 'is-ended' : undefined}>
                      <td style={num} data-label={M.can.th[0]}>{c.space_no || ''}</td>
                      <td className="c-a" data-label={M.can.th[1]}>{c.customer_name}</td>
                      <td style={num} data-label={M.can.th[2]}>{plateText(c)}</td>
                      <td style={num} data-label={M.can.th[3]}>{day(c.cancel_date)}</td>
                      <td data-label={M.can.th[4]}>{c.status === 'cancelled' ? M.can.status.cancelled : M.can.status.active(day(c.cancel_date))}</td>
                    </tr>
                  ))}
                </tbody>
              </table></SortableTable>
            </div>
          )}
        </div>
      )}

      {tab === 'active' && (
        <div className="card">
          <HelpTitle help={M.act.help} style={{ marginTop: 0 }}>{M.act.title}</HelpTitle>
          {active.length === 0 ? (
            <p className="pd-empty">{M.act.none}</p>
          ) : (
            <TableSearch count={active.length}>
              <div className="table-wrap">
                <SortableTable><table className="adm-table mc-monitor">
                  <thead>
                    <tr>
                      {M.act.th.map((h, i) => (
                        <th key={i}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {active.map((c) => {
                      const row = monitorRow(c, accounts.get(c.fleet_account_id));
                      const cells = [row.name, row.kana, row.passNo, row.passType, row.start, row.end, row.postal, row.address1, row.address2, row.phone, row.contractCode, row.division, row.office, row.cls, row.plateKana, row.number];
                      const keys = ['name', 'kana', 'passNo', null, 'start', 'end', null, null, null, null, 'contractCode', null, 'office', 'cls', 'plateKana', 'number'];
                      const lacks = MONITOR_REQUIRED.some((k) => row[k] === '' || row[k] === null);
                      const ask = c.source === 'parkdirect' ? askDate.get(c.external_ref) : null;
                      return (
                        <tr key={c.id}>
                          {cells.map((v, i) => (
                            <td key={i} data-label={M.act.th[i]} style={i === 0 || i === 7 ? undefined : num} className={keys[i] && v === '' ? 'mc-gap' : undefined}>
                              {v === '' && keys[i] ? '—' : v}
                            </td>
                          ))}
                          <td data-label="">
                            {c.monitor_pending && <span className="pd-pill is-unpaid">{M.act.pending}</span>}
                            {ask ? (
                              <span className={`pd-pill ${ask.red ? 'is-overdue' : 'is-unpaid'}`}>{ask.red ? M.act.drafted(jstDay(ask.at)) : M.act.asked(jstDay(ask.at))}</span>
                            ) : (
                              lacks && <span className="pd-pill is-overdue">{M.act.missing}</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table></SortableTable>
              </div>
            </TableSearch>
          )}
        </div>
      )}
    </section>
  );
}
