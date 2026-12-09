import { TERMS, TERMS_NOTICE } from '@/lib/content/terms';
import { markDate } from '@/lib/mark-date';

// 駐車場利用規約 (hourly parking terms), Japanese only: the Japanese text is the official one.

// Phone numbers, the site number and amounts never break across lines.
const KEEP = /(\d{2,4}-\d{2,4}-\d{3,4}|（事業地番号 \d+）|\d{1,3}(?:,\d{3})+円|T\d{13})/;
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
const Item = ({ it }) =>
  typeof it === 'string' ? (
    <li>{nb(it)}</li>
  ) : (
    <li>
      {nb(it.text)}
      <ol className="terms-sub">
        {it.sub.map((s) => (
          <li key={s}>{nb(s)}</li>
        ))}
      </ol>
    </li>
  );

// Also draws the 提携店舗利用契約約款 (lib/content/partner-terms.js), which has no entrance notice.
export default function TermsView({ terms = TERMS, notice = TERMS_NOTICE, langNote = null }) {
  const t = terms;
  return (
    <section className="wrap section prose terms">
      {langNote && <p className="small">{langNote}</p>}
      <p className="small">{t.facility}</p>
      <h1 style={{ fontSize: 28 }}>{t.title}</h1>
      <p className="small">{markDate(t.effective)}</p>
      {notice && <p className="terms-notice">{notice}</p>}
      <p>{t.intro}</p>
      {t.chapters.map((ch) => (
        <div key={ch.title}>
          <h2 style={{ fontSize: 20 }}>{ch.title}</h2>
          {ch.articles.map((a) => (
            <div key={a.n} id={`art${a.n}`} className="terms-art">
              <h3>
                第{a.n}条（{a.title}）
              </h3>
              {a.lead && <p>{nb(a.lead)}</p>}
              {a.items && (
                <ol>
                  {a.items.map((it, i) => (
                    <Item key={i} it={it} />
                  ))}
                </ol>
              )}
              {a.table && (
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        {a.table.head.map((h) => (
                          <th key={h}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {a.table.rows.map((r) => (
                        <tr key={r[0]}>
                          {r.map((c) => (
                            <td key={c}>{c}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              {a.after && (
                <ol start={a.after.start}>
                  {a.after.items.map((it, i) => (
                    <Item key={i} it={it} />
                  ))}
                </ol>
              )}
            </div>
          ))}
        </div>
      ))}
      <h3>附則</h3>
      <p>{nb(t.supplement)}</p>
      <p>{nb(t.manager)}</p>
    </section>
  );
}
