import { useCallback, useState } from 'react';
import { DEFAULT_PACE, PACE_RULES, parsePace, type Pace } from '../sql-core/truck/pace';

const KEY = 'query-truck.pace';

/** The saved pace, or null when nobody chose yet (a new player is asked; a saved game from before simply plays at the normal pace). */
export function savedPace(): Pace | null {
  try {
    return parsePace(localStorage.getItem(KEY)) ?? null;
  } catch {
    return null;
  }
}

/** The pace the game runs at now. */
export const loadPace = (): Pace => savedPace() ?? DEFAULT_PACE;
export const ordersPerDay = (): number => PACE_RULES[loadPace()].orders;

/** The player's pace (owner, 8 Dec 2026), saved in this browser. */
export function usePace(): [Pace | null, (p: Pace) => void] {
  const [pace, setPace] = useState<Pace | null>(savedPace);
  const choose = useCallback((p: Pace) => {
    setPace(p);
    try {
      localStorage.setItem(KEY, p);
    } catch {
      // Private windows may refuse storage.
    }
  }, []);
  return [pace, choose];
}
