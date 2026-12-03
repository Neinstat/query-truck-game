import { useEffect, useState } from 'react';
import type { HintRect, TruckBridge } from '../game/truck/bridge';
import type { UiText } from '../i18n';

/**
 * The hint outlines (owner, 3 Dec 2026): a flat white outline round the customer at the window and round the object to
 * use, with a small label, drawn over the picture so nothing can hide them or cut through them. It never takes the mouse.
 * Turned off with the lightbulb button next to the menu.
 */
export function HintFrames({ bridge, t }: { bridge: TruckBridge; t: UiText }) {
  const [rects, setRects] = useState<HintRect[]>([]);
  useEffect(() => bridge.on('hintRects', setRects), [bridge]);
  return (
    <div className="hint-layer" aria-hidden="true">
      {rects.map((r) => {
        const pad = 0.012;
        const label = r.id === 'customer' ? t.hintCustomer : `${t.hintGo}: ${t.truckThings[r.id]}`;
        return (
          <div
            key={r.id}
            className={r.id === 'customer' ? 'hint-frame hint-frame-customer' : 'hint-frame'}
            style={{ left: `${(r.x - pad) * 100}%`, top: `${(r.y - pad * 1.6) * 100}%`, width: `${(r.w + pad * 2) * 100}%`, height: `${(r.h + pad * 3.2) * 100}%` }}
          >
            <span className="hint-label">{label}</span>
          </div>
        );
      })}
    </div>
  );
}
