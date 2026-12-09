import { PRIVACY_POLICY } from '@/lib/content/privacy-policy';
import { markDate } from '@/lib/mark-date';

// プライバシーポリシー (lawyer-reviewed text, owner 2026-12-07). Japanese is the official text; the English
// and Chinese pages are reference translations and say so at the top.

// Phone numbers never break across lines.
const KEEP = /(\+81-\d{2}-\d{3}-\d{4}|\d{3}-\d{3}-\d{4})/;
const nb = (text) =>
  text.split(KEEP).map((part, i) =>
    i % 2 ? (
      <span key={i} style={{ whiteSpace: 'nowrap' }}>
        {part}
      </span>
    ) : (
      <span key={i}>{markDate(part)}</span>
    )
  );

function Block({ b }) {
  if (b.h3) return <h3>{b.h3}</h3>;
  if (b.p) return <p>{nb(b.p)}</p>;
  if (b.ul)
    return (
      <ul>
        {b.ul.map((x) => (
          <li key={x}>{nb(x)}</li>
        ))}
      </ul>
    );
  if (b.dl)
    return (
      <p>
        {b.dl.map((x, i) => (
          <span key={x}>
            {i > 0 && <br />}
            {nb(x)}
          </span>
        ))}
      </p>
    );
  if (b.table)
    return (
      <div className="table-wrap">
        <table className="privacy-table">
          <thead>
            <tr>
              {b.table.head.map((h) => (
                <th key={h}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {b.table.rows.map((r) => (
              <tr key={r[0]}>
                {r.map((c, i) => (
                  <td key={c} data-label={b.table.head[i]}>
                    {c}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  return null;
}

export default function PrivacyView({ lang = 'ja' }) {
  const t = PRIVACY_POLICY[lang] || PRIVACY_POLICY.ja;
  return (
    <section className="wrap section prose terms">
      {t.langNote && <p className="small">{t.langNote}</p>}
      <p className="small">{t.facility}</p>
      <h1 style={{ fontSize: 28 }}>{t.title}</h1>
      <p>{t.intro}</p>
      {t.sections.map((s) => (
        <div key={s.h}>
          <h2 style={{ fontSize: 20 }}>{s.h}</h2>
          {s.blocks.map((b, i) => (
            <Block key={i} b={b} />
          ))}
        </div>
      ))}
      <p className="small">{t.enacted}</p>
    </section>
  );
}
