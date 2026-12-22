// The shop's position on the approved map (sketch 8, owner 2026-12-22): one image of the area of lib/map-tiles.js,
// the same on the application form, the admin partner page and page 2 of the sticker PDF, with an orange pin and
// the shop's name when the shop is inside it (owner, 2026-12-17). The credit goes under the map, outside this box.
import { AREA_IMAGE, areaSpot } from '@/lib/map-tiles';

const pct = (v) => `${(v * 100).toFixed(3)}%`;

export default function AreaMap({ point, name }) {
  const spot = areaSpot(point);
  return (
    <div className="sign-map-box area-map" lang="ja">
      <img className="area-map-img" src={AREA_IMAGE} alt="" width="1100" height="1100" />
      {spot && (
        <span className="sign-map-shop" style={{ left: pct(spot.fx), top: pct(spot.fy) }}>
          <span className="sign-map-tag">{name}</span>
          <svg className="sign-map-mark" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13a7 7 0 0 0-7-7zm0 9.6A2.6 2.6 0 1 1 12 6.4a2.6 2.6 0 0 1 0 5.2z" fill="currentColor" stroke="#fff" strokeWidth="1" />
          </svg>
        </span>
      )}
    </div>
  );
}
