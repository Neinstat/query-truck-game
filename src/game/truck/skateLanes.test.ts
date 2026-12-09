import { describe, expect, it } from 'vitest';
import { SKATE_LANES } from './scenery';
import { PLACE_PROPS, PROP_RADIUS } from './world';
import { strollersAt } from './strollers';

const RIDER = 0.6; // half the board's length plus a little

describe('skatepark skaters', () => {
  it('never ride through a prop or past a walker', () => {
    for (const lane of SKATE_LANES) {
      for (let x = lane.from; x <= lane.to; x += 0.25) {
        for (const p of PLACE_PROPS.skatepark) {
          const d = Math.hypot(p.x - x, p.z - lane.z);
          expect(d, `${lane.kind} at x=${x} hits ${p.kind}`).toBeGreaterThan(PROP_RADIUS[p.kind] * (p.size ?? 1) * 0.6 + 0.4);
        }
        for (const s of strollersAt('skatepark')) {
          for (let i = 1; i < s.route.length; i++) {
            const a = s.route[i - 1];
            const b = s.route[i];
            for (let k = 0; k <= 10; k++) {
              const px = a.x + ((b.x - a.x) * k) / 10;
              const pz = a.z + ((b.z - a.z) * k) / 10;
              expect(Math.hypot(px - x, pz - lane.z), `${lane.kind} meets a walker`).toBeGreaterThan(RIDER + 1.2);
            }
          }
        }
      }
    }
  });
  it('keep apart from each other', () => {
    for (const a of SKATE_LANES) for (const b of SKATE_LANES) {
      if (a === b || a.to < b.from || b.to < a.from) continue;
      expect(Math.abs(a.z - b.z)).toBeGreaterThan(2);
    }
  });
});
