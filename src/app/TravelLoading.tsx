import { useEffect, useState } from 'react';
import type { UiText } from '../i18n';
import type { Lang } from '../sql-core/feedback';
import { PLACES } from '../sql-core/truck/places';
import { PixelStreet } from './PixelStreet';
import type { LoadingKind } from './useTruckShift';

/**
 * The loading screen between days and places (9.21, owner: it showed the inside of the truck and was boring): a
 * pixel street with the truck driving, a line about where it is going, a stepped loading bar and a tip about SQL.
 * It only shows while the page really is loading; it is the same street the morning map is drawn on.
 */
export function TravelLoading({ kind, lang, t }: { kind: LoadingKind; lang: Lang; t: UiText }) {
  const [tip, setTip] = useState(0);
  useEffect(() => {
    const timer = window.setInterval(() => setTip((n) => n + 1), 2600);
    return () => window.clearInterval(timer);
  }, []);
  const place = kind.kind === 'park' ? PLACES.find((p) => p.id === kind.place) : undefined;
  const line = kind.kind === 'park' && place ? t.loadingPark(place.name[lang]) : kind.kind === 'morning' ? t.loadingMorning : t.loadingAgain;
  return (
    <div className="loading-screen" role="status" aria-live="polite">
      <PixelStreet tone="morning" windowLit={false} truck="driving" />
      <div className="px-box loading-box">
        <p className="px-box-line">{line}</p>
        <div className="px-bar" aria-hidden="true">
          <span />
        </div>
        <p className="px-box-sub">💡 {t.loadingTips[tip % t.loadingTips.length]}</p>
      </div>
    </div>
  );
}
