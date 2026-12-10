/**
 * People strolling in the park (owner, 4 Dec 2026: "a few people wandering, to the other food trucks, so it feels alive").
 * Pure logic, no Three.js: each stroller walks a route back and forth at an easy pace and stops for a while at each end
 * (at a trailer's window, on the plaza). The routes follow the level gravel walks, so nobody walks across a flower bed.
 */
import type { PlaceId } from '../../sql-core/truck/places';
import { PARK_PADS, PARK_PATHS, PARK_PLAZA } from './terrain';

const P = (x: number, z: number): Point => ({ x, z });
/** A ring of points round a centre (a stroll round a fountain), half way round and back. */
const arc = (cx: number, cz: number, r: number, from: number, to: number, n = 8): Point[] =>
  Array.from({ length: n + 1 }, (_, i) => P(cx + Math.cos(from + ((to - from) * i) / n) * r, cz + Math.sin(from + ((to - from) * i) / n) * r));

/** Other places: short strolls in the open ground between the props (checked against them in strollers.test.ts). */
const OTHER: Partial<Record<PlaceId, Stroller[]>> = {
  square: [
    { route: arc(5, -11, 4.0, 2.6, 4.4, 8), speed: 0.95, pause: 8, offset: 0, seed: 12 },
    { route: arc(5, -11, 4.8, 3.3, 4.3, 5), speed: 1.1, pause: 5, offset: 20, seed: 19 },
    { route: [P(-12, -10), P(-9, -11), P(-3, -11)], speed: 1.0, pause: 10, offset: 5, seed: 26 },
    { route: [P(-8, -20), P(-3, -20), P(4, -20)], speed: 0.9, pause: 12, offset: 30, seed: 33 },
    { route: [P(10, -17), P(14, -12), P(15, -9)], speed: 1.05, pause: 9, offset: 14, seed: 40 },
  ],
  school: [
    { route: [P(-12, -16), P(-10, -11), P(-9, -6)], speed: 1.1, pause: 8, offset: 3, seed: 15 },
    { route: [P(8, -17), P(11, -14), P(15, -11)], speed: 1.0, pause: 10, offset: 17, seed: 22 },
    { route: [P(-8, -20), P(-8, -14), P(-10, -10)], speed: 1.2, pause: 6, offset: 9, seed: 29 },
    { route: [P(6, -16), P(7, -12), P(5, -9)], speed: 1.0, pause: 7, offset: 25, seed: 36 },
  ],
  skatepark: [
    { route: [P(-10, -9), P(-8, -12), P(-3, -14)], speed: 1.1, pause: 8, offset: 4, seed: 17 },
    { route: [P(10, -15), P(8, -14), P(4, -15)], speed: 1.0, pause: 10, offset: 18, seed: 24 },
    { route: [P(14, -11), P(14, -14), P(12, -17)], speed: 1.0, pause: 7, offset: 8, seed: 31 },
  ],
  harbour: [
    { route: [P(-12, -9), P(-6, -9), P(0, -7)], speed: 1.0, pause: 11, offset: 6, seed: 18 },
    { route: [P(9, -8), P(12, -9), P(14, -12)], speed: 0.95, pause: 9, offset: 21, seed: 25 },
    { route: [P(-9, -12.4), P(-3, -12.4), P(2, -12.4)], speed: 0.9, pause: 12, offset: 12, seed: 32 },
  ],
};

export type Point = { x: number; z: number };
export type Stroller = {
  route: Point[];
  /** Metres per second. */
  speed: number;
  /** Seconds standing still at each end of the route. */
  pause: number;
  /** Where in its cycle it starts (seconds), so they are not all in step. */
  offset: number;
  /** A number for choosing how they look. */
  seed: number;
};

/** How far to the right of the route's line each walker keeps (m). */
export const LANE = 0.45;

const dist = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.z - a.z);

/** Keep every `step`-th point of a polyline (and the last), so the route is short but follows the walk. */
function thin(line: readonly [number, number][], step: number): Point[] {
  const out: Point[] = [];
  line.forEach(([x, z], i) => {
    if (i % step === 0 || i === line.length - 1) out.push({ x, z });
  });
  return out;
}

/**
 * People are not all walkers (owner, 10 Dec 2026: some walk, some jog, some run, some hurry): by seed, a share of the people on each
 * route stroll as drawn, some walk briskly, some jog, a few run (and stand a short while at the end, getting their breath back).
 */
const PACES: { speed?: number; pause?: number }[] = [{}, {}, { speed: 1.7 }, { speed: 2.6, pause: 3 }, {}, { speed: 3.9, pause: 2 }, { speed: 1.9 }];
export function strollersAt(place: PlaceId): Stroller[] {
  return baseStrollers(place).map((s) => {
    const kind = PACES[s.seed % PACES.length];
    return { ...s, speed: kind.speed ?? s.speed, pause: kind.pause ?? s.pause };
  });
}

function baseStrollers(place: PlaceId): Stroller[] {
  if (place !== 'park') return OTHER[place] ?? [];
  const list: Stroller[] = [];
  // From each other trailer's serving window to the plaza and back: someone queues there, then sits down.
  PARK_PADS.forEach((pad, i) => {
    const towards = Math.atan2(PARK_PLAZA.x - pad.x, PARK_PLAZA.z - pad.z);
    const window = { x: pad.x + Math.sin(towards) * 3.2, z: pad.z + Math.cos(towards) * 3.2 };
    list.push({ route: [window, { x: PARK_PLAZA.x + (i ? 2 : -2), z: PARK_PLAZA.z + 1.5 }], speed: 1.0, pause: 14, offset: i * 9, seed: 11 + i });
  });
  // Along each walk, one way and back.
  PARK_PATHS.forEach((line, i) => {
    list.push({ route: thin(line, 3), speed: 0.9 + 0.2 * (i % 2), pause: 6, offset: i * 23, seed: 31 + i * 7 });
  });
  // A second walker on the main walk, going the other way round.
  list.push({ route: thin(PARK_PATHS[0], 3).reverse(), speed: 1.15, pause: 4, offset: 40, seed: 77 });
  return list;
}

export function routeLength(route: readonly Point[]): number {
  let n = 0;
  for (let i = 1; i < route.length; i++) n += dist(route[i - 1], route[i]);
  return n;
}

/** Where a stroller is at `time` seconds, which way it faces (yaw, 0 = towards −z) and whether it is walking. */
export function strollerAt(s: Stroller, time: number): Point & { yaw: number; walking: boolean } {
  const len = routeLength(s.route);
  const walkTime = len / s.speed;
  const cycle = 2 * (walkTime + s.pause);
  let t = (time + s.offset) % cycle;
  let forward = true;
  if (t >= walkTime + s.pause) {
    forward = false;
    t -= walkTime + s.pause;
  }
  const walking = t < walkTime;
  const along = Math.min(len, t * s.speed);
  const route = forward ? s.route : [...s.route].reverse();
  let left = along;
  for (let i = 1; i < route.length; i++) {
    const seg = dist(route[i - 1], route[i]);
    if (left <= seg || i === route.length - 1) {
      const k = seg === 0 ? 0 : Math.min(1, left / seg);
      const a = route[i - 1];
      const b = route[i];
      const yaw = Math.atan2(-(b.x - a.x), -(b.z - a.z));
      // Everyone keeps to the right of their way (owner, 8 Dec 2026: walkers passed through each other): on the way back they use the other side.
      return { x: a.x + (b.x - a.x) * k + Math.cos(yaw) * LANE, z: a.z + (b.z - a.z) * k - Math.sin(yaw) * LANE, yaw, walking };
    }
    left -= seg;
  }
  return { ...route[0], yaw: 0, walking: false };
}
