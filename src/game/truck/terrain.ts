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

/** The level strip under the paved footpath behind the truck and its lamps and hedges (x from, to, z from, to). */
export const FOOTPATH = { x1: -50, x2: 50, z1: 5.4, z2: 11.5 } as const;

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
  // The footpath behind the truck (scenery.ts) runs the whole width of the park, so its strip is level too.
  const rx = Math.max(FOOTPATH.x1 - x, 0, x - FOOTPATH.x2);
  const rz = Math.max(FOOTPATH.z1 - z, 0, z - FOOTPATH.z2);
  return Math.min(Math.hypot(dx, dz), Math.hypot(rx, rz));
}

/** A gently winding walk: a Catmull-Rom curve through the points, cut into short straight pieces about a metre long. */
function curve(points: [number, number][], step = 1): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];
    const pieces = Math.max(2, Math.round(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / step));
    for (let k = 0; k < pieces; k++) {
      const t = k / pieces;
      const f = (a: number, b: number, c: number, d: number) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  out.push(points[points.length - 1]);
  return out;
}

/**
 * The park's paths (2 Dec 2026, redone: an open green park, so gently winding, loose walks, but level): gravel walks as
 * centre lines (x, z), crossing at a small round plaza. They are **exactly level** with the truck's
 * ground; the lawn round them rises and falls, but never the walk, so the ground is graded away from the path edges.
 */
export const PARK_PATHS: readonly (readonly [number, number][])[] = [
  curve([[3, -12], [0, -21], [5, -29], [2, -32], [-3, -39], [-5, -47], [0, -55]]), // the main walk, wandering back from the truck's patch
  curve([[-44, -27], [-29, -35], [-15, -29], [-5, -34], [2, -32], [9, -37], [23, -30], [36, -38], [46, -33]]), // the cross walk
  curve([[2, -32], [11, -41], [21, -43], [27, -50]]), // a branch to the far corner
];
/** The round plaza where the walks meet (centre and radius). */
export const PARK_PLAZA = { x: 2, z: -32, r: 4.2 } as const;
/**
 * Gravel lots where other food trailers park (2 Dec 2026: a parked trailer floated over the uneven lawn). Each is a
 * round, perfectly level pad, like a path: the ground is graded flat under it and no tree, bench or stall stands on it.
 */
export const PARK_PADS: readonly { x: number; z: number; r: number }[] = [
  { x: -7, z: -24, r: 5.4 },
  { x: 15, z: -25, r: 5.4 },
];
/** Half the width of a path (m). */
export const PATH_HALF = 1.5;
/** How far from a path's edge the ground is levelled before the lawn is free to rise (m). */
const GRADE = 9;

/** How far a point is from the nearest path's centre line or plaza edge (m; the plaza counts as a path 1.5 m from its rim). */
export function distanceToPaths(x: number, z: number): number {
  let best = distanceToWalks(x, z);
  for (const pad of PARK_PADS) best = Math.min(best, Math.hypot(x - pad.x, z - pad.z) - (pad.r - PATH_HALF));
  return Math.max(0, best);
}

/** The same, for the walks and the plaza only (not the trailers' pads, where vehicles may stand). */
export function distanceToWalks(x: number, z: number): number {
  let best = Math.hypot(x - PARK_PLAZA.x, z - PARK_PLAZA.z) - (PARK_PLAZA.r - PATH_HALF);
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
  return Math.max(0, best);
}

/** 1 on a path, 0 away from it, soft at the edge. */
export const pathBlend = (x: number, z: number): number => 1 - smooth(PATH_HALF - 0.1, PATH_HALF + 0.1, distanceToPaths(x, z));

/** Is there room for a thing of radius `r` at (x, z) without standing on a path (or on the grading beside it)? */
export const clearOfPaths = (x: number, z: number, r: number): boolean => distanceToPaths(x, z) > PATH_HALF + r + 0.3;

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
  const near = smooth(1, 18, d) * (0.4 + rolling(x, z) * 2.3);
  const far = smooth(24, 70, d) * (1.2 + rolling(x * 0.6 + 40, z * 0.6) * 4.8);
  // Small, close bumps (a few metres across), gentle, so the lawn is never smooth but never messy either.
  const bumps = smooth(1.5, 9, d) * 0.07 * (Math.sin(x * 0.55 + z * 0.3) * Math.cos(z * 0.5 - x * 0.2) + 0.3);
  // The ground is levelled round the paths: exactly 0 within the path and a little beyond, then free to rise.
  const grade = smooth(PATH_HALF + 0.4, PATH_HALF + GRADE, distanceToPaths(x, z));
  // The lawn stands a little higher than the walks (2 Dec 2026: the green must visibly differ in height from the path): beyond a
  // narrow level strip each side of a walk it climbs 22 cm over the next 1.3 m, like the bank of a real gravel path.
  const bank = smooth(PATH_HALF + 0.35, PATH_HALF + 1.65, distanceToPaths(x, z)) * 0.22 * smooth(0.3, 4, d);
  return terraces(Math.max(0, near + far + bumps) * grade) + bank;
}

/** The height of the ground at a point of a place: rolling in the park, flat everywhere else. */
export function groundHeight(place: PlaceId, x: number, z: number): number {
  return place === 'park' ? parkHeight(x, z) : 0;
}
