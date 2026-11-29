import { useState } from 'react';
import { HomeScene, MiniTruck } from './HomeTrip';
import type { UiText } from '../i18n';
import type { Lang } from '../sql-core/feedback';
import { BUSY_LABEL, dailyEvent, isUnlocked, payLabel, PLACE_RULES } from '../sql-core/truck/map';
import { PLACES, type PlaceId } from '../sql-core/truck/places';

/**
 * Where each stop sits on the map, as a percentage of the map picture (owner's sketch, 28 Nov 2026:
 * home top left, the harbour on the water at the bottom left, the square top right, the skatepark right).
 */
export const MAP_SPOTS: Record<PlaceId | 'home', { x: number; y: number }> = {
  home: { x: 14, y: 40 },
  park: { x: 38, y: 50 },
  school: { x: 50, y: 20 },
  square: { x: 74, y: 30 },
  skatepark: { x: 80, y: 68 },
  harbour: { x: 20, y: 72 },
};

/** Roads between the stops, drawn under the pins (same percentages; the map picture is 100 × 62.5 units). */
const ROADS: [keyof typeof MAP_SPOTS, keyof typeof MAP_SPOTS][] = [
  ['home', 'park'],
  ['park', 'school'],
  ['school', 'square'],
  ['park', 'skatepark'],
  ['home', 'harbour'],
  ['square', 'skatepark'],
];

const at = (id: keyof typeof MAP_SPOTS) => ({ x: MAP_SPOTS[id].x, y: MAP_SPOTS[id].y * 0.625 });

/**
 * The morning map (9.6, redrawn 9.13): a real map of the city. The truck is at home; tap a place to see
 * the route and what it pays, then drive there. Places that are not open yet are locked with the day they open.
 */
export function MapScreen({
  dayNumber,
  date,
  goalText = null,
  suggested,
  lang,
  t,
  onChoose,
}: {
  dayNumber: number;
  /** Today's date: a town event is picked from it (9.19). */
  date: string;
  /** The next upgrade to save for (9.19). */
  goalText?: string | null;
  /** The place the fixed rotation would have picked: preselected. */
  suggested: PlaceId;
  lang: Lang;
  t: UiText;
  onChoose: (place: PlaceId) => void;
}) {
  const [picked, setPicked] = useState<PlaceId>(isUnlocked(suggested, dayNumber) ? suggested : 'park');
  const place = PLACES.find((p) => p.id === picked)!;
  const rule = PLACE_RULES[picked];
  const event = dailyEvent(date);
  const eventPlace = event && isUnlocked(event.place, dayNumber) ? PLACES.find((p) => p.id === event.place)! : null;
  const from = at('home');
  const to = at(picked);
  return (
    <div className="map-screen" role="dialog" aria-label={t.mapTitle}>
      {/* The morning starts at home (9.17): the house and the truck outside, behind the map. */}
      <HomeScene tone="morning" windowLit={false}>
        <g transform="translate(78 79)"><MiniTruck lit={false} /></g>
      </HomeScene>
      <div className="map-view">
        <header className="map-header">
          <p className="week-card-kicker">{t.mapKicker}</p>
          <h2 className="map-title">{t.mapTitle}</h2>
          {event && eventPlace && <p className="map-event">🎉 {t.eventToday(event.name[lang], eventPlace.name[lang], payLabel(event.place, date))}</p>}
          {goalText && <p className="map-goal">🎯 {goalText}</p>}
        </header>
        <div className="map-board">
          <svg className="map-art" viewBox="0 0 100 62.5" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
            <rect width="100" height="62.5" fill="#8fbf6a" />
            <path d="M0 47 Q10 45 22 48 T46 47 L46 62.5 L0 62.5 Z" fill="#4f93c9" />
            <path d="M0 49 Q10 47 22 50 T46 49" fill="none" stroke="#a9d3ef" strokeWidth="0.5" strokeDasharray="2 2" />
            {[[6, 10], [28, 8], [62, 12], [90, 10], [58, 40], [92, 50], [66, 55], [34, 28], [8, 28], [86, 30]].map(([x, y]) => (
              <g key={`${x}-${y}`} transform={`translate(${x} ${y})`}>
                <circle r="2.1" fill="#4f8a47" />
                <circle cy="-1.2" r="1.4" fill="#5fa055" />
              </g>
            ))}
            {ROADS.map(([a, b]) => (
              <line key={`${a}-${b}`} x1={at(a).x} y1={at(a).y} x2={at(b).x} y2={at(b).y} stroke="#e9dcc0" strokeWidth="2.2" strokeLinecap="round" />
            ))}
            {ROADS.map(([a, b]) => (
              <line key={`d${a}-${b}`} x1={at(a).x} y1={at(a).y} x2={at(b).x} y2={at(b).y} stroke="#b9a37a" strokeWidth="0.25" strokeDasharray="1.2 1.2" />
            ))}
            {picked && <line x1={from.x} y1={from.y} x2={to.x} y2={to.y} stroke="#e4573d" strokeWidth="0.9" strokeDasharray="2 1.4" strokeLinecap="round" />}
          </svg>
          <div className="map-pin map-home" style={{ left: `${MAP_SPOTS.home.x}%`, top: `${MAP_SPOTS.home.y}%` }}>
            <span className="map-pin-icon" aria-hidden="true">🏠</span>
            <span className="map-pin-name">{t.mapHome}</span>
            <span className="map-here">🚚 {t.mapHere}</span>
          </div>
          {PLACES.map((p) => {
            const open = isUnlocked(p.id, dayNumber);
            return (
              <button
                key={p.id}
                type="button"
                className={`map-pin${picked === p.id ? ' picked' : ''}${open ? '' : ' locked'}`}
                style={{ left: `${MAP_SPOTS[p.id].x}%`, top: `${MAP_SPOTS[p.id].y}%` }}
                aria-pressed={picked === p.id}
                aria-disabled={!open}
                onClick={() => open && setPicked(p.id)}
              >
                <span className="map-pin-icon" aria-hidden="true">{open ? p.icon : '🔒'}</span>
                {open && event?.place === p.id && <span className="map-pin-event" title={event.name[lang]}>🎉</span>}
                <span className="map-pin-name">{p.name[lang]}</span>
                {!open && <span className="map-pin-lock">{t.mapLocked(PLACE_RULES[p.id].unlockDay)}</span>}
              </button>
            );
          })}
        </div>
        <footer className="map-detail">
          <div className="map-detail-text">
            <strong>
              {place.icon} {place.name[lang]}
            </strong>
            <span>{place.blurb[lang]}</span>
            <span className="map-detail-pay">
              <em>{BUSY_LABEL[rule.busy][lang]}</em> · {t.mapPay(payLabel(picked, date))}
            </span>
          </div>
          <button type="button" className="week-card-go" onClick={() => onChoose(picked)} autoFocus>
            {t.mapGo}
          </button>
        </footer>
      </div>
    </div>
  );
}
