'use client';

// Small map beside the sign card in step 6 (owner, 2026-12-16 "+++"): the car park (P) and a pin at the address the
// shop entered in step 1. Tiles: 地理院タイル (GSI, credit line only, no application: gsi.go.jp/LAW/2930-qa.html
// Q1-12); the address is turned into a point by GSI's address search, from the visitor's browser.
import { useEffect, useRef, useState } from 'react';
import { CAR_PARK, STATION, TILE, worldPx, fitZoom, centerPx } from '@/lib/map-tiles';

const TILES = 'https://cyberjapandata.gsi.go.jp/xyz/std';
const SEARCH = 'https://msearch.gsi.go.jp/address-search/AddressSearch?q=';

export default function SignMap({ s, address, name, onState = () => {} }) {
  const box = useRef(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  // shop: undefined = no address yet, null = not found, {lat, lng} = found
  const [shop, setShop] = useState(undefined);

  useEffect(() => {
    const el = box.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // The address is looked up a moment after typing stops
  useEffect(() => {
    const q = String(address || '').trim();
    if (q.length < 4) {
      setShop(undefined);
      return undefined;
    }
    const ctl = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(SEARCH + encodeURIComponent(q), { signal: ctl.signal });
        const list = res.ok ? await res.json() : [];
        const c = Array.isArray(list) && list[0]?.geometry?.coordinates;
        setShop(c ? { lat: Number(c[1]), lng: Number(c[0]) } : null);
      } catch (e) {
        if (e?.name !== 'AbortError') setShop(null);
      }
    }, 700);
    return () => {
      clearTimeout(timer);
      ctl.abort();
    };
  }, [address]);

  useEffect(() => {
    onState(shop === undefined ? 'wait' : shop === null ? 'miss' : 'found');
  }, [shop, onState]);

  const { w, h } = size;
  // The car park, 谷塚駅 and the shop are always in view (owner, 2026-12-17 "zoom out until Yatsuka station is shown")
  const points = shop ? [CAR_PARK, STATION, shop] : [CAR_PARK, STATION];
  const z = fitZoom(points, w, h);
  const P = worldPx(CAR_PARK, z);
  const S = shop ? worldPx(shop, z) : null;
  const { x: cx, y: cy } = centerPx(points, z);
  const left = cx - w / 2;
  const top = cy - h / 2;
  const tiles = [];
  if (w && h) {
    const max = 2 ** z;
    for (let ty = Math.floor(top / TILE); ty <= Math.floor((top + h) / TILE); ty++) {
      if (ty < 0 || ty >= max) continue;
      for (let tx = Math.floor(left / TILE); tx <= Math.floor((left + w) / TILE); tx++) {
        tiles.push(
          <img key={`${tx}-${ty}`} src={`${TILES}/${z}/${((tx % max) + max) % max}/${ty}.png`} alt="" width={TILE} height={TILE} style={{ left: tx * TILE - left, top: ty * TILE - top }} />,
        );
      }
    }
  }
  const at = (p) => ({ left: p.x - left, top: p.y - top });

  return (
    <div className="sign-map">
      <div className="sign-map-box" ref={box} lang="ja">
        {tiles}
        {w > 0 && (
          <span className="sign-map-pin is-park" style={at(P)}>
            P {s.mapPark}
          </span>
        )}
        {S && w > 0 && (
          <span className={`sign-map-pin is-shop${Math.abs(S.x - P.x) < 120 && Math.abs(S.y - P.y) < 40 ? ' is-below' : ''}`} style={at(S)}>
            {name || s.mapShop}
          </span>
        )}
      </div>
    </div>
  );
}

/** The line under the map: where the position comes from, or why there is none, and the credit. */
export function SignMapNote({ s, state }) {
  return (
    <p className="small muted sign-map-note">
      {state === 'miss' ? s.mapMiss : state === 'wait' ? s.mapWait : s.mapNote}{' '}
      <span className="nowrap">
        {s.mapCredit}
        <a href="https://maps.gsi.go.jp/development/ichiran.html" target="_blank" rel="noopener">
          {s.mapSource}
        </a>
      </span>
    </p>
  );
}
