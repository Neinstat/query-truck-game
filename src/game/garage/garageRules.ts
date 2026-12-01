/**
 * Grandpa's garage (9.16): where everything stands, and where the camera looks for each speaker.
 * Pure numbers (tested); the picture is in GarageGame.ts. The trailer stands at the origin as in the game
 * (the tongue and the tow car at −x, serving window on the −z side).
 */
import { FRONT_REACH, SIGN_TOP } from '../truck/exterior';
import { GROUND_Y, TRUCK } from '../truck/world';

const HX = TRUCK.length / 2;
const HZ = TRUCK.depth / 2;
/** How far the car's nose reaches past the trailer's left end (m). */
const FRONT_REACH_OUT = FRONT_REACH - HX;

export type Spot = { x: number; z: number };
export type Focus = 'truck' | 'grandpa' | 'manager';

/**
 * The truck's highest point above the garage floor: its roof sign (owner, 29 Nov 2026: the old 4.2 m ceiling was
 * lower than the sign, so the truck went through it). A test keeps the room above it.
 */
export const TRUCK_TOP = SIGN_TOP - GROUND_Y;
/** The room: a closed garage long enough for the trailer and the car hitched on its tongue (the car's nose points at the roller door). */
export const GARAGE = { minX: -HX - FRONT_REACH_OUT - 1.2, maxX: HX + 2.8, minZ: -HZ - 6.4, maxZ: HZ + 1.6, height: 6.2 } as const;
/** The player stands still by the serving-window side, a few steps back, a little towards the car. */
export const GARAGE_CAMERA = { x: -2.4, y: GROUND_Y + 1.6, z: -HZ - 5.4 } as const;
/** Grandpa stands by the car, at its driver's door; The Manager by the workbench. */
export const GRANDPA_SPOT: Spot = { x: -6.2, z: -HZ - 1.5 };
export const MANAGER_SPOT: Spot = { x: 3.1, z: -HZ - 2.4 };

const HEAD = GROUND_Y + 1.5;
const TARGETS: Record<Focus, { x: number; y: number; z: number }> = {
  truck: { x: -2.6, y: GROUND_Y + 1.3, z: 0 },
  grandpa: { x: GRANDPA_SPOT.x, y: HEAD, z: GRANDPA_SPOT.z },
  manager: { x: MANAGER_SPOT.x, y: HEAD, z: MANAGER_SPOT.z },
};

/** The camera's yaw (0 looks along −z) and pitch to look from `from` at the focus. */
export function lookAngles(from: { x: number; y: number; z: number }, focus: Focus): { yaw: number; pitch: number } {
  const t = TARGETS[focus];
  const dx = t.x - from.x;
  const dz = t.z - from.z;
  return { yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(t.y - from.y, Math.hypot(dx, dz)) };
}

/** Is a spot inside the room? */
export function inGarage(p: Spot): boolean {
  return p.x > GARAGE.minX && p.x < GARAGE.maxX && p.z > GARAGE.minZ && p.z < GARAGE.maxZ;
}
