/**
 * How a body moves at a given speed (owner, 10 Dec 2026: the legs kept swinging at one fast rate whatever the speed, and everyone
 * walked the same). Pure numbers, no Three.js. The legs are driven by the DISTANCE walked, not by the clock: so the feet always
 * match the ground, slow down when the person slows, and stop when they stop. Speed picks the rest: a stroll has short, soft
 * strides; a brisk walk longer ones; a jog and a run reach and bend more, lean forward, bob and keep the elbows bent.
 */
export type Gait = {
  /** Metres covered by one full cycle of the legs (two steps). */
  cycle: number;
  /** How far the hips swing (rad). */
  hip: number;
  /** How far the arms swing, as a share of the hips. */
  arm: number;
  /** 0 walking … 1 running: bent elbows, high knees. */
  run: number;
  /** Lean forward of the whole body (rad). */
  lean: number;
  /** How high the body bobs with each step (m). */
  bob: number;
};

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** The gait for a speed in metres per second. Standing (below about 0.08 m/s) gives no swing at all. */
export function gaitFor(speed: number): Gait {
  const moving = smooth(0.06, 0.45, speed); // eases from standing into a stroll
  const run = smooth(2.0, 3.4, speed);
  return {
    cycle: 0.8 + 0.55 * Math.min(speed, 5.5),
    hip: Math.min(0.95, 0.2 + 0.19 * speed) * moving,
    arm: 0.8 + 0.2 * run,
    run,
    lean: 0.2 * run + 0.03 * smooth(0.5, 2, speed),
    bob: (0.012 + 0.03 * run) * moving,
  };
}
