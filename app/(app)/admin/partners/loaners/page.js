import Link from 'next/link';
import SortableTable from '@/components/SortableTable';
import { requireAdmin } from '@/lib/admin-guard';
import PageTitle from '@/components/portal/PageTitle';
import SubmitButton from '@/components/SubmitButton';
import { getAppLang } from '@/lib/app-lang';
import { appText } from '@/lib/content/app';
import { loanerText } from '@/lib/content/loaners';
import { plainError } from '@/lib/content/admin-ask';
import { jstToday } from '@/lib/dates';
import { getContent } from '@/lib/content';
import { ownAddress } from '@/lib/mail';
import { saveLoanerMachine, removeLoanerMachine, saveMachineLoan, returnMachineLoan, deleteMachineLoan, orderLoanerMachines, receiveLoanerMachine } from './actions';

export async function generateMetadata() {
  return { title: loanerText(await getAppLang()).title, robots: { index: false, follow: false } };
}
export const dynamic = 'force-dynamic';

const slash = (d) => (d ? d.replaceAll('-', '/') : '');
const inline = { display: 'inline-block', margin: '0 6px 6px 0' };

// Admin: Suzue's loaner QR discount ticket machines (owner, 2026-12-02). A register entered by hand, and which
// store had which loaner from when to when, so that invoices charge the loaner's validations to that store.
export default async function LoanersPage({ searchParams }) {
  const { supabase, claims } = await requireAdmin();
  const lang = await getAppLang();
  const T = appText(lang);
  const t = loanerText(lang);
  const R = t.register;
  const L = t.lend;
  const O = t.order;
  const S = t.status;
  const H = t.loans;
  const sp = await searchParams;

  const [{ data: machines, error }, { data: loans }, { data: partners }, { data: orders }] = await Promise.all([
    supabase.from('loaner_machines').select('store_no, store_no2, model, serial_no, button1_yen, button2_yen, button1_full, button2_full, note, ordered_on, received_on').order('store_no'),
    supabase.from('machine_loans').select('id, store_no, partner_id, lent_on, returned_on, note, doc_no').order('lent_on', { ascending: false }).order('id', { ascending: false }),
    supabase.from('partners').select('id, partner_code, name').not('partner_code', 'is', null).order('partner_code'),
    // Orders of Suzue's own machines to Amano (owner, 2026-12-22), with a copy of each email
    supabase.from('loaner_orders').select('id, at, machines, result, error, to_addr, cc_addr, subject, body').order('at', { ascending: false }).limit(20),
  ]);
  const list = machines || [];
  const loanList = loans || [];
  const shops = partners || [];
  const shopName = (id) => {
    const p = shops.find((x) => x.id === id);
    return p ? `${p.partner_code} ${p.name}` : '';
  };
  const today = jstToday();
  // Where each loaner is today: the loan that covers today, if any.
  const current = (no) => loanList.find((l) => l.store_no === no && l.lent_on <= today && (!l.returned_on || l.returned_on >= today));
  const editMachine = list.find((m) => String(m.store_no) === sp?.edit) || null;
  const editLoan = loanList.find((l) => String(l.id) === sp?.loan) || null;
  const lent = new Set(loanList.map((l) => l.store_no));
  const yenText = (v) => (v ? T.yen(v.toLocaleString('ja-JP')) : '');
  // One button of a loaner: its Btn. ID and its value, "98：800円".
  const two = (n) => String(n).padStart(2, '0');
  const buttonText = (no, v, full) => [no ? two(no) : null, full ? R.full : yenText(v)].filter(Boolean).join('：');
  const machineName = (m) => `${R.storeNo} ${two(m.store_no)}${m.store_no2 ? `・${two(m.store_no2)}` : ''}`;
  const errText = t.errors[sp?.err];
  const errMsg = sp?.err ? (sp.err === 'other' ? plainError(lang, sp.m) : typeof errText === 'function' ? errText(sp.m || '') : errText || plainError(lang, sp.err)) : null;
  // Ordered from Amano and not received yet: cannot be lent (owner, 2026-12-22)
  const waiting = (m) => m.ordered_on && !m.received_on;
  const lendable = list.filter((m) => !waiting(m));
  const orderCount = Math.min(4, Math.max(1, Number(sp?.o) || 1));
  const paperNames = getContent(lang).validator.paper.items.map((x) => x.name);
  const stamp = (at) => new Date(at).toLocaleString('ja-JP', { timeZone: 'Asia/Tokyo', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });

  return (
    <section className="wrap section app-page pd-page svc-partners">
      <PageTitle title={t.title} help={t.intro} />
      {sp?.ok && t.saved[sp.ok] && <p className="ok">{t.saved[sp.ok]}</p>}
      {errMsg && (
        <p className="alert" role="alert">
          {errMsg}
        </p>
      )}

      {error ? (
        <p className="alert" role="alert">
          {t.notReady}
        </p>
      ) : (
        <>
          <div className="card">
            <h2 style={{ marginTop: 0 }}>{R.title}</h2>
            {list.length === 0 ? (
              <p className="small muted">{R.empty}</p>
            ) : (
              <div className="table-wrap">
                <SortableTable><table className="adm-table">
                  <thead>
                    <tr>
                      {R.th.map((h, i) => (
                        <th key={i} scope="col">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {list.map((m) => {
                      const c = current(m.store_no);
                      return (
                        <tr key={m.store_no}>
                          <td className="c-a" data-label={R.th[0]}>{m.model || ''}</td>
                          <td className="nowrap" data-label={R.th[1]}>{m.serial_no || ''}</td>
                          <td className="num nowrap" data-label={R.th[2]}>
                            {buttonText(m.store_no, m.button1_yen, m.button1_full)}
                          </td>
                          <td className="num nowrap" data-label={R.th[3]}>
                            {buttonText(m.store_no2, m.button2_yen, m.button2_full)}
                          </td>
                          <td className="small" data-label={R.th[4]}>{m.note || ''}</td>
                          <td className="small c-s" data-label={R.th[5]} data-sort={waiting(m) ? S.ordered(slash(m.ordered_on)) : c ? R.atShop(shopName(c.partner_id), slash(c.lent_on)) : R.atSuzue}>
                            {waiting(m) ? (
                              <form action={receiveLoanerMachine} style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                                <strong className="warn">{S.ordered(slash(m.ordered_on))}</strong>
                                <input type="hidden" name="store_no" value={m.store_no} />
                                <input name="serial_no" type="text" required maxLength={100} placeholder={S.serial} aria-label={S.serial} className="w-id" />
                                <input name="received_on" type="date" required defaultValue={today} min={m.ordered_on} aria-label={S.receivedOn} />
                                <SubmitButton className="btn btn-line">{S.receive}</SubmitButton>
                              </form>
                            ) : c ? (
                              R.atShop(shopName(c.partner_id), slash(c.lent_on))
                            ) : (
                              R.atSuzue
                            )}
                          </td>
                          <td className="c-x">
                            <Link className="chip" href={`?edit=${m.store_no}`}>
                              {R.edit}
                            </Link>
                            {!lent.has(m.store_no) && (
                              <form action={removeLoanerMachine} style={inline}>
                                <input type="hidden" name="store_no" value={m.store_no} />
                                <SubmitButton className="btn btn-line" confirm={R.removeConfirm}>
                                  {R.remove}
                                </SubmitButton>
                              </form>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table></SortableTable>
              </div>
            )}

            <form action={saveLoanerMachine} className="form" style={{ marginTop: 'var(--space-xl)' }} key={editMachine?.store_no ?? 'new'}>
              <p className="small muted" style={{ marginTop: 0 }}>
                {R.intro}
              </p>
              <label htmlFor="lm_model">{R.model}</label>
              <input id="lm_model" name="model" type="text" maxLength={100} defaultValue={editMachine?.model ?? ''} />
              <label htmlFor="lm_serial">{R.serial}</label>
              <input id="lm_serial" name="serial_no" type="text" maxLength={100} defaultValue={editMachine?.serial_no ?? ''} />
              {/* One button's ID, amount and 全額無料 side by side (owner, 2026-12-21, UI UX Pro Max audit item 6) */}
              <div className="btn-set">
                <div>
                  <label htmlFor="lm_store_no">{R.id1}</label>
                  <input id="lm_store_no" name="store_no" type="number" min={1} max={99} step={1} required defaultValue={editMachine?.store_no ?? ''} className="w-id" />
                </div>
                <div>
                  <label htmlFor="lm_b1">{R.button1}</label>
                  <input id="lm_b1" name="button1_yen" type="number" min={1} step={1} defaultValue={editMachine?.button1_yen ?? ''} className="w-yen" />
                </div>
                <label className="check">
                  <input type="checkbox" name="button1_full" defaultChecked={!!editMachine?.button1_full} /> {R.full1}
                </label>
              </div>
              {/* One button's ID, amount and 全額無料 side by side (owner, 2026-12-21, UI UX Pro Max audit item 6) */}
              <div className="btn-set">
                <div>
                  <label htmlFor="lm_store_no2">{R.id2}</label>
                  <input id="lm_store_no2" name="store_no2" type="number" min={1} max={99} step={1} defaultValue={editMachine?.store_no2 ?? ''} className="w-id" />
                </div>
                <div>
                  <label htmlFor="lm_b2">{R.button2}</label>
                  <input id="lm_b2" name="button2_yen" type="number" min={1} step={1} defaultValue={editMachine?.button2_yen ?? ''} className="w-yen" />
                </div>
                <label className="check">
                  <input type="checkbox" name="button2_full" defaultChecked={!!editMachine?.button2_full} /> {R.full2}
                </label>
              </div>
              <label htmlFor="lm_note">{R.note}</label>
              <input id="lm_note" name="note" type="text" maxLength={500} defaultValue={editMachine?.note ?? ''} />
              <div style={{ display: 'flex', gap: 'var(--space-md)', flexWrap: 'wrap', alignItems: 'center' }}>
                <SubmitButton className="btn btn-primary">{R.save}</SubmitButton>
                {editMachine && (
                  <Link className="chip" href="?">
                    {R.cancelEdit}
                  </Link>
                )}
              </div>
            </form>
          </div>

          <div className="card" id="order">
            <h2 style={{ marginTop: 0 }}>{O.title}</h2>
            <p className="small muted">{O.intro}</p>
            <p className="small" style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
              <span>{O.count}</span>
              {[1, 2, 3, 4].map((n) => (
                <Link key={n} className={`chip${n === orderCount ? ' active' : ''}`} href={`?o=${n}#order`} aria-current={n === orderCount ? 'true' : undefined}>
                  {n}
                </Link>
              ))}
            </p>
            <form action={orderLoanerMachines} className="form" key={`order-${orderCount}`}>
              <input type="hidden" name="count" value={orderCount} />
              {Array.from({ length: orderCount }, (_, i) => i + 1).map((n) => (
                <fieldset key={n} style={{ border: 0, padding: 0, margin: 0 }}>
                  <legend style={{ fontWeight: 700 }}>{O.machine(n)}</legend>
                  {[1, 2].map((b) => (
                    <div className="btn-set" key={b}>
                      <div>
                        <label htmlFor={`o_m${n}_b${b}`}>{O.button(b)}</label>
                        <input id={`o_m${n}_b${b}`} name={`m${n}_b${b}`} type="number" min={1} step={1} className="w-yen" />
                      </div>
                      <label className="check">
                        <input type="checkbox" name={`m${n}_b${b}_full`} /> {O.full(b)}
                      </label>
                    </div>
                  ))}
                </fieldset>
              ))}
              <p className="small muted" style={{ margin: 0 }}>
                {O.unusedHint}
              </p>
              <label htmlFor="o_ticket">{O.ticketName}</label>
              <input id="o_ticket" name="ticket_name" type="text" maxLength={10} />
              <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
                <legend>{O.paper}</legend>
                <div className="btn-set">
                  {['paper10', 'paper60'].map((k, i) => (
                    <div key={k}>
                      <label htmlFor={`o_${k}`}>{O.paperSet(paperNames[i])}</label>
                      <input id={`o_${k}`} name={k} type="number" min={0} max={999} step={1} defaultValue={0} className="w-id" />
                    </div>
                  ))}
                </div>
              </fieldset>
              <label htmlFor="o_rep">{O.representative}</label>
              <input id="o_rep" name="representative" type="text" maxLength={100} />
              <label htmlFor="o_contact">{O.contact}</label>
              <input id="o_contact" name="contact" type="text" maxLength={100} />
              <label htmlFor="o_email">{O.email}</label>
              <input id="o_email" name="email" type="email" maxLength={200} defaultValue={ownAddress() || ''} />
              <p className="small muted" style={{ margin: 0 }}>
                {O.fixed}
              </p>
              <div>
                <SubmitButton className="btn btn-primary" confirm={O.confirm}>
                  {O.send}
                </SubmitButton>
              </div>
            </form>
            {(orders || []).length > 0 && (
              <>
                <h3>{O.history}</h3>
                <div className="table-wrap">
                  <SortableTable><table className="adm-table">
                    <thead>
                      <tr>
                        {O.th.map((h, i) => (
                          <th key={i} scope="col" data-nosort={i === 3 ? '' : undefined}>
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {orders.map((o) => (
                        <tr key={o.id}>
                          <td className="num nowrap" data-label={O.th[0]}>{stamp(o.at)}</td>
                          <td className="num" data-label={O.th[1]}>{o.machines}</td>
                          <td className="small" data-label={O.th[2]}>
                            {O.result[o.result] || ''}
                            {o.error ? ` ${o.error}` : ''}
                          </td>
                          <td className="small" data-label={O.th[3]}>
                            {o.body && (
                              <details>
                                <summary>{O.show}</summary>
                                <pre style={{ whiteSpace: 'pre-wrap', fontSize: 13 }}>{`To: ${o.to_addr || ''}\nCc: ${o.cc_addr || ''}\n${o.subject || ''}\n\n${o.body}`}</pre>
                              </details>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table></SortableTable>
                </div>
              </>
            )}
          </div>

          <div className="card" id="lend">
            <h2 style={{ marginTop: 0 }}>{editLoan ? L.editTitle : L.title}</h2>
            {lendable.length === 0 ? (
              <p className="small muted">{L.needMachine}</p>
            ) : (
              <form action={saveMachineLoan} className="form" key={editLoan?.id ?? 'new'}>
                {editLoan && <input type="hidden" name="id" value={editLoan.id} />}
                <label htmlFor="ml_machine">{L.machine}</label>
                <select id="ml_machine" name="store_no" required defaultValue={editLoan?.store_no ?? ''}>
                  <option value="">{L.choose}</option>
                  {lendable.map((m) => (
                    <option key={m.store_no} value={m.store_no}>
                      {`${machineName(m)}${m.model ? ` ${m.model}` : ''}${m.serial_no ? `（${m.serial_no}）` : ''}`}
                    </option>
                  ))}
                </select>
                <label htmlFor="ml_shop">{L.shop}</label>
                <select id="ml_shop" name="partner_id" required defaultValue={editLoan?.partner_id ?? ''}>
                  <option value="">{L.choose}</option>
                  {shops.map((p) => (
                    <option key={p.id} value={p.id}>
                      {`${p.partner_code} ${p.name}`}
                    </option>
                  ))}
                </select>
                <label htmlFor="ml_lent">{L.lentOn}</label>
                <input id="ml_lent" name="lent_on" type="date" required defaultValue={editLoan?.lent_on ?? today} />
                <label htmlFor="ml_returned">{L.returnedOn}</label>
                <input id="ml_returned" name="returned_on" type="date" defaultValue={editLoan?.returned_on ?? ''} />
                <label htmlFor="ml_note">{L.note}</label>
                <input id="ml_note" name="note" type="text" maxLength={500} defaultValue={editLoan?.note ?? ''} />
                <div style={{ display: 'flex', gap: 'var(--space-md)', flexWrap: 'wrap', alignItems: 'center' }}>
                  <SubmitButton className="btn btn-primary">{editLoan ? L.update : L.save}</SubmitButton>
                  {editLoan && (
                    <Link className="chip" href="?">
                      {R.cancelEdit}
                    </Link>
                  )}
                </div>
              </form>
            )}
          </div>

          <div className="card">
            <h2 style={{ marginTop: 0 }}>{H.title}</h2>
            {loanList.length === 0 ? (
              <p className="small muted" style={{ marginBottom: 0 }}>
                {H.empty}
              </p>
            ) : (
              <div className="table-wrap">
                <SortableTable><table className="adm-table">
                  <thead>
                    <tr>
                      {H.th.map((h, i) => (
                        <th key={i} scope="col">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {loanList.map((l) => (
                      <tr key={l.id}>
                        <td className="num nowrap" data-label={H.th[0]}>
                          {l.store_no}
                        </td>
                        <td className="c-a" data-label={H.th[1]}>{shopName(l.partner_id)}</td>
                        <td className="num nowrap" data-label={H.th[2]}>
                          {slash(l.lent_on)}
                        </td>
                        <td className="num" data-label={H.th[3]} data-sort={l.returned_on || ''}>
                          {l.returned_on ? (
                            slash(l.returned_on)
                          ) : (
                            <form action={returnMachineLoan} style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                              <strong className="warn">{H.open}</strong>
                              <input type="hidden" name="id" value={l.id} />
                              <input name="returned_on" type="date" required defaultValue={today} min={l.lent_on} aria-label={H.returnOn} />
                              <SubmitButton className="btn btn-line">{H.returned}</SubmitButton>
                            </form>
                          )}
                        </td>
                        <td className="small" data-label={H.th[4]}>{l.note || ''}</td>
                        <td className="c-x">
                          {l.doc_no && (
                            <a className="chip" href={`/admin/partners/loaners/${l.id}/receipt`} target="_blank" rel="noopener">
                              {H.receipt}
                            </a>
                          )}
                          <Link className="chip" href={`?loan=${l.id}#lend`}>
                            {H.edit}
                          </Link>
                          <form action={deleteMachineLoan} style={inline}>
                            <input type="hidden" name="id" value={l.id} />
                            <SubmitButton className="btn btn-line" confirm={H.removeConfirm}>
                              {H.remove}
                            </SubmitButton>
                          </form>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table></SortableTable>
              </div>
            )}
          </div>
        </>
      )}
    </section>
  );
}
