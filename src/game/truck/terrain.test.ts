import { describe, expect, it } from 'vitest';
import { PLACES } from '../../sql-core/truck/places';
import { FLAT, PARK_PATHS, PATH_HALF, distanceFromFlat, distanceToPaths, groundHeight, parkHeight, pathBlend } from './terrain';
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
  it('changes gently: no step bigger than 0.8 m over a metre (the thin terraces are ledges, not walls)', () => {
    for (let x = -80; x < 80; x += 1) for (let z = -100; z < 40; z += 1) {
      expect(Math.abs(parkHeight(x + 1, z) - parkHeight(x, z))).toBeLessThan(0.8);
      expect(Math.abs(parkHeight(x, z + 1) - parkHeight(x, z))).toBeLessThan(0.8);
    }
  });
  it('leaves the other places flat, and keeps every prop of the park on the patch or on gentle ground', () => {
    for (const place of PLACES) if (place.id !== 'park') expect(groundHeight(place.id, 20, -30)).toBe(0);
    for (const p of PLACE_PROPS.park) expect(parkHeight(p.x, p.z), `${p.kind} at ${p.x}, ${p.z}`).toBeLessThan(1.5);
  });

  it('has terraces: the ground is stepped, flat in between, not a smooth slope', () => {
    // Along a line out into the lawn, count how many metres are almost level while the height is still rising overall.
    let level = 0;
    let samples = 0;
    for (let z = -30; z > -90; z -= 0.25) {
      const a = parkHeight(40, z);
      const b = parkHeight(40, z - 0.25);
      samples++;
      if (Math.abs(a - b) < 0.01) level++;
    }
    expect(level / samples).toBeGreaterThan(0.25);
  });

  it('has winding paths, clear of every tree, table and bench', () => {
    expect(PARK_PATHS.length).toBeGreaterThanOrEqual(2);
    for (const line of PARK_PATHS) {
      for (let i = 1; i < line.length; i++) {
        const [ax, az] = line[i - 1];
        const [bx, bz] = line[i];
        for (let t = 0; t <= 1; t += 0.1) {
          const x = ax + (bx - ax) * t;
          const z = az + (bz - az) * t;
          expect(pathBlend(x, z)).toBeGreaterThan(0.99);
        }
      }
    }
    for (const p of PLACE_PROPS.park) {
      if (!['tree', 'picnicTable', 'bench', 'bistroSet'].includes(p.kind)) continue;
      expect(distanceToPaths(p.x, p.z), `${p.kind} at ${p.x}, ${p.z}`).toBeGreaterThan(PATH_HALF + 0.6);
    }
  });
});
