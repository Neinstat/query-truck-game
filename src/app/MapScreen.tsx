import { useEffect, useState } from 'react';
import { PixelStreet } from './PixelStreet';
import { HelpButton } from './HelpContext';
import type { CityMapShot } from '../game/truck/cityMap';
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

/**
 * The morning map (9.6, redrawn in pixel art in 9.20): the city drawn in the opening story's pixel style, on a
 * wooden board, at home. Tap a place to see the route and what it pays, then drive there. Places that are not
 * open yet are locked with the day they open.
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
  // The map is a photo of a small 3D city, taken once (game/truck/cityMap.ts); the pins sit where its buildings landed.
  const [shot, setShot] = useState<CityMapShot | null>(null);
  const [noShot, setNoShot] = useState(false);
  useEffect(() => {
    let alive = true;
    import('../game/truck/cityMap').then(({ renderCityMap }) => {
      // A short pause first, so the screen shows before the photo is taken.
      window.setTimeout(() => {
        if (!alive) return;
        const result = renderCityMap();
        if (result) setShot(result);
        else setNoShot(true);
      }, 40);
    });
    return () => {
      alive = false;
    };
  }, []);
  // The side pictures are photos of the real places (game/truck/placePhotos.ts). They are all taken before the map shows (and ahead of
  // time, while the day summary is on screen), so choosing a place never waits and never shows the old picture (owner, 10 Dec 2026).
  const [photosReady, setPhotosReady] = useState(false);
  const [taken, setTaken] = useState(0);
  useEffect(() => {
    let alive = true;
    import('../game/truck/placePhotos').then(({ preparePlacePhotos, placePhotosReady }) => {
      if (placePhotosReady()) return alive && setPhotosReady(true);
      preparePlacePhotos(() => alive && setTaken((n) => n + 1)).then(() => alive && setPhotosReady(true));
    });
    return () => {
      alive = false;
    };
  }, []);
  const [photoOf, setPhotoOf] = useState<(id: PlaceId) => string | null>(() => () => null);
  useEffect(() => {
    if (!photosReady) return;
    import('../game/truck/placePhotos').then(({ placePhoto }) => setPhotoOf(() => (id: PlaceId) => placePhoto(id)));
  }, [photosReady]);
  const spot = (id: keyof typeof MAP_SPOTS) => shot?.spots[id] ?? MAP_SPOTS[id];
  if (!photosReady || (!shot && !noShot)) {
    return (
      <div className="map-screen" role="dialog" aria-label={t.mapTitle}>
        <PixelStreet tone="morning" windowLit={false} truck="parked" />
        <div className="map-loading wood-panel" role="status">
          <h2>{t.mapLoading}</h2>
          <div className="map-progress" aria-hidden="true">
            <i style={{ width: `${Math.min(100, Math.round(((taken + (shot ? 1 : 0)) / (PLACES.length + 1)) * 100))}%` }} />
          </div>
        </div>
      </div>
    );
  }
  return (
    <div className="map-screen" role="dialog" aria-label={t.mapTitle}>
      <PixelStreet tone="morning" windowLit={false} truck="parked" />
      <div className="map-view">
        <header className="map-header wood-panel">
          <div className="map-header-top">
            <p className="week-card-kicker">{t.mapKicker}</p>
            <HelpButton topic="map" />
          </div>
          <h2 className="map-title">{t.mapTitle}</h2>
          {event && eventPlace && <p className="map-event">🎉 {t.eventToday(event.name[lang], eventPlace.name[lang], payLabel(event.place, date))}</p>}
          {goalText && <p className="map-goal">🎯 {goalText}</p>}
        </header>
        <div className="map-board wood-panel">
          {shot ? <img className="map-photo" src={shot.url} alt="" /> : <div className="map-photo map-photo-wait">{noShot ? '' : '…'}</div>}
          <div className="map-pins">
            <div className="map-pin map-home" style={{ left: `${spot('home').x}%`, top: `${spot('home').y}%` }}>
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
                  style={{ left: `${spot(p.id).x}%`, top: `${spot(p.id).y}%` }}
                  aria-pressed={picked === p.id}
                  aria-disabled={!open}
                  aria-label={p.name[lang]}
                  onClick={() => open && setPicked(p.id)}
                >
                  <span className="map-pin-name">{open ? p.name[lang] : `🔒 ${t.mapLocked(PLACE_RULES[p.id].unlockDay)}`}</span>
                  {open && event?.place === p.id && <span className="map-pin-event" title={event.name[lang]}>🎉</span>}
                </button>
              );
            })}
          </div>
        </div>
        <footer className="map-detail wood-panel">
          <div className="map-detail-icon" aria-hidden="true">
            {photoOf(picked) ? <img className="map-detail-photo" src={photoOf(picked) ?? ''} alt={place.name[lang]} /> : place.icon}
          </div>
          <div className="map-detail-text">
            <strong>{place.name[lang]}</strong>
            <span>{place.blurb[lang]}</span>
            <span className="map-detail-pay">
              <em>{BUSY_LABEL[rule.busy][lang]}</em> · {t.mapPay(payLabel(picked, date))}
            </span>
          </div>
          <button type="button" className="wood-button" onClick={() => onChoose(picked)} autoFocus>
            {t.mapGo}
          </button>
        </footer>
      </div>
    </div>
  );
}
