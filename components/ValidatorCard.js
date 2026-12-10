import Image from 'next/image';
import { SITE } from '@/lib/site';
import { getContent } from '@/lib/content';

// Machine card: photo and price left, paper rolls right (owner, 2026-12-02; conditions moved into the form, 2026-12-10)
export default function ValidatorCard({ lang = 'ja' }) {
  const c = getContent(lang);
  const v = c.validator;
  return (
    <div className="card validator">
      <div className="validator-photo">
        {/* Photo cut out from its background (owner, 2026-12-10) */}
        <Image src="/images/qr-validator-cut.png" alt={v.alt} width={212} height={193} sizes="(min-width: 760px) 240px, 160px" />
        {/* Price in the same style as the roll prices (owner, 2026-12-10) */}
        <p className="validator-price supply-price nowrap">
          <strong className="num">{c.yen(SITE.validatorPrice)}</strong>{' '}
          <span className="small">{v.priceNote}</span>
        </p>
      </div>
      <div className="validator-text">
        <h3 className="validator-name">{v.name}</h3>
        {v.paper && (
          <>
            <p className="small" style={{ margin: '8px 0 10px' }}>
              {v.paper.text}
            </p>
            {/* The two sets side by side: picture, name, price; no shop buttons (owner, 2026-12-10) */}
            <ul className="supply-rows">
              {v.paper.items.map((x) => (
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
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}
