'use client';

// The shop's pin on the approved map, moved by hand on the admin partner page (owner, 2026-12-25): shops in one
// building (Docomo 1F, ZELE 2F) get the same point from the address search. Drag the pin with a mouse or a finger,
// or pick it and use the arrow keys (Shift = bigger steps); then save. The saved point is used here and on page 2
// of the sticker PDF. The map and its look are the approved ones (components/AreaMap.js, sketch 8).
import { useRef, useState } from 'react';
import SubmitButton, { NoEnter } from '@/components/SubmitButton';
import { AREA_IMAGE, areaSpot, areaPoint } from '@/lib/map-tiles';
import { saveMapPin, clearMapPin } from './map-pin-actions';

const pct = (v) => `${(v * 100).toFixed(3)}%`;
const clamp = (v) => Math.min(1, Math.max(0, v));
// Arrow key step as a share of the map side (460 m): about 1.8 m, with Shift about 9 m
const STEP = 0.004;

export default function PinMover({ id, point, name, moved, addressChanged = false, T }) {
  const start = areaSpot(point);
  const [spot, setSpot] = useState(start);
  const box = useRef(null);
  const grab = useRef(null);
  const dirty = !!(spot && start && (spot.fx !== start.fx || spot.fy !== start.fy));

  const down = (e) => {
    if (!spot || !box.current) return;
    const r = box.current.getBoundingClientRect();
    // Keep the distance between the finger and the pin's tip, so the pin does not jump
    grab.current = { r, dx: e.clientX - (r.left + spot.fx * r.width), dy: e.clientY - (r.top + spot.fy * r.height) };
    e.currentTarget.setPointerCapture(e.pointerId);
    e.preventDefault();
  };
  const move = (e) => {
    const g = grab.current;
    if (!g) return;
    setSpot({ fx: clamp((e.clientX - g.dx - g.r.left) / g.r.width), fy: clamp((e.clientY - g.dy - g.r.top) / g.r.height) });
  };
  const up = () => {
    grab.current = null;
  };
  const key = (e) => {
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!d || !spot) return;
    e.preventDefault();
    const s = STEP * (e.shiftKey ? 5 : 1);
    setSpot({ fx: clamp(spot.fx + d[0] * s), fy: clamp(spot.fy + d[1] * s) });
  };

  const at = spot ? areaPoint(spot) : null;
  return (
    <>
      <div className="sign-map-box area-map" lang="ja" ref={box}>
        <img className="area-map-img" src={AREA_IMAGE} alt="" width="1100" height="1100" />
        {spot && (
          <button
            type="button"
            className="sign-map-shop pin-drag"
            style={{ left: pct(spot.fx), top: pct(spot.fy) }}
            aria-label={T.pinLabel}
            onPointerDown={down}
            onPointerMove={move}
            onPointerUp={up}
            onPointerCancel={up}
            onKeyDown={key}
          >
            <span className="sign-map-tag">{name}</span>
            <svg className="sign-map-mark" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13a7 7 0 0 0-7-7zm0 9.6A2.6 2.6 0 1 1 12 6.4a2.6 2.6 0 0 1 0 5.2z" fill="currentColor" stroke="#fff" strokeWidth="1" />
            </svg>
          </button>
        )}
      </div>
      {spot && (
        <>
          <p className="small muted pin-help">{T.pinHelp}</p>
          <div className="pin-actions">
            {/* Saving again also keeps a moved pin after the address changed (the warning goes away) */}
            {(dirty || addressChanged) && (
              <form action={saveMapPin}>
                <NoEnter />
                <input type="hidden" name="id" value={id} />
                <input type="hidden" name="lat" value={at.lat} />
                <input type="hidden" name="lng" value={at.lng} />
                <SubmitButton>{T.pinSave}</SubmitButton>
              </form>
            )}
            {dirty && (
              <button type="button" className="btn btn-line" onClick={() => setSpot(start)}>
                {T.pinUndo}
              </button>
            )}
            {moved && !dirty && (
              <form action={clearMapPin}>
                <NoEnter />
                <input type="hidden" name="id" value={id} />
                <SubmitButton className="btn btn-line">{T.pinReset}</SubmitButton>
              </form>
            )}
          </div>
        </>
      )}
    </>
  );
}
