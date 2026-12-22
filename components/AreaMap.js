// One static map of a shop's position (owner, 2026-12-22 "+++"): the fixed area of lib/map-tiles.js (about
// 800 m wide, centred on the car park), the same on every screen and on page 2 of the sticker PDF, so shops can
// be compared when their marks go on the map sign. Centred on the car park without a tag, as on the application
// form (owner, 2026-12-17). Drawn on the server: tiles and pin are placed in percent.
import { CAR_PARK, TILE, AREA_Z, worldPx, areaPx, areaSpot } from '@/lib/map-tiles';

const TILES = 'https://cyberjapandata.gsi.go.jp/xyz/std';
const pct = (v) => `${(v * 100).toFixed(3)}%`;

export default function AreaMap({ point, name }) {
  const z = AREA_Z;
  const c = worldPx(CAR_PARK, z);
  const { w, h } = areaPx(z);
  const left = c.x - w / 2;
  const top = c.y - h / 2;
  const tiles = [];
  for (let ty = Math.floor(top / TILE); ty <= Math.floor((top + h) / TILE); ty++) {
    for (let tx = Math.floor(left / TILE); tx <= Math.floor((left + w) / TILE); tx++) {
      tiles.push(
        <img
          key={`${tx}-${ty}`}
          src={`${TILES}/${z}/${tx}/${ty}.png`}
          alt=""
          style={{ left: pct((tx * TILE - left) / w), top: pct((ty * TILE - top) / h), width: pct(TILE / w), height: pct(TILE / h) }}
        />,
      );
    }
  }
  const spot = areaSpot(point, z);
  return (
    <div className="sign-map-box area-map" lang="ja">
      {tiles}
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
