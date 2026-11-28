/**
 * Where the touch controls sit (owner feedback, 28 Nov 2026: the stick was too far into the corner on a tablet).
 * Positions are fractions of the screen (the centre of each control), so they survive rotation and any screen size.
 */
export type TouchControlId = 'stick' | 'use' | 'lens';
export type TouchLayout = { scale: number; pos: Record<TouchControlId, { x: number; y: number }> };

export const SCALE_MIN = 0.7;
export const SCALE_MAX = 1.6;
const KEY = 'query-truck.touch-layout';

export const DEFAULT_LAYOUT: TouchLayout = {
  scale: 1,
  pos: { stick: { x: 0.14, y: 0.74 }, use: { x: 0.88, y: 0.78 }, lens: { x: 0.88, y: 0.58 } },
};

const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));

/** Keep a control's centre on the screen, with a margin so it can always be grabbed. */
export function clampPos(p: { x: number; y: number }): { x: number; y: number } {
  return { x: clamp(p.x, 0.06, 0.94), y: clamp(p.y, 0.1, 0.92) };
}

/** Turn anything read from storage into a valid layout (unknown or broken values fall back to the defaults). */
export function parseLayout(raw: unknown): TouchLayout {
  const out: TouchLayout = { scale: DEFAULT_LAYOUT.scale, pos: { ...DEFAULT_LAYOUT.pos } };
  if (!raw || typeof raw !== 'object') return out;
  const r = raw as { scale?: unknown; pos?: Record<string, { x?: unknown; y?: unknown } | undefined> };
  if (typeof r.scale === 'number' && Number.isFinite(r.scale)) out.scale = clamp(r.scale, SCALE_MIN, SCALE_MAX);
  for (const id of ['stick', 'use', 'lens'] as const) {
    const p = r.pos?.[id];
    if (p && typeof p.x === 'number' && typeof p.y === 'number' && Number.isFinite(p.x) && Number.isFinite(p.y)) out.pos[id] = clampPos({ x: p.x, y: p.y });
  }
  return out;
}

export function loadLayout(): TouchLayout {
  try {
    return parseLayout(JSON.parse(localStorage.getItem(KEY) ?? 'null'));
  } catch {
    return parseLayout(null);
  }
}

export function saveLayout(layout: TouchLayout): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(layout));
  } catch {
    /* private mode: the layout just is not remembered */
  }
}

/** Style for one control: centred on its position, sized by the scale. */
export function controlStyle(layout: TouchLayout, id: TouchControlId): Record<string, string | number> {
  const p = layout.pos[id];
  return { left: `${p.x * 100}%`, top: `${p.y * 100}%`, '--tc-scale': layout.scale };
}
