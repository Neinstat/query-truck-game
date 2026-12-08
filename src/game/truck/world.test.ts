import { describe, expect, it } from 'vitest';
import { OBJECT_STATION } from '../../sql-core/truck/objects';
import { objectForOrder } from '../../sql-core/truck/objects';
import { PLACES } from '../../sql-core/truck/places';
import { QUEUE, spotX } from './queue';
import {
  aimedInteractable,
  clampWalk,
  EYE_Y,
  GROUND_Y,
  INTERACTABLE_BOXES,
  distanceToQueuePath,
  PLACE_PROPS,
  PROP_RADIUS,
  propRadius,
  PATH_CLEARANCE,
  LAYOUT,
  lookAtAngles,
  lookDirection,
  TOUR_STOPS,
  queuePosition,
  rayBox,
  REACH,
  TRUCK,
  WALK,
  walkStep,
  BACK_PROPS,
  MANAGER_AT,
  walkable,
  eyeHeight,
  OUTSIDE,
  HX,
  HZ,
  type Vec3,
} from './world';

const centre = (b: { min: Vec3; max: Vec3 }): Vec3 => ({
  x: (b.min.x + b.max.x) / 2,
  y: (b.min.y + b.max.y) / 2,
  z: (b.min.z + b.max.z) / 2,
});

describe('walking in the truck', () => {
  it('stays inside the truck', () => {
    expect(clampWalk(-99, 99)).toEqual({ x: WALK.minX, z: WALK.maxZ });
    expect(WALK.minX).toBeGreaterThan(-TRUCK.length / 2);
    expect(WALK.maxX).toBeLessThan(TRUCK.length / 2);
  });

  it('walks forward where you look, and strafes sideways', () => {
    const forward = walkStep({ x: 0, z: 0 }, 0, { forward: true, back: false, left: false, right: false }, 0.1);
    expect(forward.z).toBeLessThan(0);
    expect(forward.x).toBeCloseTo(0);
    const right = walkStep({ x: 0, z: 0 }, 0, { forward: false, back: false, left: false, right: true }, 0.1);
    expect(right.x).toBeGreaterThan(0);
    // Turned a quarter to the left (yaw +90°), forward is −x.
    const turned = walkStep({ x: 0, z: 0 }, Math.PI / 2, { forward: true, back: false, left: false, right: false }, 0.1);
    expect(turned.x).toBeLessThan(0);
  });

  it('is not faster diagonally', () => {
    const d = walkStep({ x: 0, z: 0 }, 0, { forward: true, back: false, left: false, right: true }, 0.1);
    const s = walkStep({ x: 0, z: 0 }, 0, { forward: true, back: false, left: false, right: false }, 0.1);
    expect(Math.hypot(d.x, d.z)).toBeCloseTo(Math.hypot(s.x, s.z));
  });
});

describe('aiming at things', () => {
  it('finds a box straight ahead and misses one behind', () => {
    const b = { min: { x: -1, y: -1, z: -3 }, max: { x: 1, y: 1, z: -2 } };
    expect(rayBox({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: -1 }, b)).toBeCloseTo(2);
    expect(rayBox({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 1 }, b)).toBeNull();
  });

  it('can reach every thing from somewhere the player can stand', () => {
    for (const { id, box } of INTERACTABLE_BOXES) {
      const target = centre(box);
      const stand = clampWalk(target.x, target.z);
      const eye = { x: stand.x, y: EYE_Y, z: stand.z };
      const dx = target.x - eye.x;
      const dy = target.y - eye.y;
      const dz = target.z - eye.z;
      const length = Math.hypot(dx, dy, dz);
      expect(length, id).toBeLessThanOrEqual(REACH);
      expect(aimedInteractable(eye, { x: dx / length, y: dy / length, z: dz / length }), id).toBe(id);
    }
  });

  it('looks at the tablet from the start when glancing down-right', () => {
    const eye = { x: 0, y: EYE_Y, z: 0.1 };
    const t = centre(LAYOUT.tablet);
    const yaw = Math.atan2(-(t.x - eye.x), -(t.z - eye.z));
    const pitch = Math.atan2(t.y - eye.y, Math.hypot(t.x - eye.x, t.z - eye.z));
    expect(aimedInteractable(eye, lookDirection(yaw, pitch))).toBe('tablet');
  });

  it('ignores things out of reach', () => {
    const eye = { x: WALK.maxX, y: EYE_Y, z: 0 };
    expect(aimedInteractable(eye, { x: -1, y: 0, z: 0 })).not.toBe('fridge');
  });
});

describe('the queue in the park', () => {
  it('brings the front customer right up to the window, outside the truck', () => {
    const front = queuePosition(spotX(0));
    expect(front.z).toBeLessThan(-TRUCK.depth / 2);
    expect(front.x).toBeGreaterThan(LAYOUT.window.min.x);
    expect(front.x).toBeLessThan(LAYOUT.window.max.x);
  });

  it('puts people further back further away', () => {
    const d = (s: number) => {
      const p = queuePosition(spotX(s));
      return Math.hypot(p.x, p.z);
    };
    for (let s = 1; s < QUEUE.maxWaiting; s++) expect(d(s)).toBeGreaterThan(d(s - 1));
  });

  it('keeps customers' + "'" + ' heads in the window: ground is lower than the truck floor', () => {
    const headTop = GROUND_Y + 1.75;
    expect(headTop).toBeGreaterThan(LAYOUT.window.min.y);
    expect(headTop).toBeLessThan(LAYOUT.window.max.y);
  });
});

describe('where orders are answered', () => {
  it('answers an order about only suppliers at the stock shelves, and anything with inventory at the fridge', () => {
    expect(objectForOrder('stock-ledger', ['suppliers'])).toBe('stock-shelves');
    expect(objectForOrder('stock-ledger', ['inventory'])).toBe('fridge');
    expect(objectForOrder('stock-ledger', ['inventory', 'suppliers'])).toBe('fridge');
    expect(OBJECT_STATION['stock-shelves']).toBe(OBJECT_STATION.fridge);
  });
});

describe('the places around the truck', () => {
  it('has things set out for every place', () => {
    for (const place of PLACES) expect(PLACE_PROPS[place.id].length, place.id).toBeGreaterThan(5);
  });

  for (const place of PLACES) {
    const pieces = PLACE_PROPS[place.id].map((p) => ({ name: `${place.id}: ${p.kind} ${p.x},${p.z}`, ...p, r: propRadius(p) }));

    it(`keeps everything off the path customers walk (${place.id})`, () => {
      for (const p of pieces) expect(distanceToQueuePath(p.x, p.z, place.id), p.name).toBeGreaterThanOrEqual(p.r + PATH_CLEARANCE);
    });

    it(`keeps the pieces apart from each other (${place.id})`, () => {
      for (const a of pieces) {
        for (const b of pieces) {
          if (a === b) continue;
          expect(Math.hypot(a.x - b.x, a.z - b.z), `${a.name} / ${b.name}`).toBeGreaterThanOrEqual(a.r + b.r);
        }
      }
    });
  }

  for (const place of PLACES) {
    it(`never walks people through the trailer or its car (${place.id})`, () => {
      // The trailer with its tongue, the car and bumpers, from above, and a little room round it.
      const inside = (x: number, z: number) => x > -10.3 && x < 3.5 && z > -1.45 && z < 1.45;
      for (let u = 0; u <= QUEUE.exitX; u += 5) {
        const p = queuePosition(u, place.id);
        expect(inside(p.x, p.z), `${place.id} at ${u}: ${p.x.toFixed(2)}, ${p.z.toFixed(2)}`).toBe(false);
      }
    });

    it(`queues straight out from the window (${place.id})`, () => {
      const spots = [0, 1, 2].map((s) => queuePosition(spotX(s), place.id));
      for (const s of spots) expect(s.z).toBeLessThan(-TRUCK.depth / 2);
      expect(spots[1].z).toBeLessThan(spots[0].z);
      expect(spots[2].z).toBeLessThan(spots[1].z);
    });
  }

  it('would catch a bench standing on the path (the bug this test was written for)', () => {
    // The old park bench at (−4.5, −7) stood right on the path.
    expect(distanceToQueuePath(-4.5, -7)).toBeLessThan(PROP_RADIUS.bench + PATH_CLEARANCE);
  });
});


describe('the truck tour', () => {
  it('stands inside the truck at every stop, looking at the object shown', () => {
    for (const stop of TOUR_STOPS) {
      expect(stop.eye.x).toBeGreaterThanOrEqual(WALK.minX);
      expect(stop.eye.x).toBeLessThanOrEqual(WALK.maxX);
      expect(stop.eye.z).toBeGreaterThanOrEqual(WALK.minZ);
      expect(stop.eye.z).toBeLessThanOrEqual(WALK.maxZ);
      const { yaw, pitch } = lookAtAngles(stop.eye, stop.target);
      // Nothing else stands between the camera and the object it shows.
      const dir = lookDirection(yaw, pitch);
      const hits = INTERACTABLE_BOXES.map((b) => ({ id: b.id, t: rayBox(stop.eye, dir, b.box) }))
        .filter((h): h is { id: typeof h.id; t: number } => h.t !== null)
        .sort((a, b) => a.t - b.t);
      expect(hits[0]?.id, stop.object).toBe(stop.object);
    }
  });

  it('visits every object the player can use, once', () => {
    expect(TOUR_STOPS.map((s) => s.object).sort()).toEqual([...new Set(INTERACTABLE_BOXES.map((b) => b.id))].sort());
  });
});

describe('stepping out of the back door', () => {
  const east = { forward: false, back: false, left: false, right: true };
  const walk = (keys: typeof east, yaw: number, steps: number, doorOpen: boolean, from = { x: 0, z: 0 }) => {
    let at = from;
    for (let i = 0; i < steps; i++) at = walkStep(at, yaw, keys, 0.05, false, 'park', doorOpen);
    return at;
  };
  it('keeps the player in while the door is shut, and lets them out when it is open', () => {
    expect(walk(east, 0, 400, false).x).toBeLessThanOrEqual(WALK.maxX);
    expect(walk(east, 0, 400, true).x).toBeGreaterThan(HX + 1);
  });
  it('keeps the player inside the truck when no place is given (the old rule)', () => {
    let at = { x: 0, z: 0 };
    for (let i = 0; i < 400; i++) at = walkStep(at, 0, east, 0.05);
    expect(at.x).toBeLessThanOrEqual(WALK.maxX);
  });
  it('never lets the player through the truck wall beside the door, or into the truck or its car from outside', () => {
    expect(walkable(WALK.maxX + 0.3, 1.0, 'park', true)).toBe(false);
    expect(walkable(WALK.maxX + 0.3, 0, 'park', true)).toBe(true);
    expect(walkable(0, -HZ - 0.2, 'park', true)).toBe(false); // beside the serving window wall
    expect(walkable(0, HZ + 0.2, 'park', true)).toBe(false); // the back wall
    expect(walkable(-HX - 3, 0, 'park', true)).toBe(false); // the car
  });
  it('is open all the way round the truck, inside the invisible walls', () => {
    expect(walkable(0, -HZ - 1.5, 'park', true) || walkable(1, -HZ - 1.6, 'park', true)).toBe(true); // in front
    expect(walkable(0, HZ + 1.2, 'park', true) || walkable(1, HZ + 1.3, 'park', true)).toBe(true); // behind
    expect(walkable(OUTSIDE.maxX + 1, 0, 'park', true)).toBe(false);
    expect(walkable(0, OUTSIDE.minZ - 1, 'park', true)).toBe(false);
  });
  it('can walk right round the truck from the door', () => {
    // Out of the door, then along the back, past the car end and along the front (a simple flood fill on a grid).
    const step = 0.25;
    const seen = new Set<string>();
    const key = (x: number, z: number) => `${Math.round(x / step)},${Math.round(z / step)}`;
    const queue: [number, number][] = [[HX + 0.9, 0]];
    seen.add(key(HX + 0.9, 0));
    for (let i = 0; i < queue.length; i++) {
      const [x, z] = queue[i];
      for (const [dx, dz] of [[step, 0], [-step, 0], [0, step], [0, -step]]) {
        const nx = x + dx;
        const nz = z + dz;
        if (!seen.has(key(nx, nz)) && walkable(nx, nz, 'park', true)) {
          seen.add(key(nx, nz));
          queue.push([nx, nz]);
        }
      }
    }
    // A point in front of the serving window is reached from the door by going round.
    expect(seen.has(key(0, -HZ - 1.5)) || seen.has(key(0.5, -HZ - 1.5))).toBe(true);
    // And so is a point beside the car, on the far side.
    expect(seen.has(key(-HX - 3, 2.5)) || seen.has(key(-HX - 3, 2.25))).toBe(true);
  });
  it('sets the eye lower on the ground than on the truck floor, and eases it down on the step', () => {
    expect(eyeHeight(0, 0)).toBe(EYE_Y);
    expect(eyeHeight(HX + 1, 0)).toBeCloseTo(EYE_Y + GROUND_Y, 5);
    expect(eyeHeight(0, -HZ - 1)).toBeCloseTo(EYE_Y + GROUND_Y, 5);
    const mid = eyeHeight(HX + 0.2, 0);
    expect(mid).toBeLessThan(EYE_Y);
    expect(mid).toBeGreaterThan(EYE_Y + GROUND_Y);
  });
  it('keeps the walkable ground clear of props in every place', () => {
    for (const { id } of PLACES) for (const p of PLACE_PROPS[id]) expect(walkable(p.x, p.z, id, true)).toBe(false);
  });
});

describe('the Manager at the back door', () => {
  it('stands clear of the swinging door, on the ground', () => {
    const d = LAYOUT.door;
    const width = d.max.z - d.min.z;
    const open = 1.35; // the door's open angle (build.ts setDoor)
    // The door hangs on its −z edge; its free end swings out to this point.
    const tip = { x: d.min.x + Math.sin(open) * width, z: d.min.z + Math.cos(open) * width };
    // Every point of the leaf is nearer the hinge than the tip; the Manager (0.3 m wide) must be beyond the whole arc.
    for (let k = 0; k <= 10; k++) {
      const a = (open * k) / 10;
      const x = d.min.x + Math.sin(a) * width;
      const z = d.min.z + Math.cos(a) * width;
      expect(Math.hypot(MANAGER_AT.x - x, MANAGER_AT.z - z)).toBeGreaterThan(0.35);
    }
    expect(MANAGER_AT.x).toBeGreaterThan(tip.x + 0.3);
  });
});

describe('what stands behind the truck', () => {
  it('has things in every place, none overlapping another or standing on the queue path', () => {
    for (const { id } of PLACES) {
      const all = [...PLACE_PROPS[id], ...BACK_PROPS[id]];
      expect(BACK_PROPS[id].length, id).toBeGreaterThanOrEqual(8);
      BACK_PROPS[id].forEach((p, i) => {
        expect(distanceToQueuePath(p.x, p.z, id), `${id} ${p.kind}`).toBeGreaterThan(propRadius(p) + PATH_CLEARANCE - 0.5);
        all.forEach((q, j) => {
          if (q === p) return;
          const bothBack = BACK_PROPS[id].includes(q);
          if (bothBack && j < PLACE_PROPS[id].length + i) return; // each pair once
          expect(Math.hypot(p.x - q.x, p.z - q.z), `${id}: ${p.kind} (${p.x}, ${p.z}) and ${q.kind} (${q.x}, ${q.z})`).toBeGreaterThanOrEqual((propRadius(p) + propRadius(q)) * 0.8);
        });
      });
    }
  });
});
