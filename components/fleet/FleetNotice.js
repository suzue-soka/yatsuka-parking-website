// Result line after a car form (owner, 2026-12-21).
export default function FleetNotice({ F, sp }) {
  const text = sp?.ok === 'swapped' ? F.swapped(Number(sp.n) || 0) : F.ok[sp?.ok];
  if (text) return <p className="ok" role="status">{text}</p>;
  return sp?.err ? <p className="alert is-error" role="alert">{F.error[sp.err] || F.error.failed}</p> : null;
}
