/**
 * The ground is not flat any more (owner, 1 Dec 2026: "tanah ground level ini ga flat lagi tapi ada volume dan naik
 * turunnya"). In the park the lawn rolls: soft hills that grow with the distance from the part the game uses. The
 * truck, the car, the queue and the seats stand on a **flat patch** (height exactly 0), so nothing that people walk
 * on or park on ever tilts; round it the ground rises smoothly, and far away it makes real hills. Pure numbers
 * (tested); the mesh is built in scenery.ts, and every tree, bush and bench is lifted to the ground under it.
 * The other places are paved or by the sea, so they stay flat.
 */
import type { PlaceId } from '../../sql-core/truck/places';

/** The flat patch (x from, to, z from, to): from behind the trailer out to the last seats and the first row of trees. */
export const FLAT = { x1: -16, x2: 15, z1: -19, z2: 9 } as const;

const smooth = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** A smooth, repeating-free pattern in 0..1 (a few sines at unrelated rates). */
function rolling(x: number, z: number): number {
  const n = 0.5 * Math.sin(x * 0.11 + 1.3) * Math.cos(z * 0.09 + 0.4) + 0.35 * Math.sin(x * 0.23 + z * 0.17 + 2) + 0.25 * Math.cos(x * 0.07 - z * 0.13);
  return (n + 1.1) / 2.2;
}

/** How far a point is from the flat patch (0 inside it). */
export function distanceFromFlat(x: number, z: number): number {
  const dx = Math.max(FLAT.x1 - x, 0, x - FLAT.x2);
  const dz = Math.max(FLAT.z1 - z, 0, z - FLAT.z2);
  return Math.hypot(dx, dz);
}

/**
 * The park's paths (1 Dec 2026): gravel walks that wind across the lawn, as centre lines (x, z). Their ground is smooth
 * (no bumps, no ledges), so a path never climbs a step. The main one leaves the truck's flat patch between
 * the picnic tables and heads for the back of the park; a second one crosses it, like the walks of a real park.
 */
export const PARK_PATHS: readonly (readonly [number, number][])[] = [
  [[2, -9.5], [2, -14], [-0.5, -21], [-5, -29], [-5.5, -38], [-1, -48], [6, -58], [15, -68]],
  [[-30, -26], [-18, -30], [-6, -31.5], [6, -34], [18, -33], [31, -27]],
  [[8, -43], [16, -45], [27, -52], [36, -60]],
];
/** Half the width of a path (m). */
export const PATH_HALF = 1.5;

/** How far a point is from the nearest path's centre line (m). */
export function distanceToPaths(x: number, z: number): number {
  let best = Infinity;
  for (const line of PARK_PATHS) {
    for (let i = 1; i < line.length; i++) {
      const [ax, az] = line[i - 1];
      const [bx, bz] = line[i];
      const vx = bx - ax;
      const vz = bz - az;
      const t = Math.min(1, Math.max(0, ((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz)));
      best = Math.min(best, Math.hypot(x - (ax + vx * t), z - (az + vz * t)));
    }
  }
  return best;
}

/** 1 on a path, 0 away from it, soft at the edge. */
export const pathBlend = (x: number, z: number): number => 1 - smooth(PATH_HALF - 0.4, PATH_HALF + 0.5, distanceToPaths(x, z));

/**
 * Soft terraces: the height is bent into low steps (a thin ledge every `step` metres, like the reference's layered
 * hills), flat in between and a short slope at each ledge.
 */
function terraces(h: number, step = 0.3): number {
  const k = Math.floor(h / step);
  return (k + smooth(0.16, 0.84, h / step - k)) * step;
}

/** The ground's height above the flat level at a point of the park (m, never below 0). */
export function parkHeight(x: number, z: number): number {
  const d = distanceFromFlat(x, z);
  if (d <= 0) return 0;
  const near = smooth(1, 20, d) * (0.18 + rolling(x, z) * 1.25);
  const far = smooth(24, 70, d) * (1.2 + rolling(x * 0.6 + 40, z * 0.6) * 4.8);
  // Small, close bumps (a few metres across) so the lawn is never smooth.
  const bumps = smooth(1.5, 9, d) * 0.1 * (Math.sin(x * 0.9 + z * 0.4) * Math.cos(z * 0.8 - x * 0.3) + 0.4 * Math.sin(x * 1.7 - z * 1.3));
  const smoothBase = near + far;
  const stepped = terraces(Math.max(0, smoothBase + bumps));
  // On a path the ground follows the slope smoothly, with no bumps and no ledges (a walkway is never stepped), so it
  // never cuts a trench through a hill either.
  const onPath = pathBlend(x, z);
  return stepped * (1 - onPath) + smoothBase * onPath;
}

/** The height of the ground at a point of a place: rolling in the park, flat everywhere else. */
export function groundHeight(place: PlaceId, x: number, z: number): number {
  return place === 'park' ? parkHeight(x, z) : 0;
}
