/**
 * How much the game draws (owner, 11 Dec 2026: an hour of play drained the laptop's battery and made it hot). The world is drawn
 * every frame at the screen's own sharpness, which on a Retina screen is four times the pixels. Three choices, kept in this browser:
 * Battery saver (screen pixels, 30 frames a second: cool, light on the battery), Auto (a little under full sharpness, 60 frames:
 * the default) and Sharp (every pixel the screen has, 60 frames). Pure numbers, tested on their own.
 */
export type Graphics = 'saver' | 'auto' | 'sharp';
export const GRAPHICS: readonly Graphics[] = ['saver', 'auto', 'sharp'];
export const DEFAULT_GRAPHICS: Graphics = 'auto';

export type GraphicsLimits = {
  /** The most device pixels drawn for each screen pixel. */
  maxRatio: number;
  /** The most frames drawn a second. */
  fps: number;
};

/** What a choice allows on a screen with `devicePixelRatio` (a phone or tablet is `touch`: small batteries, so a bit lighter). */
export function limitsFor(mode: Graphics, devicePixelRatio: number, touch: boolean): GraphicsLimits {
  const dpr = Math.max(1, devicePixelRatio || 1);
  if (mode === 'saver') return { maxRatio: 1, fps: 30 };
  if (mode === 'sharp') return { maxRatio: Math.min(dpr, 2), fps: 60 };
  return { maxRatio: Math.min(dpr, touch ? 1.25 : 1.5), fps: 60 };
}

const KEY = 'query-truck.graphics';

export function loadGraphics(): Graphics {
  try {
    const raw = localStorage.getItem(KEY);
    return GRAPHICS.find((g) => g === raw) ?? DEFAULT_GRAPHICS;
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
