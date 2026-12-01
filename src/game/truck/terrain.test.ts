import { describe, expect, it } from 'vitest';
import { PLACES } from '../../sql-core/truck/places';
import { FLAT, distanceFromFlat, groundHeight, parkHeight } from './terrain';
import { PLACE_PROPS, PLACE_ROUTES, TRUCK } from './world';

describe('the park terrain', () => {
  it('is exactly flat on the patch the truck, the car, the queue and the seats use', () => {
    for (let x = FLAT.x1; x <= FLAT.x2; x += 1) for (let z = FLAT.z1; z <= FLAT.z2; z += 1) expect(parkHeight(x, z)).toBe(0);
    for (const point of PLACE_ROUTES.park) expect(distanceFromFlat(point.x, point.z)).toBe(0);
    expect(distanceFromFlat(-TRUCK.length / 2 - 7, 0)).toBe(0); // the car's nose
  });
  it('rises round it, never goes below the flat level and has real hills far away', () => {
    let max = 0;
    for (let x = -80; x <= 80; x += 2) {
      for (let z = -100; z <= 40; z += 2) {
        const h = parkHeight(x, z);
        expect(h).toBeGreaterThanOrEqual(0);
        max = Math.max(max, h);
      }
    }
    expect(max).toBeGreaterThan(2);
    expect(max).toBeLessThan(8);
    expect(parkHeight(0, -45)).toBeGreaterThan(0.3); // already rolling a little behind the first row of trees
  });
  it('changes gently: no step bigger than 0.5 m over a metre', () => {
    for (let x = -80; x < 80; x += 1) for (let z = -100; z < 40; z += 1) {
      expect(Math.abs(parkHeight(x + 1, z) - parkHeight(x, z))).toBeLessThan(0.5);
      expect(Math.abs(parkHeight(x, z + 1) - parkHeight(x, z))).toBeLessThan(0.5);
    }
  });
  it('leaves the other places flat, and keeps every prop of the park on the patch or on gentle ground', () => {
    for (const place of PLACES) if (place.id !== 'park') expect(groundHeight(place.id, 20, -30)).toBe(0);
    for (const p of PLACE_PROPS.park) expect(parkHeight(p.x, p.z), `${p.kind} at ${p.x}, ${p.z}`).toBeLessThan(1.5);
  });
});
