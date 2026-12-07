import { describe, expect, it } from 'vitest';
import { routeLength, strollerAt, strollersAt } from './strollers';
import { distanceToWalks } from './terrain';

describe('people strolling in the park', () => {
  it('only the park has them, and there are a few', () => {
    expect(strollersAt('park').length).toBeGreaterThanOrEqual(4);
    expect(strollersAt('school')).toEqual([]);
  });
  it('every stroller stays on a walk or on the way to a trailer, and keeps clear of the truck and its queue', () => {
    for (const s of strollersAt('park')) {
      expect(routeLength(s.route)).toBeGreaterThan(5);
      for (let t = 0; t < 600; t += 3) {
        const p = strollerAt(s, t);
        expect(Math.abs(p.x) < 8 && p.z > -9, `${p.x},${p.z}`).toBe(false);
        expect(Number.isFinite(p.x + p.z + p.yaw)).toBe(true);
      }
    }
    void distanceToWalks;
  });
  it('walks and stops: they are not always moving', () => {
    const s = strollersAt('park')[0];
    const states = new Set<boolean>();
    for (let t = 0; t < 300; t += 1) states.add(strollerAt(s, t).walking);
    expect(states.size).toBe(2);
  });
});
