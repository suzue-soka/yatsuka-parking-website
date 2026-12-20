// Result line after a car form (owner, 2026-12-21).
export default function FleetNotice({ F, sp }) {
  if (sp?.ok) {
    const text = F[sp.ok] || F.settings[sp.ok] || null;
    return text ? <p className="ok">{text}</p> : null;
  }
  if (sp?.err) {
    return (
      <p className="alert is-error" role="alert">
        {F.errors[sp.err] || F.errors.failed}
      </p>
    );
  }
  return null;
}
