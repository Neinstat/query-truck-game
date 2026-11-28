import { describe, expect, it } from 'vitest';
import { clampPos, DEFAULT_LAYOUT, parseLayout, SCALE_MAX, SCALE_MIN } from './touchLayout';

describe('touch layout', () => {
  it('falls back to the defaults for missing or broken data', () => {
    expect(parseLayout(null)).toEqual(DEFAULT_LAYOUT);
    expect(parseLayout('nope')).toEqual(DEFAULT_LAYOUT);
    expect(parseLayout({ scale: 'big', pos: { stick: { x: 'a' } } })).toEqual(DEFAULT_LAYOUT);
  });
  it('keeps controls on the screen and the scale in range', () => {
    const l = parseLayout({ scale: 9, pos: { stick: { x: -3, y: 4 }, use: { x: 0.5, y: 0.5 } } });
    expect(l.scale).toBe(SCALE_MAX);
    expect(l.pos.stick).toEqual(clampPos({ x: 0, y: 1 }));
    expect(l.pos.use).toEqual({ x: 0.5, y: 0.5 });
    expect(parseLayout({ scale: 0.1 }).scale).toBe(SCALE_MIN);
  });
});
