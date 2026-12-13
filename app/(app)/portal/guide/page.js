import PageTitle from '@/components/portal/PageTitle';
import Notice from '@/components/Notice';
import { getAppLang } from '@/lib/app-lang';
import { guideText } from '@/lib/content/guide';
import { getContent } from '@/lib/content';
import { SITE } from '@/lib/site';
import { requirePartner } from '@/lib/portal-guard';

export const dynamic = 'force-dynamic';
export async function generateMetadata() {
  return {
    title: guideText(await getAppLang()).title,
    robots: { index: false, follow: false },
  };
}

// ご利用ガイド (約款 第3条).
// Phone numbers, amounts and IDs never break across lines (project rule, 2026-11-27).
const KEEP = /(\+81-\d{1,3}-\d{2,4}-\d{3,4}|0\d{1,3}-\d{2,4}-\d{3,4}|¥[\d,]+|[\d,]+(?:円|日元)|(?:事業地番号|site number|场地编号|店舗ID|store ID|店铺ID) ?\d+|P\d{3})/g;
const noBreak = (text) =>
  text.split(KEEP).map((part, i) =>
    /^(\+81|0)[\d-]+$/.test(part) && i % 2 ? (
      <a key={i} className="num nowrap" href={`tel:${part.replaceAll('-', '')}`}>
        {part}
      </a>
    ) : i % 2 ? (
      <span key={i} style={{ whiteSpace: 'nowrap' }}>
        {part}
      </span>
    ) : (
      part
    ),
  );

export default async function Guide({ searchParams }) {
  const { supabase, claims, partner: p, lang, T, O } = await requirePartner('/portal/guide');
  if (!p) return <p className="section app-page">{T.portal.noPartner}</p>;
  const G = guideText(lang);
  const C = getContent(lang);
  const R = G.report;
  const sp = await searchParams;
  const { data: reports } = await supabase.from('machine_reports').select('*, machines(machine_code)').order('created_at', { ascending: false }).limit(50);

  return (
    <section className="section app-page pd-page">
      <PageTitle title={G.title} />
      <Notice sp={sp} o={O} lang={lang} detail={false} />
      <div className="grid" style={{ alignItems: 'start' }}>
        <div className="card" style={(reports || []).length ? undefined : { gridColumn: '1 / -1' }}>
          <p className="small" style={{ marginTop: 0 }}>
            {G.intro}
          </p>
          <nav className="guide-toc" aria-label={G.title}>
            <ul>
              {G.sections.map((s, i) => (
                <li key={s.h}>
                  <a href={`#${s.shop ? 'paper' : `s${i + 1}`}`}>{s.h}</a>
                </li>
              ))}
            </ul>
          </nav>
          {G.sections.map((s, i) => {
            const List = s.ordered ? 'ol' : 'ul';
            return (
              <div key={s.h} id={s.shop ? 'paper' : `s${i + 1}`} className="guide-sec">
                <h2 style={{ fontSize: 20 }}>{s.h}</h2>
                <List>
                  {s.items.map((x) => (
                    <li key={x}>{noBreak(x)}</li>
                  ))}
                </List>
                {s.shop && (
                  <ul className="cart-rows shop-rows">
                    {C.validator.paper.items.map((x, k) => (
                      <li key={x.name} className="cart-row">
                        <img className="cart-photo" src={`/images/sp7-${k ? 60 : 10}.jpg`} alt="" width={192} height={192} />
                        <div className="supply-info">
                          <span className="supply-name">SP-7 {x.name}</span>
                          <span className="supply-price nowrap">
                            <strong className="num">{x.price}</strong> <span className="small">{C.validator.priceNote}</span>
                          </span>
                        </div>
                        <a className="btn btn-primary shop-btn" href={SITE.paperRollUrls[k]} target="_blank" rel="noopener noreferrer" aria-label={`SP-7 ${x.name} ${s.shop}`}>
                          {s.shop}
                        </a>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
          <p className="small">{noBreak(G.contact)}</p>
        </div>
        {/* The report form was removed (owner, 2026-11-30): repairs go through the AMS support centre. Reports sent
            before that stay visible to the shop that sent them. */}
        {(reports || []).length > 0 && (
          <div className="card" id="report">
            <h2 style={{ marginTop: 0, fontSize: 20 }}>{R.list}</h2>
            {(reports || []).map((r) => (
              <div
                key={r.id}
                style={{
                  borderTop: '1px solid var(--line)',
                  padding: '10px 0',
                }}
              >
                <p className="small muted" style={{ margin: 0 }}>
                  {r.happened_on} · <span className={r.status === 'confirmed' ? 'ok' : 'warn'}>{R.st[r.status]}</span>
                </p>
                <strong>
                  {r.machines?.machine_code} · {R.kinds[r.kind]}
                </strong>
                {r.new_serial && (
                  <p className="small" style={{ margin: '4px 0 0' }}>
                    {R.serial}：{r.new_serial}
                  </p>
                )}
                {r.note && (
                  <p className="small" style={{ whiteSpace: 'pre-wrap', margin: '4px 0 0' }}>
                    {r.note}
                  </p>
                )}
                {r.admin_note && (
                  <p className="small" style={{ whiteSpace: 'pre-wrap', margin: '4px 0 0' }}>
                    <strong>{R.reply}</strong>
                    {r.admin_note}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
