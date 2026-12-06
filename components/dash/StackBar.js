// One bar split into parts, with the legend and its numbers under it (admin home, owner 2026-12-06).
// parts: [{ key, label, value (number or null), tone }]. A null value is drawn as nothing and shown as "—".
export default function StackBar({ total, parts, label }) {
  const known = parts.filter((p) => p.value != null && p.value > 0);
  return (
    <div className="dz-stack-wrap">
      <div className="dz-stack" role="img" aria-label={`${label}: ${parts.map((p) => `${p.label} ${p.value ?? '—'}`).join(', ')}`}>
        {known.map((p) => (
          <span key={p.key} className={`dz-seg dz-${p.tone}`} style={{ flexGrow: p.value, flexBasis: 0 }} title={`${p.label} ${p.value}`} />
        ))}
        {(() => {
          const rest = total - known.reduce((s, p) => s + p.value, 0);
          return rest > 0 ? <span className="dz-seg dz-rest" style={{ flexGrow: rest, flexBasis: 0 }} /> : null;
        })()}
      </div>
      <ul className="dz-legend">
        {parts.map((p) => (
          <li key={p.key}>
            <span className={`dz-key dz-${p.tone}`} aria-hidden="true" />
            <span className="dz-legend-label">{p.label}</span>
            <strong className="num">{p.value ?? '—'}</strong>
          </li>
        ))}
      </ul>
    </div>
  );
}
