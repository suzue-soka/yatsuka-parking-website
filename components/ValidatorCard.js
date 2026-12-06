import Image from 'next/image';
import { SITE } from '@/lib/site';
import { getContent } from '@/lib/content';
import { programText } from '@/lib/content/program';
import { href } from '@/lib/i18n';

// Machine and main conditions in one card: photo left, text right (owner, 2026-12-02)
export default function ValidatorCard({ lang = 'ja' }) {
  const c = getContent(lang);
  const v = c.validator;
  const t = programText(lang);
  return (
    <div className="card validator">
      <div className="validator-photo">
        <Image src={SITE.validatorImage} alt={v.alt} width={440} height={440} sizes="(min-width: 760px) 280px, 70vw" />
        <p className="validator-price">
          <strong className="num nowrap">{c.yen(SITE.validatorPrice)}</strong>{' '}
          <span className="small">{v.priceNote}</span>
        </p>
      </div>
      <div className="validator-text">
        <h3 className="validator-name">{v.name}</h3>
        <ul className="validator-points">
          {v.points.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
        {v.paper && (
          <>
            <p className="small" style={{ margin: '8px 0 10px' }}>
              {v.paper.text}
            </p>
            {/* One row per set: picture, name, price, button to its own page in the Amano shop
                (owner, 2026-12-02; row style after the shop's own list, owner, 2026-12-06) */}
            <ul className="supply-rows">
              {v.paper.items.map((x, i) => (
                <li className="supply-row" key={x.name}>
                  <svg className="supply-pic" viewBox="0 0 48 48" aria-hidden="true">
                    <rect x="1" y="1" width="46" height="46" rx="10" className="supply-pic-bg" />
                    <path d="M27 13h9a2 2 0 0 1 2 2v18l-3-2-3 2-3-2-2 1.3" />
                    <circle cx="20" cy="24" r="11" />
                    <circle cx="20" cy="24" r="3.5" />
                  </svg>
                  <div className="supply-info">
                    <span className="supply-name">{x.name}</span>
                    <span className="supply-price nowrap">
                      <strong className="num">{x.price}</strong>{' '}
                      <span className="small">{v.priceNote}</span>
                    </span>
                  </div>
                  <a
                    className="btn btn-primary supply-btn"
                    href={SITE.paperRollUrls[i]}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`${x.name} ${v.paper.cta}`}
                  >
                    {v.paper.cta}
                    <svg className="ext-icon" viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M10 5H6a1 1 0 0 0-1 1v12a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-4" />
                      <path d="M14 4h6v6" />
                      <path d="M20 4l-9 9" />
                    </svg>
                  </a>
                </li>
              ))}
            </ul>
          </>
        )}
        <h3 className="validator-cond-title">{t.conditionsTitle}</h3>
        <ul className="validator-cond">
          {t.conditions.map((x) => (
            <li key={x}>{x}</li>
          ))}
        </ul>
        <p className="small" style={{ margin: '12px 0 0' }}>
          <a href={href(lang, '/partners/terms')}>{t.termsLink}</a>
        </p>
      </div>
    </div>
  );
}
