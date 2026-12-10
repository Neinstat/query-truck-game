import { describe, expect, it } from 'vitest';
import { gaitFor } from './gait';

describe('gait', () => {
  it('stands still when there is no speed', () => {
    expect(gaitFor(0).hip).toBe(0);
    expect(gaitFor(0).bob).toBe(0);
  });
  it('takes longer, higher strides the faster you go', () => {
    const walk = gaitFor(1.2);
    const jog = gaitFor(2.7);
    const run = gaitFor(4);
    expect(jog.cycle).toBeGreaterThan(walk.cycle);
    expect(run.cycle).toBeGreaterThan(jog.cycle);
    expect(run.hip).toBeGreaterThan(walk.hip);
    expect(walk.run).toBe(0);
    expect(run.run).toBe(1);
    expect(run.lean).toBeGreaterThan(walk.lean);
  });
  it('keeps the feet on the ground: a step cycle is covered at a human cadence', () => {
    for (const speed of [0.9, 1.3, 1.8, 2.7, 4]) {
      const cadence = speed / gaitFor(speed).cycle; // cycles per second
      expect(cadence).toBeGreaterThan(0.5);
      expect(cadence).toBeLessThan(1.9);
    }
  });
});
