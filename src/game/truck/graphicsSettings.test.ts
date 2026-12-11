import { describe, expect, it } from 'vitest';
import { limitsFor } from './graphicsSettings';

describe('graphics choices (none of them pushes the game)', () => {
  it('battery saver draws screen pixels at 30 frames a second with a small shadow map and a thin rain', () => {
    expect(limitsFor('saver', 2, false)).toEqual({ maxRatio: 1, fps: 30, shadow: 1024, rain: 0.4 });
    expect(limitsFor('saver', 3, true).maxRatio).toBe(1);
  });
  it('balanced is the default: 1.25x on a computer, screen pixels on a phone, 60 frames', () => {
    expect(limitsFor('balanced', 2, false)).toMatchObject({ maxRatio: 1.25, fps: 60, shadow: 2048 });
    expect(limitsFor('balanced', 3, true).maxRatio).toBe(1);
    expect(limitsFor('balanced', 1, false).maxRatio).toBe(1);
  });
  it('normal goes no higher than 1.5x (1.25x on a phone), and no choice has a 4096 shadow map or more than 60 frames', () => {
    expect(limitsFor('normal', 2, false)).toMatchObject({ maxRatio: 1.5, fps: 60, rain: 1 });
    expect(limitsFor('normal', 3, true).maxRatio).toBe(1.25);
    for (const mode of ['saver', 'balanced', 'normal'] as const) {
      const l = limitsFor(mode, 3, false);
      expect(l.shadow).toBeLessThanOrEqual(2048);
      expect(l.fps).toBeLessThanOrEqual(60);
      expect(l.maxRatio).toBeLessThanOrEqual(1.5);
    }
  });
});
