/**
 * How much the game draws (owner, 11 Dec 2026: an hour of play drained the laptop's battery and made it hot; "no choice may push the
 * game: the aim is a steady frame rate and a light load on every device"). Three choices, kept in this browser: Battery saver,
 * Balanced (the default) and Normal. None of them reaches for the most the screen could show. Pure numbers, tested on their own.
 */
export type Graphics = 'saver' | 'balanced' | 'normal';
export const GRAPHICS: readonly Graphics[] = ['saver', 'balanced', 'normal'];
export const DEFAULT_GRAPHICS: Graphics = 'balanced';

export type GraphicsLimits = {
  /** The most device pixels drawn for each screen pixel. */
  maxRatio: number;
  /** The most frames drawn a second. */
  fps: number;
  /** The sun's shadow map size (pixels a side). */
  shadow: number;
  /** The share of the rain's streaks and splashes that are drawn (0–1). */
  rain: number;
};

/** What a choice allows on a screen with `devicePixelRatio` (a phone or tablet is `touch`: small batteries, so a bit lighter). */
export function limitsFor(mode: Graphics, devicePixelRatio: number, touch: boolean): GraphicsLimits {
  const dpr = Math.max(1, devicePixelRatio || 1);
  if (mode === 'saver') return { maxRatio: 1, fps: 30, shadow: 1024, rain: 0.4 };
  if (mode === 'normal') return { maxRatio: Math.min(dpr, touch ? 1.25 : 1.5), fps: 60, shadow: 2048, rain: 1 };
  return { maxRatio: Math.min(dpr, touch ? 1 : 1.25), fps: 60, shadow: 2048, rain: 0.7 };
}

const KEY = 'query-truck.graphics';

/** Choices saved by earlier builds carry on under their new names. */
const OLD: Record<string, Graphics> = { auto: 'balanced', sharp: 'normal' };

export function loadGraphics(): Graphics {
  try {
    const raw = localStorage.getItem(KEY) ?? '';
    return GRAPHICS.find((g) => g === raw) ?? OLD[raw] ?? DEFAULT_GRAPHICS;
  } catch {
    return DEFAULT_GRAPHICS;
  }
}

let current: Graphics = loadGraphics();
const listeners = new Set<() => void>();

export const getGraphics = (): Graphics => current;

export function setGraphics(mode: Graphics): void {
  current = mode;
  try {
    localStorage.setItem(KEY, mode);
  } catch {
    // Private windows may refuse storage: the choice just isn't kept.
  }
  for (const fn of listeners) fn();
}

/** Be told when the choice changes; returns the function that stops it. */
export function onGraphics(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
