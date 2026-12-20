import { requireAdmin } from '@/lib/admin-guard';
import PageTitle from '@/components/portal/PageTitle';
import SubmitButton from '@/components/SubmitButton';
import SpaceFileForm from './SpaceFileForm';
import CustomerListForm from './CustomerListForm';
import { setCarStatus, applyCount, setCarKana } from './actions';
import CarFilter from './CarFilter';
import { askText, plainError } from '@/lib/content/admin-ask';
import { getAppLang } from '@/lib/app-lang';
import { parkDirectText } from '@/lib/content/parkdirect';
import { summarize, plateText, plateKey } from '@/lib/monthly-cars';

export async function generateMetadata() {
  return { title: parkDirectText(await getAppLang()).title, robots: { index: false, follow: false } };
}
export const dynamic = 'force-dynamic';

const num = { whiteSpace: 'nowrap' };
const jst = (iso) => new Date(iso).toLocaleString('sv-SE', { timeZone: 'Asia/Tokyo' }).slice(0, 16).replaceAll('-', '/');

// Admin: monthly contract cars (owner, 2026-12-01). Park Direct's contracts and 鈴江's own monthly
// customers in one list; active monthly contracts = active Park Direct cars + active 鈴江 cars.
export default async function MonthlyPage({ searchParams }) {
  const { supabase, claims } = await requireAdmin();
  const lang = await getAppLang();
  const t = parkDirectText(lang);
  const L = t.list;
  const Q = askText(lang);
  const sp = await searchParams;

  const { data: cars, error } = await supabase
    .from('monthly_cars')
    .select('id, source, status, customer_name, customer_kana, kana_auto, moved_from, space_no, vehicle, plate_office, plate_class, plate_kana, plate_number, start_date, note')
    .order('source')
    .order('id');
  const { data: occ } = await supabase.from('parking_occupancy').select('monthly_contracts').eq('id', 1).maybeSingle();
  const panel = occ?.monthly_contracts ?? null;
  const { data: notices } = await supabase
    .from('parkdirect_notices')
    .select('id, kind, space_no, date_text, received_at, synced_at, sync_detail')
    .order('received_at', { ascending: false })
    .limit(10);
  const N = t.notices;
  const list = cars || [];
  const s = summarize(list);
  // Park Direct's list is what goes to Amano's Control monitor (owner, 2026-12-20): without a whole plate
  // a car is not a monthly car there. Only the plate is flagged.
  const noMonitor = new Set(list.filter((c) => c.source === 'parkdirect' && c.status === 'active' && !plateKey(c)).map((c) => c.id));
  const noteValue = (c, key) => new RegExp(`${key}:(.+)`).exec(c.note || '')?.[1] || null;

  const statusButton = (c, status, label) => (
    <form action={setCarStatus} style={{ display: 'inline-block', margin: '0 6px 6px 0' }}>
      <input type="hidden" name="id" value={c.id} />
      <input type="hidden" name="source" value={c.source} />
      <input type="hidden" name="status" value={status} />
      <SubmitButton
        className={status === 'cancelled' ? 'btn btn-danger' : 'btn btn-line'}
        confirm={status === 'moved' ? Q.carMoved(c.customer_name || '') : status === 'cancelled' ? Q.carCancelled(c.customer_name || '') : undefined}
      >
        {label}
      </SubmitButton>
    </form>
  );

  return (
    <section className="wrap section app-page pd-page svc-monthly">
      <PageTitle title={t.title} />

      {sp?.ok === 'release' && <p className="alert" role="alert">{L.release}</p>}
      {sp?.ok === 'status' && <p className="ok">{L.statusSaved}</p>}
      {sp?.ok === 'applied' && <p className="ok">{L.applied(Number(sp.n) || 0)}</p>}
      {sp?.ok === 'kana' && <p className="ok">{L.kanaSaved}</p>}
      {sp?.err === 'kana' && <p className="alert" role="alert">{L.kanaBad}</p>}
      {sp?.err && sp.err !== 'kana' && <p className="alert" role="alert">{plainError(lang, sp.err)}</p>}

      <div className="card" style={{ marginBottom: 16 }}>
        <h2 style={{ marginTop: 0, fontSize: 20 }}>{L.title}</h2>
        <p className="small muted" style={{ marginTop: 0 }}>{L.formula}</p>
        {error ? (
          <p className="alert" role="alert">{L.notReady}</p>
        ) : (
          <>
            <div className="grid compact" style={{ marginBottom: 12 }}>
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
            <p className="small" style={{ marginTop: 0 }}>{L.otherCounts(s.moved, s.cancelled)}</p>
            {s.duplicateIds.size > 0 && <p className="alert" role="alert">{L.duplicate}</p>}
            {noMonitor.size > 0 && <p className="alert" role="alert">{L.noMonitorList(noMonitor.size)}</p>}

            <p style={{ marginBottom: 8 }}>{panel == null ? L.panelNone : L.panelNow(panel)}</p>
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

      {/* Loading and Park Direct mail come before the long list of cars (owner, 2026-12-21, audit item 1) */}
      <div className="mc-tools">
        <div className="card">
          <h2 style={{ marginTop: 0, fontSize: 18 }}>{N.title}</h2>
          <p className="small muted">{N.intro}</p>
          {!notices?.length ? (
            <p className="small muted" style={{ marginBottom: 0 }}>{N.none}</p>
          ) : (
            <div className="table-wrap">
              <table className="adm-table">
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
              </table>
            </div>
          )}
        </div>

        <CustomerListForm />
        <SpaceFileForm />
        <div className="card">
          <h2 style={{ marginTop: 0, fontSize: 18 }}>{t.platesTitle}</h2>
          <p className="small" style={{ marginBottom: 0 }}>{t.plates}</p>
        </div>
      </div>

      {!error && list.length > 0 && (
        <div className="card" style={{ marginTop: 16 }}>
          <h2 style={{ marginTop: 0, fontSize: 20 }}>{L.listTitle}</h2>
                  <CarFilter F={{ search: Q.filter.search, all: Q.filter.all, none: Q.filter.none }} status={L.status} lang={lang}>
                  <div className="table-wrap">
                    <table className="adm-table">
                      <thead>
                        <tr>
                          {L.th.map((h) => (
                            <th key={h}>{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {list.map((c) => (
                          <tr key={c.id} data-status={c.status} className={c.status === 'active' ? undefined : 'is-ended'}>
                            <td style={num} data-label={L.th[0]}>{L[c.source]}</td>
                            <td className="c-a" data-label={L.th[1]}>
                              {c.customer_name}
                              {c.source === 'parkdirect' && (
                                <div className="small muted">
                                  {c.customer_kana || L.kanaNone}
                                  {c.customer_kana && c.kana_auto && <span className="warn">（{L.kanaAuto}）</span>}
                                </div>
                              )}
                              {c.moved_from && <div className="small muted">{L.movedFrom(c.moved_from)}</div>}
                              {c.source === 'parkdirect' && c.status === 'active' && (
                                <details className="small">
                                  <summary>{L.kanaEdit}</summary>
                                  <form action={setCarKana} style={{ display: 'flex', gap: 6, marginTop: 4 }}>
                                    <input type="hidden" name="id" value={c.id} />
                                    <input name="kana" defaultValue={c.customer_kana || ''} aria-label={L.kanaEdit} lang="ja" style={{ minWidth: 0 }} />
                                    <SubmitButton className="btn btn-line">{L.kanaSave}</SubmitButton>
                                  </form>
                                </details>
                              )}
                            </td>
                            <td style={num} data-label={L.th[2]}>{c.space_no || ''}</td>
                            <td data-label={L.th[3]}>{c.vehicle || ''}</td>
                            <td className="c-p" data-label={L.th[4]}>
                              <span style={num}>{plateText(c)}</span>
                              {noMonitor.has(c.id) ? (
                                <strong className="warn" style={{ display: 'block' }}>{L.noMonitor}</strong>
                              ) : (
                                c.status === 'active' && !plateText(c) && <span className="warn">{L.noPlateMark}</span>
                              )}
                              {noteValue(c, 'plate-text') && <div className="small muted">{L.pageShows(noteValue(c, 'plate-text'))}</div>}
                              {s.duplicateIds.has(c.id) && <strong className="warn">　{L.duplicateMark}</strong>}
                            </td>
                            <td style={num} data-label={L.th[5]}>{c.start_date ? c.start_date.replaceAll('-', '/') : ''}</td>
                            <td className="c-s" data-label={L.th[6]}>{L.status[c.status]}</td>
                            <td className="c-x">
                              {c.status === 'active' ? (
                                <>
                                  {c.source === 'suzue' && statusButton(c, 'moved', L.toMoved)}
                                  {statusButton(c, 'cancelled', L.toCancelled)}
                                </>
                              ) : (
                                statusButton(c, 'active', L.toActive)
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  </CarFilter>
        </div>
      )}
    </section>
  );
}
