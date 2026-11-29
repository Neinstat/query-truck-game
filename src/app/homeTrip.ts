/**
 * The trip home at the end of a day (9.17, owner's request 29 Nov 2026): the truck really drives home,
 * the player goes to bed, and the next morning starts at home, where the map is chosen from.
 * Pure timing (tested); the pictures are in HomeTrip.tsx.
 */
export type TripPhase = 'drive' | 'arrive' | 'sleep' | 'morning';

/** How long each phase lasts, in milliseconds. */
export const TRIP_MS: Record<TripPhase, number> = { drive: 4200, arrive: 1600, sleep: 3000, morning: 1400 };
/** With reduced motion the trip is a short fade through the same phases. */
export const TRIP_MS_REDUCED: Record<TripPhase, number> = { drive: 700, arrive: 500, sleep: 1200, morning: 600 };

export const TRIP_ORDER: readonly TripPhase[] = ['drive', 'arrive', 'sleep', 'morning'];

export function tripDuration(reduced: boolean): number {
  const ms = reduced ? TRIP_MS_REDUCED : TRIP_MS;
  return TRIP_ORDER.reduce((sum, p) => sum + ms[p], 0);
}

/** The phase at `elapsed` ms after the trip began, or null when it is over. */
export function phaseAt(elapsed: number, reduced: boolean): TripPhase | null {
  const ms = reduced ? TRIP_MS_REDUCED : TRIP_MS;
  let t = elapsed;
  for (const p of TRIP_ORDER) {
    if (t < ms[p]) return p;
    t -= ms[p];
  }
  return null;
}
