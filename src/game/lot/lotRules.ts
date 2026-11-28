/**
 * The truck lot (9.15b): the first-person scene where a new player meets the man who sells them the
 * truck, walks round it, and pays. Pure rules here (where you may walk, which side you are looking at,
 * when the seller can be talked to); the picture is in LotGame.ts.
 */
import { TRUCK } from '../truck/world';

const HX = TRUCK.length / 2;
const HZ = TRUCK.depth / 2;

export type Spot = { x: number; z: number };

/** The seller stands in front of the truck, a little to the right of the serving window. */
export const SELLER: Spot = { x: 2.6, z: -HZ - 2.4 };
/** The player arrives at the gate, facing the truck (yaw π looks along +z). */
export const LOT_START = { x: -1.4, z: -HZ - 8, yaw: Math.PI } as const;
/** The lot's fence: you cannot leave it. */
export const LOT_BOUNDS = { minX: -11, maxX: 11, minZ: -HZ - 10.5, maxZ: HZ + 9 } as const;

export const SIDES = ['front', 'back', 'left', 'right'] as const;
export type Side = (typeof SIDES)[number];

/** Which side of the truck a spot is looking at it from (the lot is walked round it), or null when too far or in a corner. */
export function sideOf(p: Spot): Side | null {
  const dx = Math.max(Math.abs(p.x) - HX, 0);
  const dz = Math.max(Math.abs(p.z) - HZ, 0);
  if (Math.hypot(dx, dz) > 3.6) return null;
  if (Math.abs(p.x) <= HX + 0.2 && p.z < -HZ) return 'front';
  if (Math.abs(p.x) <= HX + 0.2 && p.z > HZ) return 'back';
  if (p.x < -HX && Math.abs(p.z) <= HZ + 1.6) return 'left';
  if (p.x > HX && Math.abs(p.z) <= HZ + 1.6) return 'right';
  return null;
}

/** The seller can be talked to when close and roughly in front of you (`yaw`: 0 looks along −z, π along +z). */
export function canTalk(p: Spot, yaw: number): boolean {
  const dx = SELLER.x - p.x;
  const dz = SELLER.z - p.z;
  const dist = Math.hypot(dx, dz);
  if (dist > 2.6) return false;
  const fx = -Math.sin(yaw);
  const fz = -Math.cos(yaw);
  return (dx * fx + dz * fz) / Math.max(dist, 0.001) > 0.35;
}

/** Keep a spot out of the truck, the seller and the fence: pushes it to the nearest free place. */
export function resolveWalk(p: Spot): Spot {
  let { x, z } = p;
  x = Math.max(LOT_BOUNDS.minX, Math.min(LOT_BOUNDS.maxX, x));
  z = Math.max(LOT_BOUNDS.minZ, Math.min(LOT_BOUNDS.maxZ, z));
  // The truck (with some room): push out along the shortest way.
  const mx = HX + 0.5;
  const mz = HZ + 0.5;
  if (Math.abs(x) < mx && Math.abs(z) < mz) {
    const out = [mx - Math.abs(x), mz - Math.abs(z)];
    if (out[0] < out[1]) x = Math.sign(x || 1) * mx;
    else z = Math.sign(z || -1) * mz;
  }
  // The seller (a circle).
  const dx = x - SELLER.x;
  const dz = z - SELLER.z;
  const d = Math.hypot(dx, dz);
  if (d < 0.7) {
    const k = d === 0 ? 1 : 0.7 / d;
    x = SELLER.x + (d === 0 ? 0.7 : dx * k);
    z = SELLER.z + (d === 0 ? 0 : dz * k);
  }
  return { x, z };
}

/** The talk with the seller, step by step. */
export type TalkStage = 'greet' | 'browse' | 'offer' | 'sold';

/** What the seller offers next, by what the player has done. */
export function stageFor(talked: boolean, visited: number, paid: boolean): TalkStage {
  if (paid) return 'sold';
  if (!talked) return 'greet';
  return visited >= SIDES.length ? 'offer' : 'browse';
}
