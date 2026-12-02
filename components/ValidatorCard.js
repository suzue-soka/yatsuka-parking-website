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
          <p className="small" style={{ margin: '8px 0 14px' }}>
            {v.paper.text}
            {/* Each price links to its own page in the Amano shop (owner, 2026-12-02) */}
            {v.paper.prices.map((x, i) => (
              <span key={x}>
                {i > 0 && v.paper.sep}
                <a className="nowrap" href={SITE.paperRollUrls[i]} target="_blank" rel="noopener noreferrer">
                  {x}
                </a>
              </span>
            ))}
            {v.paper.tax}
          </p>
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
