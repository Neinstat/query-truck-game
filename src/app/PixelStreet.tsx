import { useEffect, useRef } from 'react';
/** The sprite is drawn finer than the street, so it is shown at about this share of its size (a car is not wider than a house). */
const TRUCK_SCREEN_SCALE = 0.72;
import { drawStreet, drawTruckSprite, STREET, TOWN_H, TOWN_W, TRUCK_H, TRUCK_W, type TownTone } from './pixel/town';

/**
 * The street at home, in the opening story's pixel style (9.20): a pixel backdrop that fills the screen, and the
 * truck as a pixel sprite on the road. `truck` is where it stands (scene pixels), or "driving" to play the drive
 * home (the CSS animation moves it with stepped, pixel-sized hops), or `null` for no truck.
 */
export function PixelStreet({ tone, windowLit, truck, lit = false }: { tone: TownTone; windowLit: boolean; truck: 'parked' | 'driving' | null; lit?: boolean }) {
  const street = useRef<HTMLCanvasElement>(null);
  const sprite = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (street.current) drawStreet(street.current, tone, windowLit);
  }, [tone, windowLit]);
  useEffect(() => {
    if (sprite.current) drawTruckSprite(sprite.current, lit);
  }, [lit, truck]);
  const w = TRUCK_W + (lit ? 14 : 0);
  return (
    <div className="px-stage" aria-hidden="true">
      <canvas ref={street} className="px-street" />
      {truck && (
        <canvas
          ref={sprite}
          className={`px-truck px-truck-${truck}`}
          style={{ width: `${(w / TOWN_W) * 100 * TRUCK_SCREEN_SCALE}%`, top: `${((STREET.roadY + 4) / TOWN_H) * 100}%`, ['--park-x' as string]: `${(STREET.parkX / TOWN_W) * 100}%`, aspectRatio: `${w} / ${TRUCK_H}` }}
        />
      )}
    </div>
  );
}
