/** Months to download, as { from: 'YYYY-MM-01', to: 'YYYY-MM-DD' } in JST: previous month (complete) and current month up to today. */
export function periods(now = new Date()) {
  const today = now.toLocaleDateString('sv-SE', { timeZone: 'Asia/Tokyo' });
  const [y, m] = today.split('-').map(Number);
  const pad = (n) => String(n).padStart(2, '0');
  const lastDay = (yy, mm) => new Date(Date.UTC(yy, mm, 0)).getUTCDate();
  const py = m === 1 ? y - 1 : y;
  const pm = m === 1 ? 12 : m - 1;
  return [
    { from: `${py}-${pad(pm)}-01`, to: `${py}-${pad(pm)}-${pad(lastDay(py, pm))}` },
    { from: `${y}-${pad(m)}-01`, to: today },
  ];
}
