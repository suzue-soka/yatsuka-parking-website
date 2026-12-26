'use client';

import { useState } from 'react';
import HelpTitle from '@/components/HelpTitle';
import SubmitButton, { NoEnter } from '@/components/SubmitButton';
import { pickLoaners, valuesMissing, buttonsToCover, loanerValues, loanDays, LOAN_LIMIT_DAYS } from '@/lib/loaner-order';
import { loanerText } from '@/lib/content/loaners';

// Lending screen (owner, 2026-12-26): shops on the left, the loaners on the right. Choosing a shop ticks the
// fewest free loaners (up to two) that hold all its values; the ticks can be changed. One press lends all
// ticked machines (lend_loaner_machines, all or none); each loan covers both buttons of its machine, so the
// buttons the shop does not use are named here to be covered, and their use is billed to the shop too.
// A machine on loan shows its days since lending (partner terms Art. 16: 30 days) and 返却済みにする.
// shops: [{ id, label, values }]; machines: [{ ...loaner_machines row, state, loan }]
export default function LoanerLend({ shops, machines: rows, today, lang, lend, giveBack }) {
  // Machine 1 (98・99) first, as the owner numbers them (Btn. IDs from the top, 2026-12-06)
  const machines = [...rows].sort((a, b) => b.store_no - a.store_no);
  const t = loanerText(lang);
  const A = t.assign;
  const two = (n) => String(n).padStart(2, '0');
  const yen = (v) => (v === 'full' ? t.register.full : `${Number(v).toLocaleString('ja-JP')}円`);
  const free = machines.filter((m) => m.state === 'free');
  const [shopId, setShopId] = useState('');
  const [ticked, setTicked] = useState([]);
  const shop = shops.find((s) => s.id === shopId) || null;
  const chosen = free.filter((m) => ticked.includes(m.store_no));

  const chooseShop = (id) => {
    setShopId(id);
    const s = shops.find((x) => x.id === id);
    setTicked(s ? pickLoaners(s.values, free) : []);
  };
  const tick = (no, on) => setTicked((list) => (on ? [...list, no] : list.filter((x) => x !== no)));

  const missing = shop ? valuesMissing(shop.values, chosen) : [];
  const cover = shop ? buttonsToCover(shop.values, chosen) : [];
  const autoNone = shop && shop.values.length > 0 && pickLoaners(shop.values, free).length === 0;
  const ready = shop && chosen.length > 0 && missing.length === 0;
  const ids = chosen.flatMap((m) => [m.store_no, m.store_no2]).filter(Boolean).sort((a, b) => a - b);
  const buttons = (m) =>
    [
      [m.store_no, loanerValues(m)[0]],
      [m.store_no2, loanerValues(m)[1]],
    ]
      .filter(([no]) => no)
      .map(([no, v]) => `${two(no)}：${v ? yen(v) : A.unused}`)
      .join('・');

  return (
    <div className="card" id="lend">
      <HelpTitle help={A.help} style={{ marginTop: 0 }}>
        {t.lend.title}
      </HelpTitle>
      <div className="lend-grid">
        <fieldset className="lend-col">
          <legend>{A.shops}</legend>
          {shops.length === 0 ? (
            <p className="small muted">{A.noShops}</p>
          ) : (
            <ul className="lend-list">
              {shops.map((s) => (
                <li key={s.id}>
                  <label className={`lend-item${s.id === shopId ? ' is-chosen' : ''}`}>
                    <input type="radio" name="lend_shop" value={s.id} checked={s.id === shopId} onChange={() => chooseShop(s.id)} />
                    <span>
                      <strong>{s.label}</strong>
                      <span className="small muted lend-values">{s.values.length ? s.values.map(yen).join('・') : A.noValues}</span>
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          )}
        </fieldset>

        <fieldset className="lend-col">
          <legend>{A.machines}</legend>
          {machines.length === 0 ? (
            <p className="small muted">{t.lend.needMachine}</p>
          ) : (
            <ul className="lend-list">
              {machines.map((m) => {
                const days = m.loan ? loanDays(m.loan.lent_on, null, today) : 0;
                return (
                  <li key={m.store_no}>
                    {m.state === 'free' ? (
                      <label className={`lend-item${ticked.includes(m.store_no) ? ' is-chosen' : ''}`}>
                        <input type="checkbox" checked={ticked.includes(m.store_no)} onChange={(e) => tick(m.store_no, e.target.checked)} />
                        <span>
                          <strong className="nowrap">{buttons(m)}</strong>
                          <span className="small muted lend-values">{[m.model, m.serial_no].filter(Boolean).join(' ')}</span>
                          <span className="small lend-values">{A.free}</span>
                        </span>
                      </label>
                    ) : (
                      <div className="lend-item is-off">
                        <span>
                          <strong className="nowrap">{buttons(m)}</strong>
                          <span className="small muted lend-values">{[m.model, m.serial_no].filter(Boolean).join(' ')}</span>
                          {m.state === 'lent' ? (
                            <>
                              <span className="small lend-values">{t.register.atShop(m.loan.shop, m.loan.lent_on.replaceAll('-', '/'))}</span>
                              <span className={`small lend-values${days > LOAN_LIMIT_DAYS ? ' warn' : ''}`}>
                                {days > LOAN_LIMIT_DAYS ? A.overLimit(days) : A.days(days)}
                              </span>
                              <form action={giveBack} className="lend-return">
                                <input type="hidden" name="id" value={m.loan.id} />
                                <input name="returned_on" type="date" required defaultValue={today} min={m.loan.lent_on} aria-label={A.returnOn} />
                                <SubmitButton className="btn btn-line">{A.returned}</SubmitButton>
                              </form>
                            </>
                          ) : (
                            <span className="small warn lend-values">{m.state === 'ordered' ? A.notArrived : A.noSerial}</span>
                          )}
                        </span>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </fieldset>
      </div>

      {free.length > 0 && (
        <form action={lend} className="form lend-form">
          <NoEnter />
          {!shop ? (
            <p className="small muted">{A.pickShop}</p>
          ) : (
            <>
              <input type="hidden" name="partner_id" value={shop.id} />
              {chosen.map((m) => (
                <input key={m.store_no} type="hidden" name="store_no" value={m.store_no} />
              ))}
              {autoNone && <p className="alert">{A.autoNone}</p>}
              {missing.length > 0 && chosen.length > 0 && <p className="alert">{A.missing(missing.map(yen).join('・'))}</p>}
              {ids.length > 0 && <p className="small">{A.ids(ids.map(two).join('・'))}</p>}
              {chosen.length > 0 && missing.length === 0 && (
                <p className="small">
                  {cover.length ? A.cover(cover.map((b) => `${two(b.no)}（${yen(b.value)}）`).join('・')) : A.coverNone}
                </p>
              )}
            </>
          )}
          <label htmlFor="lend_on">{t.lend.lentOn}</label>
          <input id="lend_on" name="lent_on" type="date" required defaultValue={today} />
          <label htmlFor="lend_note">{t.lend.note}</label>
          <input id="lend_note" name="note" type="text" maxLength={500} />
          <div className="order-actions">
            <SubmitButton className="btn btn-primary" disabled={!ready}>
              {A.lend(chosen.length)}
            </SubmitButton>
          </div>
        </form>
      )}
    </div>
  );
}
