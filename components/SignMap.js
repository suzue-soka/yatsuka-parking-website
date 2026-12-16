'use client';

// Small map beside the sign card in step 6 (owner, 2026-12-16 "+++"): centred on the car park (no tag), with 谷塚駅 in view and a pin at the address the
// shop entered in step 1. Tiles: 地理院タイル (GSI, credit line only, no application: gsi.go.jp/LAW/2930-qa.html
// Q1-12); the address is turned into a point by GSI's address search, from the visitor's browser.
import { useEffect, useRef, useState } from 'react';
import { CAR_PARK, TILE, worldPx } from '@/lib/map-tiles';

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
  // Centred on the car park; the zoom does not change with the shop's address (owner, 2026-12-17 "don't
  // change the zoom of the map"); only the shop has a tag
  // One zoom on every screen, as on a computer (owner, 2026-12-17 "more closer no shop is so far away")
  const z = 16;
  const { x: cx, y: cy } = worldPx(CAR_PARK, z);
  const S = shop ? worldPx(shop, z) : null;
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
        {S && w > 0 && S.x - left >= 0 && S.x - left <= w && S.y - top >= 0 && S.y - top <= h && (
          /* An orange pin at the shop, its name in a small tag above it (owner, 2026-12-17) */
          <span className="sign-map-shop" style={at(S)}>
            <span className="sign-map-tag">{name || s.mapShop}</span>
            <svg className="sign-map-mark" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13a7 7 0 0 0-7-7zm0 9.6A2.6 2.6 0 1 1 12 6.4a2.6 2.6 0 0 1 0 5.2z" fill="currentColor" stroke="#fff" strokeWidth="1" />
            </svg>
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
