// One contact line per managing company, the same pattern for all three (owner, 2026-12-05):
// AMS (hourly parking), Park Direct (monthly contracts), Suzue (partner program). Each sits at the
// end of its own service's section. Order on the line: logo, company name, hours, any sentence,
// then on the right the site number (AMS only) and the phone number.
export default function ServiceContact({ label, logo, name, hours, note, chip, tel, telHref, telLabel }) {
  return (
    <div className="co-contact">
      <span className="co-label">{label}</span>
      <div className="co-row">
        <div className="co-who">
          <span className="co-logo">{logo}</span>
          <div className="co-info">
            <span className="co-name">{name}</span>
            <span className="co-hours">{hours}</span>
            {note && <span className="co-note">{note}</span>}
          </div>
        </div>
        <div className="co-num">
          {chip && (
            <span className="co-chip">
              <span className="co-chip-l">{chip.label}</span>
              <strong>{chip.value}</strong>
            </span>
          )}
          <a className="co-tel" href={telHref} aria-label={telLabel}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M6.62 10.79c1.44 2.83 3.76 5.14 6.59 6.59l2.2-2.2c.27-.27.67-.36 1.02-.24 1.12.37 2.33.57 3.57.57.55 0 1 .45 1 1V20c0 .55-.45 1-1 1-9.39 0-17-7.61-17-17 0-.55.45-1 1-1h3.5c.55 0 1 .45 1 1 0 1.25.2 2.45.57 3.57.11.35.03.74-.25 1.02l-2.2 2.2z" />
            </svg>
            {tel}
          </a>
        </div>
      </div>
    </div>
  );
}
