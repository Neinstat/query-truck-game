import { useEffect, useState } from 'react';
import type { UiText } from '../i18n';
import { phaseAt, tripDuration, type TripPhase } from './homeTrip';

/** The little house, drawn the same way for the evening arrival and the morning map. */
export function HomeScene({ tone, windowLit, children }: { tone: 'dusk' | 'night' | 'morning'; windowLit: boolean; children?: React.ReactNode }) {
  const sky = { dusk: ['#f2a65a', '#6b4f8a'], night: ['#1c2440', '#2f3a66'], morning: ['#9fd8f0', '#fbe6b0'] }[tone];
  return (
    <svg className={`home-art home-${tone}`} viewBox="0 0 160 90" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id={`sky-${tone}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={sky[0]} />
          <stop offset="1" stopColor={sky[1]} />
        </linearGradient>
      </defs>
      <rect width="160" height="90" fill={`url(#sky-${tone})`} />
      {tone === 'night' && [[12, 10], [30, 22], [52, 8], [88, 14], [120, 9], [148, 24], [70, 26]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="0.7" fill="#fff6d6" />)}
      {tone === 'night' && <circle cx="132" cy="16" r="5" fill="#fff3c4" />}
      {tone === 'dusk' && <circle cx="132" cy="52" r="8" fill="#ffd27a" />}
      {tone === 'morning' && <circle cx="130" cy="30" r="8" fill="#fff0a8" />}
      <rect y="62" width="160" height="28" fill={tone === 'morning' ? '#8fbf6a' : '#4d7a45'} />
      <rect y="72" width="160" height="10" fill="#8b8a92" />
      <rect y="76.5" width="160" height="0.8" fill="#f2c94c" opacity="0.8" />
      {/* the house */}
      <rect x="98" y="38" width="48" height="28" fill="#f4e2c0" stroke="#25304f" strokeWidth="1" />
      <polygon points="94,39 122,20 150,39" fill="#c45a3c" stroke="#25304f" strokeWidth="1" />
      <rect x="104" y="46" width="12" height="11" fill={windowLit ? '#ffd86b' : '#33405f'} stroke="#25304f" strokeWidth="0.8" />
      <rect x="127" y="48" width="9" height="18" fill="#7a4a2b" stroke="#25304f" strokeWidth="0.8" />
      <rect x="132" y="22" width="5" height="9" fill="#a8482e" stroke="#25304f" strokeWidth="0.8" />
      <rect x="90" y="60" width="62" height="3" fill="#7d6a4a" />
      {children}
    </svg>
  );
}

/** A tiny side view of the truck for the trip. */
export function MiniTruck({ lit }: { lit: boolean }) {
  return (
    <g>
      <rect x="0" y="-13" width="22" height="13" rx="1.5" fill="#fffaf0" stroke="#25304f" strokeWidth="0.8" />
      <rect x="0" y="-6" width="22" height="2.2" fill="#e4573d" />
      <rect x="22" y="-9.5" width="8" height="9.5" rx="1.5" fill="#e4573d" stroke="#25304f" strokeWidth="0.8" />
      <rect x="24.5" y="-8" width="4.2" height="3.6" fill="#bfe3f2" stroke="#25304f" strokeWidth="0.4" />
      <rect x="4" y="-11" width="10" height="3.6" fill="#33405f" stroke="#25304f" strokeWidth="0.4" />
      <rect x="2" y="-15" width="18" height="1.8" fill="#7ac2b6" stroke="#25304f" strokeWidth="0.4" />
      <circle cx="6" cy="0.5" r="2.4" fill="#25304f" />
      <circle cx="25" cy="0.5" r="2.4" fill="#25304f" />
      {lit && <polygon points="30,-3 46,-6 46,1 30,0" fill="#ffe9a0" opacity="0.45" />}
    </g>
  );
}

/**
 * The trip home (9.17): drive along the road to the house, arrive, go to sleep, wake up. Calls `onDone`
 * when the morning has come; the page then loads the next day, which opens at home with the map.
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
  const parked = phase !== 'drive';
  return (
    <div className={`home-trip phase-${phase}${reduced ? ' reduced' : ''}`} role="status" aria-live="polite" style={{ ['--trip-total' as string]: `${tripDuration(reduced)}ms` }}>
      <HomeScene tone={tone} windowLit={phase === 'arrive' || phase === 'drive'}>
        {[10, 44, 70].map((x) => (
          <g key={x} transform={`translate(${x} 62)`}>
            <rect x="-0.5" y="-9" width="1" height="9" fill="#25304f" />
            <circle cy="-10" r="1.6" fill={tone === 'night' || tone === 'dusk' ? '#ffe39a' : '#d8d2c0'} />
          </g>
        ))}
        {[24, 58].map((x) => (
          <g key={x} transform={`translate(${x} 62)`}>
            <rect x="-0.8" y="-4" width="1.6" height="4" fill="#7a4a2b" />
            <circle cy="-7" r="4.2" fill="#3f7a3c" />
            <circle cx="-2" cy="-5" r="2.8" fill="#4f8a49" />
          </g>
        ))}
        <g className={`trip-truck ${parked ? 'parked' : 'driving'}`}>
          <MiniTruck lit={phase === 'drive'} />
        </g>
      </HomeScene>
      <div className="trip-fade" />
      <p className="trip-text">
        {phase === 'drive' && t.tripDrive}
        {phase === 'arrive' && t.tripArrive}
        {phase === 'sleep' && <>💤 {t.tripSleep}</>}
        {phase === 'sleep' && <span className="trip-goal">{t.tripDreams[nextDay % t.tripDreams.length]}</span>}
        {phase === 'sleep' && goalText && <span className="trip-goal">🎯 {goalText}</span>}
        {phase === 'morning' && t.tripMorning(nextDay)}
      </p>
    </div>
  );
}
