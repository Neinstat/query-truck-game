import { describe, expect, it } from 'vitest';
import { inTruckZone, personAt, routeLength, strollerAt, strollersAt } from './strollers';
import { distanceToQueuePath, PLACE_PROPS, propRadius } from './world';

describe('people strolling in the park', () => {
  it('only the park has them, and there are a few', () => {
    expect(strollersAt('park').length).toBeGreaterThanOrEqual(4);
    for (const place of ['skatepark', 'school', 'harbour', 'square'] as const) expect(strollersAt(place).length, place).toBeGreaterThanOrEqual(3);
  });
  it('every stroller stays on a walk or on the way to a trailer, and keeps clear of the truck and its queue', () => {
    for (const s of strollersAt('park')) {
      expect(routeLength(s.route)).toBeGreaterThan(5);
      for (let t = 0; t < 600; t += 3) {
        const p = strollerAt(s, t);
        expect(inTruckZone(p.x, p.z), `${p.x},${p.z}`).toBe(false);
        expect(Number.isFinite(p.x + p.z + p.yaw)).toBe(true);
      }
    }
  });
  it('nobody walks through a prop or along the queue line', () => {
    for (const place of ['skatepark', 'school', 'harbour', 'square'] as const) {
      strollersAt(place).forEach((s, k) => {
        for (let t = 0; t < 400; t += 1) {
          const p = strollerAt(s, t);
          expect(inTruckZone(p.x, p.z), `${place} #${k} in the truck's way at ${p.x.toFixed(1)},${p.z.toFixed(1)}`).toBe(false);
          for (const prop of PLACE_PROPS[place]) {
            expect(Math.hypot(p.x - prop.x, p.z - prop.z) > propRadius(prop) + 0.5, `${place} #${k} meets ${prop.kind} at ${p.x.toFixed(1)},${p.z.toFixed(1)}`).toBe(true);
          }
          expect(distanceToQueuePath(p.x, p.z, place) > 1.6, `${place} #${k} on the queue line at ${p.x.toFixed(1)},${p.z.toFixed(1)}`).toBe(true);
        }
      });
    }
  });
  it('walks and stops: they are not always moving', () => {
    const s = strollersAt('park')[0];
    const states = new Set<boolean>();
    for (let t = 0; t < 300; t += 1) states.add(strollerAt(s, t).walking);
    expect(states.size).toBe(2);
  });
});

describe('which way strollers face', () => {
  it('face where they walk (yaw 0 = towards −z, like every walker)', () => {
    const s = { route: [{ x: 0, z: 0 }, { x: 0, z: 10 }], speed: 1, pause: 0, offset: 0, seed: 1 };
    // Walking towards +z: the model must face +z, which is yaw π.
    expect(Math.abs(Math.cos(strollerAt(s, 2).yaw) + 1)).toBeLessThan(1e-9);
    // Walking back towards −z: yaw 0.
    expect(Math.abs(Math.cos(strollerAt(s, 12).yaw) - 1)).toBeLessThan(1e-9);
  });
});

describe('walkers keep to their own side', () => {
  it('pass each other on a route without meeting (the two directions use different lanes)', () => {
    const s = { route: [{ x: 0, z: 0 }, { x: 0, z: 10 }], speed: 1, pause: 0, offset: 0, seed: 1 };
    const there = strollerAt(s, 5);
    const back = strollerAt(s, 15);
    expect(Math.abs(there.z - back.z)).toBeLessThan(0.01); // the same place along the route
    expect(Math.abs(there.x - back.x)).toBeGreaterThan(0.8); // but a lane apart
  });
});

describe('roaming (owner, 10 Dec 2026: the same loop for ever, mostly running, a jump from standing to a run)', () => {
  const places = ['park', 'skatepark', 'school', 'harbour', 'square'] as const;
  it('most people stroll, a few run, and a runner is always the runner look', () => {
    for (const place of places) {
      const list = strollersAt(place);
      const joggers = list.filter((s) => s.jogger);
      expect(joggers.length, place).toBeLessThanOrEqual(Math.ceil(list.length * 0.4));
      for (const s of list) if (!s.jogger) expect(s.speed, place).toBeLessThan(1.6);
    }
  });
  it('nobody jumps: the speed never changes faster than a body can', () => {
    for (const place of places) {
      for (const s of strollersAt(place)) {
        let prev = strollerAt(s, 0);
        let prevSpeed = -1;
        for (let t = 0.1; t < s.total!; t += 0.1) {
          const p = strollerAt(s, t);
          const speed = Math.hypot(p.x - prev.x, p.z - prev.z) / 0.1;
          expect(speed, `${place} seed ${s.seed} at ${t.toFixed(1)}`).toBeLessThan(4);
          if (prevSpeed >= 0) expect(Math.abs(speed - prevSpeed) / 0.1, `${place} seed ${s.seed} at ${t.toFixed(1)}`).toBeLessThan(16); // m/s per second: a jump of half a metre in one step would be 40 or more: a brisk start, never a jump
          prev = p;
          prevSpeed = speed;
        }
      }
    }
  });
  it('each person visits several different places, and a new person comes after the round', () => {
    for (const place of places) {
      for (const s of strollersAt(place)) {
        expect(s.trips!.length, `${place} seed ${s.seed}`).toBeGreaterThanOrEqual(2);
        const ends = new Set(s.trips!.map((t) => `${Math.round(t.path[t.path.length - 1].x)},${Math.round(t.path[t.path.length - 1].z)}`));
        expect(ends.size, `${place} seed ${s.seed}`).toBeGreaterThanOrEqual(2);
        expect(personAt(s, s.total! + 1 - s.offset)).toBe(personAt(s, -s.offset + 1) + 1);
      }
    }
  });
});
