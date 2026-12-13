// Approved machine requests whose next steps the shop still has to take (partner portal, QR割引発券機 page).
//  - Once the shop is 利用中, the first order is finished.
//  - Extra machines are in use when one of their buttons has given a ticket. A request from before the
//    Btn. IDs has no buttons on record; those machines were set up long ago, so it counts as finished.
//  - A settings change is finished after its start date (an old one without a date: finished).
export function stillOpen(approved, { active, today, buttons = [], tickets = [] }) {
  if (!active) return approved;
  const used = new Set(tickets.map((t) => Number(t.store_no)));
  return approved.filter((r) => {
    if (r.kind === 'change') return !!r.start_on && r.start_on >= today;
    if (r.kind !== 'additional') return false;
    const nos = buttons.filter((b) => b.request_id === r.id).map((b) => Number(b.store_no));
    return nos.length > 0 && !nos.some((n) => used.has(n));
  });
}
