import Link from 'next/link';
import { requireAdmin } from '@/lib/admin-guard';
import PageTitle from '@/components/portal/PageTitle';
import SubmitButton from '@/components/SubmitButton';
import { getAppLang } from '@/lib/app-lang';
import { appText } from '@/lib/content/app';
import { loanerText } from '@/lib/content/loaners';
import { plainError } from '@/lib/content/admin-ask';
import { jstToday } from '@/lib/dates';
import { saveLoanerMachine, removeLoanerMachine, saveMachineLoan, returnMachineLoan, deleteMachineLoan } from './actions';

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
  const H = t.loans;
  const sp = await searchParams;

  const [{ data: machines, error }, { data: loans }, { data: partners }] = await Promise.all([
    supabase.from('loaner_machines').select('store_no, store_no2, model, serial_no, button1_yen, button2_yen, button1_full, button2_full, note').order('store_no'),
    supabase.from('machine_loans').select('id, store_no, partner_id, lent_on, returned_on, note').order('lent_on', { ascending: false }).order('id', { ascending: false }),
    supabase.from('partners').select('id, partner_code, name').not('partner_code', 'is', null).order('partner_code'),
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
  const errMsg = sp?.err ? (sp.err === 'other' ? plainError(lang, sp.m) : t.errors[sp.err] || plainError(lang, sp.err)) : null;

  return (
    <section className="wrap section app-page pd-page svc-partners">
      <PageTitle title={t.title} />
      {sp?.ok && t.saved[sp.ok] && <p className="ok">{t.saved[sp.ok]}</p>}
      {errMsg && (
        <p className="alert" role="alert">
          {errMsg}
        </p>
      )}
      <p className="small muted">{t.intro}</p>

      {error ? (
        <p className="alert" role="alert">
          {t.notReady}
        </p>
      ) : (
        <>
          <div className="card" style={{ marginBottom: 16 }}>
            <h2 style={{ marginTop: 0, fontSize: 20 }}>{R.title}</h2>
            {list.length === 0 ? (
              <p className="small muted">{R.empty}</p>
            ) : (
              <div className="table-wrap">
                <table className="adm-table">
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
                          <td className="small c-s" data-label={R.th[5]}>{c ? R.atShop(shopName(c.partner_id), slash(c.lent_on)) : R.atSuzue}</td>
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
                </table>
              </div>
            )}

            <form action={saveLoanerMachine} className="form" style={{ marginTop: 16 }} key={editMachine?.store_no ?? 'new'}>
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
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                <SubmitButton className="btn btn-primary">{R.save}</SubmitButton>
                {editMachine && (
                  <Link className="chip" href="?">
                    {R.cancelEdit}
                  </Link>
                )}
              </div>
            </form>
          </div>

          <div className="card" style={{ marginBottom: 16 }} id="lend">
            <h2 style={{ marginTop: 0, fontSize: 20 }}>{editLoan ? L.editTitle : L.title}</h2>
            {list.length === 0 ? (
              <p className="small muted">{L.needMachine}</p>
            ) : (
              <form action={saveMachineLoan} className="form" key={editLoan?.id ?? 'new'}>
                {editLoan && <input type="hidden" name="id" value={editLoan.id} />}
                <label htmlFor="ml_machine">{L.machine}</label>
                <select id="ml_machine" name="store_no" required defaultValue={editLoan?.store_no ?? ''}>
                  <option value="">{L.choose}</option>
                  {list.map((m) => (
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
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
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
            <h2 style={{ marginTop: 0, fontSize: 20 }}>{H.title}</h2>
            {loanList.length === 0 ? (
              <p className="small muted" style={{ marginBottom: 0 }}>
                {H.empty}
              </p>
            ) : (
              <div className="table-wrap">
                <table className="adm-table">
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
                        <td className="num" data-label={H.th[3]}>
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
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </section>
  );
}
