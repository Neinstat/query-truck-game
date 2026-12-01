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

/** The ground's height above the flat level at a point of the park (m, never below 0). */
export function parkHeight(x: number, z: number): number {
  const d = distanceFromFlat(x, z);
  if (d <= 0) return 0;
  const near = smooth(1, 20, d) * (0.18 + rolling(x, z) * 1.25);
  const far = smooth(24, 70, d) * (1.2 + rolling(x * 0.6 + 40, z * 0.6) * 4.8);
  return near + far;
}

/** The height of the ground at a point of a place: rolling in the park, flat everywhere else. */
export function groundHeight(place: PlaceId, x: number, z: number): number {
  return place === 'park' ? parkHeight(x, z) : 0;
}
