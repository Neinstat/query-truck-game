import { useEffect, useState } from 'react';
import type { HintGuide as Guide, TruckBridge } from '../game/truck/bridge';
import type { UiText } from '../i18n';

/**
 * Where to look (owner, 3 Dec 2026; replaces the "answer at the fridge" line in the customer's bubble): over the picture, a
 * marker at the object to use with its name, and, when it is out of view, an arrow at the screen's edge that points the way
 * to turn. When the dot is on it, it says to press E. Never takes the mouse; turned off with the lightbulb.
 */
export function HintGuide({ bridge, t, touch }: { bridge: TruckBridge; t: UiText; touch: boolean }) {
  const [guide, setGuide] = useState<Guide | null>(null);
  useEffect(() => bridge.on('hintGuide', setGuide), [bridge]);
  if (!guide || guide.id === 'customer') return null;
  const name = t.truckThings[guide.id];
  if (guide.onScreen) {
    return (
      <div className="hint-layer" aria-hidden="true">
        <div className={guide.centred ? 'hint-pin hint-pin-on' : 'hint-pin'} style={{ left: `${guide.x * 100}%`, top: `${guide.y * 100}%` }}>
          <span className="hint-label">
            {guide.centred ? `${touch ? t.touchUse : 'E'}: ${name}` : `${t.hintGo}: ${name}`}
          </span>
        </div>
      </div>
    );
  }
  // Off screen: an arrow at the edge, towards the object; screen y grows downwards, so up is minus.
  const x = 0.5 + guide.dx * 0.43;
  const y = 0.5 - guide.dy * 0.36;
  const angle = Math.atan2(-guide.dy, guide.dx);
  return (
    <div className="hint-layer" aria-hidden="true">
      <div className="hint-edge" style={{ left: `${x * 100}%`, top: `${y * 100}%` }}>
        <span className="hint-edge-arrow" style={{ transform: `rotate(${angle}rad)` }} />
        <span className="hint-label hint-label-edge">{name}</span>
      </div>
    </div>
  );
}
