'use client';

// Small map beside the sign card in step 6 (owner, 2026-12-16 "+++"), with a pin at the address the shop entered in
// step 1. The map is the approved sketch 8 (components/AreaMap.js, owner 2026-12-22); the address is turned into a
// point by GSI's address search, from the visitor's browser.
import { useEffect, useState } from 'react';
import AreaMap from '@/components/AreaMap';
import { AREA_CREDIT } from '@/lib/map-tiles';

const SEARCH = 'https://msearch.gsi.go.jp/address-search/AddressSearch?q=';

export default function SignMap({ s, address, name, onState = () => {} }) {
  // shop: undefined = no address yet, null = not found, {lat, lng} = found
  const [shop, setShop] = useState(undefined);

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

  return (
    <div className="sign-map">
      <AreaMap point={shop || null} name={name || s.mapShop} />
    </div>
  );
}

/** The line under the map: where the position comes from, or why there is none, and the credit. */
export function SignMapNote({ s, state }) {
  return (
    <p className="small muted sign-map-note">
      {state === 'miss' ? s.mapMiss : state === 'wait' ? s.mapWait : s.mapNote}{' '}
      <span className="map-credit" lang="ja">
        {AREA_CREDIT}
      </span>
    </p>
  );
}
