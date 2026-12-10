import { describe, expect, it } from 'vitest';
import { limitsFor } from './graphicsSettings';

describe('graphics choices', () => {
  it('battery saver draws screen pixels at 30 frames a second, whatever the screen', () => {
    expect(limitsFor('saver', 2, false)).toEqual({ maxRatio: 1, fps: 30 });
    expect(limitsFor('saver', 3, true)).toEqual({ maxRatio: 1, fps: 30 });
  });
  it('auto stays below full sharpness (a Retina screen draws 1.5, not 2) at 60 frames', () => {
    expect(limitsFor('auto', 2, false)).toEqual({ maxRatio: 1.5, fps: 60 });
    expect(limitsFor('auto', 3, true)).toEqual({ maxRatio: 1.25, fps: 60 });
    expect(limitsFor('auto', 1, false).maxRatio).toBe(1);
  });
  it('sharp uses every pixel the screen has, up to 2', () => {
    expect(limitsFor('sharp', 2, false)).toEqual({ maxRatio: 2, fps: 60 });
    expect(limitsFor('sharp', 3, true).maxRatio).toBe(2);
    expect(limitsFor('sharp', 1, false).maxRatio).toBe(1);
  });
});
