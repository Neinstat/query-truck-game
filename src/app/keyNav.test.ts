import { describe, expect, it } from 'vitest';
import { keyStep, stepIndex } from './keyNav';

describe('keyboard way through a screen', () => {
  it('maps arrows and WASD to a direction', () => {
    expect(['ArrowRight', 'ArrowDown', 'KeyD', 'KeyS'].map(keyStep)).toEqual([1, 1, 1, 1]);
    expect(['ArrowLeft', 'ArrowUp', 'KeyA', 'KeyW'].map(keyStep)).toEqual([-1, -1, -1, -1]);
    expect(keyStep('KeyQ')).toBe(0);
  });
  it('steps round a ring of buttons, from nothing chosen too', () => {
    expect(stepIndex(-1, 1, 3)).toBe(0);
    expect(stepIndex(-1, -1, 3)).toBe(2);
    expect(stepIndex(2, 1, 3)).toBe(0);
    expect(stepIndex(0, -1, 3)).toBe(2);
    expect(stepIndex(0, 1, 0)).toBe(-1);
  });
});
