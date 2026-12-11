/**
 * Traffic for the streets (owner, 11 Dec 2026: a few cars on the roads, built like the tow car but with other shapes, in good size and
 * proportion, and not too often). Four shapes, each one clean side profile extruded across the width, with glass, wheels, lights and
 * bumpers laid on it: a sedan, a hatchback, a pickup and a van. `buildVehicle` returns a car centred on its own middle, facing −x.
 * `driveAlong` moves a few of them along a road, one pass every half a minute or so.
 */
import * as THREE from 'three';
import { block, mat } from './build';
import { mergeStatic } from './mergeStatic';
import { GROUND_Y } from './world';

export type VehicleKind = 'sedan' | 'hatch' | 'pickup' | 'van';
export const VEHICLE_KINDS: readonly VehicleKind[] = ['sedan', 'hatch', 'pickup', 'van'];
type Ink = Parameters<typeof mat>[0];
type Pt = readonly [number, number];

type Spec = {
  length: number;
  width: number;
  height: number;
  /** The side profile from the rear bottom, clockwise: rear, roof, windscreen, bonnet, nose. x runs 0 (rear) to −length (nose). */
  profile: readonly Pt[];
  /** The side glass (a polygon in the side plane). */
  glass: readonly Pt[];
  /** Dark pillars between the side windows (x). */
  pillars: readonly number[];
  wheels: readonly number[];
  radius: number;
  /** A sloped face to lay glass on: from its top (x, y) to its bottom (x, y), narrowed by `inset`. */
  front: readonly [number, number, number, number];
  rear?: readonly [number, number, number, number];
  /** The headlights' and tail lights' height range. */
  lights: readonly [number, number];
  /** Where the trim line runs (y). */
  trim: number;
};

const SPECS: Record<VehicleKind, Spec> = {
  sedan: {
    length: 4.5, width: 1.8, height: 1.45,
    profile: [[0, 0.3], [0, 0.85], [-0.15, 0.98], [-0.9, 1.0], [-1.45, 1.42], [-2.7, 1.45], [-3.3, 1.0], [-4.25, 0.9], [-4.48, 0.72], [-4.45, 0.3]],
    glass: [[-1.0, 1.04], [-1.5, 1.38], [-2.65, 1.4], [-3.18, 1.04]],
    pillars: [-2.0],
    wheels: [-0.95, -3.55], radius: 0.32,
    front: [-2.7, 1.4, -3.3, 1.04], rear: [-1.45, 1.38, -0.95, 1.04],
    lights: [0.6, 0.78], trim: 0.5,
  },
  hatch: {
    length: 3.9, width: 1.72, height: 1.5,
    profile: [[0, 0.3], [0, 1.05], [-0.2, 1.5], [-2.1, 1.5], [-2.9, 0.98], [-3.75, 0.86], [-3.9, 0.66], [-3.88, 0.3]],
    glass: [[-0.3, 1.04], [-0.38, 1.44], [-2.08, 1.44], [-2.8, 1.04]],
    pillars: [-1.2],
    wheels: [-0.8, -3.0], radius: 0.31,
    front: [-2.1, 1.44, -2.9, 1.0], rear: [-0.2, 1.44, 0, 1.08],
    lights: [0.6, 0.78], trim: 0.5,
  },
  pickup: {
    length: 5.3, width: 1.9, height: 1.75,
    profile: [[0, 0.45], [0, 1.05], [-1.7, 1.05], [-1.75, 1.72], [-3.0, 1.75], [-3.65, 1.1], [-5.1, 1.02], [-5.3, 0.8], [-5.3, 0.45]],
    glass: [[-1.82, 1.14], [-1.86, 1.68], [-2.95, 1.7], [-3.5, 1.14]],
    pillars: [-2.45],
    wheels: [-1.0, -4.3], radius: 0.38,
    front: [-3.0, 1.7, -3.65, 1.14],
    lights: [0.72, 0.92], trim: 0.62,
  },
  van: {
    length: 5.0, width: 1.95, height: 2.0,
    profile: [[0, 0.4], [0, 1.9], [-0.1, 2.0], [-3.4, 2.0], [-4.1, 1.2], [-4.85, 1.05], [-5.0, 0.8], [-5.0, 0.4]],
    glass: [[-2.75, 1.3], [-2.75, 1.92], [-3.38, 1.94], [-3.95, 1.3]],
    pillars: [],
    wheels: [-0.95, -4.05], radius: 0.36,
    front: [-3.4, 1.92, -4.1, 1.26],
    lights: [0.72, 0.95], trim: 0.6,
  },
};

/** The size (length, width, height in metres) of a kind of vehicle. */
export const vehicleSize = (kind: VehicleKind): { length: number; width: number; height: number } => {
  const s = SPECS[kind];
  return { length: s.length, width: s.width, height: s.height };
};

const g = GROUND_Y;

/** A flat shape in the side plane (x, y above the ground), laid on the car's side at depth z, on both sides. */
function sidePart(parent: THREE.Group, ink: Ink, points: readonly Pt[], z: number): void {
  const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, g + y)));
  for (const side of [1, -1]) {
    const mesh = new THREE.Mesh(new THREE.ShapeGeometry(shape), mat(ink));
    mesh.position.z = side * z;
    if (side < 0) mesh.scale.z = -1; // the far side is the same shape seen from the other way: mirrored, so it faces outwards again
    parent.add(mesh);
  }
}

function sideDisc(parent: THREE.Group, ink: Ink, x: number, y: number, radius: number, z: number): void {
  for (const side of [1, -1]) {
    const mesh = new THREE.Mesh(new THREE.CircleGeometry(radius, 18), mat(ink));
    mesh.position.set(x, g + y, side * z);
    if (side < 0) mesh.scale.z = -1;
    parent.add(mesh);
  }
}

function wheel(parent: THREE.Group, x: number, radius: number, half: number): void {
  for (const side of [1, -1]) {
    const z = side * (half - 0.04);
    const spin = (geometry: THREE.BufferGeometry, ink: Ink, dz: number) => {
      const m = new THREE.Mesh(geometry, mat(ink));
      m.rotation.x = Math.PI / 2;
      m.position.set(x, g + radius, z + side * dz);
      parent.add(m);
    };
    spin(new THREE.CylinderGeometry(radius, radius, 0.24, 18), 'night', 0);
    spin(new THREE.CylinderGeometry(radius * 0.68, radius * 0.68, 0.02, 14), 'concrete', 0.125);
    spin(new THREE.CylinderGeometry(0.05, 0.05, 0.03, 8), 'white', 0.14);
  }
}

/** A flat glass panel lying on a sloped face (top (x1, y1) to bottom (x2, y2)), a hair outside it, `facing` −1 at the front, +1 at the rear. */
function slopeGlass(car: THREE.Group, [x1, y1, x2, y2]: readonly [number, number, number, number], half: number, facing: -1 | 1): void {
  const len = Math.hypot(x2 - x1, y2 - y1);
  const up = new THREE.Vector3(x1 - x2, y1 - y2, 0).normalize();
  const across = new THREE.Vector3(0, 0, -facing);
  const normal = new THREE.Vector3().crossVectors(across, up);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2 * half, len), mat('tealLight'));
  mesh.matrixAutoUpdate = false;
  mesh.matrix.makeBasis(across, up, normal);
  mesh.matrix.setPosition(new THREE.Vector3((x1 + x2) / 2, g + (y1 + y2) / 2, 0).addScaledVector(normal, 0.008));
  car.add(mesh);
}

/** One vehicle in `paint`, centred on its own middle (x) with its wheels on the ground, facing −x. */
export function buildVehicle(kind: VehicleKind, paint: Ink): THREE.Group {
  const s = SPECS[kind];
  const W = s.width / 2;
  const car = new THREE.Group();
  const body = new THREE.Group();
  car.add(body);
  // The body: the profile pushed out across the width.
  const shape = new THREE.Shape(s.profile.map(([x, y]) => new THREE.Vector2(x, g + y)));
  const hull = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: s.width, bevelEnabled: false }), mat(paint));
  hull.position.z = -W;
  body.add(hull);
  // Side glass, pillars, the lower trim and the arches.
  sidePart(body, 'tealLight', s.glass, W + 0.004);
  for (const x of s.pillars) sidePart(body, 'ink', [[x - 0.05, s.glass[0][1] - 0.01], [x - 0.05, s.glass[1][1] + 0.01], [x + 0.05, s.glass[1][1] + 0.01], [x + 0.05, s.glass[0][1] - 0.01]], W + 0.008);
  for (const x of s.wheels) sideDisc(body, 'night', x, s.radius + 0.05, s.radius + 0.07, W + 0.008);
  const nose = -s.length;
  sidePart(body, 'inkSoft', [[-0.2, 0.3], [-0.2, s.trim], [nose + 0.2, s.trim], [nose + 0.2, 0.3]], W + 0.001);
  slopeGlass(body, s.front, W - 0.1, -1);
  if (s.rear) slopeGlass(body, s.rear, W - 0.14, 1);
  // Front: grille, headlights, bumper, plate.
  const [ly0, ly1] = s.lights;
  block(body, 'night', [nose - 0.02, g + ly0 - 0.1, -0.5, nose, g + ly1 - 0.02, 0.5]);
  for (const side of [-1, 1]) block(body, 'white', [nose - 0.03, g + ly0, side * (W - 0.28) - 0.17, nose, g + ly1, side * (W - 0.28) + 0.17]);
  block(body, 'inkSoft', [nose - 0.06, g + 0.28, -W + 0.04, nose + 0.2, g + 0.48, W - 0.04]);
  block(body, 'mustard', [nose - 0.075, g + 0.32, -0.24, nose - 0.06, g + 0.43, 0.24]);
  // Rear: bumper, tail lights, plate.
  block(body, 'inkSoft', [0, g + 0.28, -W + 0.04, 0.08, g + 0.48, W - 0.04]);
  const top = s.profile[1][1];
  for (const side of [-1, 1]) block(body, 'red', [0, g + Math.max(0.55, top - 0.45), side < 0 ? -W + 0.02 : W - 0.22, 0.02, g + Math.max(0.78, top - 0.2), side < 0 ? -W + 0.22 : W - 0.02]);
  block(body, 'mustard', [0.08, g + 0.32, -0.24, 0.095, g + 0.43, 0.24]);
  // Wheels, and a dark floor.
  for (const x of s.wheels) wheel(body, x, s.radius, W);
  block(body, 'night', [nose + 0.3, g + 0.2, -W + 0.14, -0.1, g + 0.32, W - 0.14]);
  body.position.x = s.length / 2; // centred
  mergeStatic(car); // a car never changes inside: its many small parts become a few meshes (one per material)
  return car;
}

export type Lane = {
  /** Across the road: z of the lane's middle. */
  z: number;
  /** +1 drives towards +x, −1 towards −x. */
  dir: 1 | -1;
};

/** Drive vehicles along a road: one per lane, at their own speed, one pass about every 40 seconds per lane. Returns the animation to register. */
export function driveAlong(group: THREE.Group, lanes: readonly Lane[], rand: () => number, y = 0, reach = 140, span = 700, count = 1): (time: number, rain: number) => void {
  const cars: { root: THREE.Group; speed: number; offset: number; lane: Lane }[] = [];
  const paints: Ink[] = ['red', 'mustard', 'teal', 'white', 'lilac', 'pink', 'tealDark', 'peach'];
  for (const lane of lanes) {
    for (let k = 0; k < count; k++) {
      const kind = VEHICLE_KINDS[Math.floor(rand() * VEHICLE_KINDS.length)];
      const root = buildVehicle(kind, paints[Math.floor(rand() * paints.length)]);
      root.rotation.y = lane.dir > 0 ? Math.PI : 0;
      root.position.y = y;
      root.visible = false;
      group.add(root);
      cars.push({ root, speed: 10 + rand() * 4, offset: rand() * span, lane });
    }
  }
  return (time) => {
    for (const c of cars) {
      const x = ((((c.offset + time * c.speed) % span) + span) % span) - span / 2;
      c.root.position.x = c.lane.dir > 0 ? x : -x;
      c.root.position.z = c.lane.z;
      c.root.visible = Math.abs(x) < reach; // beyond the far plane (or the end of a bridge) it is not drawn at all
    }
  };
}
