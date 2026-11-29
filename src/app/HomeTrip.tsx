import { useEffect, useState } from 'react';
import type { UiText } from '../i18n';
import { PixelStreet } from './PixelStreet';
import { phaseAt, type TripPhase } from './homeTrip';

/**
 * The trip home (9.17, redrawn in pixel art in 9.20): the truck drives along the road to the house, arrives, the
 * player goes to bed, and the morning comes. Calls `onDone` when the morning has come; the page then loads the next
 * day, which opens at home with the map.
 */
export function HomeTrip({ t, nextDay, goalText, onDone }: { t: UiText; nextDay: number; goalText?: string | null; onDone: () => void }) {
  const reduced = useState(() => typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches)[0];
  const [phase, setPhase] = useState<TripPhase>('drive');
  useEffect(() => {
    const start = performance.now();
    const timer = window.setInterval(() => {
      const p = phaseAt(performance.now() - start, reduced);
      if (p === null) {
        window.clearInterval(timer);
        onDone();
      } else setPhase(p);
    }, 80);
    return () => window.clearInterval(timer);
    // The trip runs once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const tone = phase === 'drive' ? 'dusk' : phase === 'morning' ? 'morning' : 'night';
  return (
    <div className={`home-trip phase-${phase}${reduced ? ' reduced' : ''}`} role="status" aria-live="polite">
      <PixelStreet tone={tone} windowLit={phase === 'arrive' || phase === 'drive'} truck={phase === 'drive' ? 'driving' : 'parked'} lit={phase === 'drive'} />
      <div className="trip-fade" />
      {phase === 'sleep' && (
        <div className="trip-zzz" aria-hidden="true">
          <span>z</span>
          <span>Z</span>
          <span>Z</span>
        </div>
      )}
      <div className="px-box trip-text">
        <p className="px-box-line">
          {phase === 'drive' && t.tripDrive}
          {phase === 'arrive' && t.tripArrive}
          {phase === 'sleep' && t.tripSleep}
          {phase === 'morning' && t.tripMorning(nextDay)}
        </p>
        {phase === 'sleep' && <p className="px-box-sub">{t.tripDreams[nextDay % t.tripDreams.length]}</p>}
        {phase === 'sleep' && goalText && <p className="px-box-sub px-box-goal">🎯 {goalText}</p>}
      </div>
    </div>
  );
}
