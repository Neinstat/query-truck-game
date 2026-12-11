/**
 * The map (docs/GAME_DESIGN.md §4, 9.6): every morning, from day 2, the player chooses where the truck
 * parks. Places open over time, and a busier place pays more coins. The choice is kept on the
 * day's log (`DayLog.place`); a day with no choice falls back to the fixed rotation in `places.ts`.
 * Pure data and rules, tested without a browser.
 */
import type { Lang } from '../feedback';
import { PLACES, type Place, type PlaceId } from './places';

export type PlaceRule = {
  /** The first day this place can be chosen. */
  unlockDay: number;
  /** How many coins an order pays here, compared with the park (1 = the same). */
  pay: number;
  /** How busy the place is, in words, for the map. */
  busy: 'quiet' | 'steady' | 'busy' | 'packed';
};

export const PLACE_RULES: Record<PlaceId, PlaceRule> = {
  park: { unlockDay: 1, pay: 1, busy: 'quiet' },
  skatepark: { unlockDay: 2, pay: 1.1, busy: 'steady' },
  school: { unlockDay: 4, pay: 1.2, busy: 'steady' },
  harbour: { unlockDay: 6, pay: 1.3, busy: 'busy' },
  square: { unlockDay: 8, pay: 1.5, busy: 'packed' },
};

export const BUSY_LABEL: Record<PlaceRule['busy'], Record<Lang, string>> = {
  quiet: { en: 'Quiet', id: 'Sepi' },
  steady: { en: 'Steady', id: 'Lumayan ramai' },
  busy: { en: 'Busy', id: 'Ramai' },
  packed: { en: 'Packed', id: 'Penuh sesak' },
};

export const isUnlocked = (id: PlaceId, dayNumber: number): boolean => PLACE_RULES[id].unlockDay <= dayNumber;

export const unlockedPlaces = (dayNumber: number): Place[] => PLACES.filter((p) => isUnlocked(p.id, dayNumber));

/**
 * A town event (9.19, for variety): on most days something is going on at one of the places, and a truck
 * parked there earns more. It is picked from the date, so the same date always has the same event (the day's
 * log, practice runs and the map all agree) and nothing is saved.
 */
export type DailyEvent = {
  place: PlaceId;
  /** Extra pay on top of the place's own (0.35 = +35 %). */
  extra: number;
  name: Record<Lang, string>;
};

const EVENT_NAMES: Record<PlaceId, Record<Lang, string>> = {
  park: { en: 'Picnic day', id: 'Hari piknik' },
  skatepark: { en: 'Skate contest', id: 'Kontes skate' },
  school: { en: 'Bake sale', id: 'Bazar kue' },
  harbour: { en: 'Fish market festival', id: 'Festival pasar ikan' },
  square: { en: 'Street music night', id: 'Malam musik jalanan' },
};

export const EVENT_EXTRA = 0.35;

/** A small stable number from a date string. */
function hashDate(date: string): number {
  let h = 7;
  for (let i = 0; i < date.length; i++) h = (h * 31 + date.charCodeAt(i)) >>> 0;
  return h;
}

/** The event of a date, or null on a quiet day (about one day in three). */
export function dailyEvent(date: string): DailyEvent | null {
  const h = hashDate(date);
  if (h % 3 === 0) return null;
  const place = PLACES[Math.floor(h / 3) % PLACES.length].id;
  return { place, extra: EVENT_EXTRA, name: EVENT_NAMES[place] };
}

/** The coin multiplier of a place (1 when the day has none); a town event there on that date adds to it. */
export const placePay = (id: PlaceId | undefined, date?: string): number => {
  if (!id) return 1;
  const event = date ? dailyEvent(date) : null;
  return PLACE_RULES[id].pay + (event && event.place === id ? event.extra : 0);
};

/** "+20%" for the map (with the date, a town event is counted). */
export const payLabel = (id: PlaceId, date?: string): string => {
  const extra = Math.round((placePay(id, date) - 1) * 100);
  return extra > 0 ? `+${extra}%` : '+0%';
};

export const isPlaceId = (v: unknown): v is PlaceId => typeof v === 'string' && PLACES.some((p) => p.id === v);

/**
 * The map opens on a fresh morning of day 2 or later (day 1 is always the park, so a new player
 * is not asked yet), and only while no place has been chosen.
 */
export function needsMap(dayNumber: number, day: { place?: PlaceId; clock: number; served: unknown[]; missed: unknown[] }, opening: number): boolean {
  return dayNumber >= 2 && day.place === undefined && day.clock <= opening && day.served.length === 0 && day.missed.length === 0;
}
