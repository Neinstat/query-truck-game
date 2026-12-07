/**
 * People strolling in the park (owner, 4 Dec 2026: "a few people wandering, to the other food trucks, so it feels alive").
 * Pure logic, no Three.js: each stroller walks a route back and forth at an easy pace and stops for a while at each end
 * (at a trailer's window, on the plaza). The routes follow the level gravel walks, so nobody walks across a flower bed.
 */
import type { PlaceId } from '../../sql-core/truck/places';
import { PARK_PADS, PARK_PATHS, PARK_PLAZA } from './terrain';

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

const dist = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.z - a.z);

/** Keep every `step`-th point of a polyline (and the last), so the route is short but follows the walk. */
function thin(line: readonly [number, number][], step: number): Point[] {
  const out: Point[] = [];
  line.forEach(([x, z], i) => {
    if (i % step === 0 || i === line.length - 1) out.push({ x, z });
  });
  return out;
}

/** The strollers of a place (only the park has them for now). */
export function strollersAt(place: PlaceId): Stroller[] {
  if (place !== 'park') return [];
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
      return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k, yaw: Math.atan2(b.x - a.x, b.z - a.z), walking };
    }
    left -= seg;
  }
  return { ...route[0], yaw: 0, walking: false };
}
