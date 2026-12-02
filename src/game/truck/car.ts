/**
 * The tow car (owner's request, 30 Nov 2026; rebuilt 1 Dec 2026 after the first model looked messy): a dark-blue
 * Kia Carnival minivan from about 2010 that pulls the food trailer. The body is one clean **side profile
 * extruded across the car's width** (a long glasshouse under a flat roof, a steep windscreen, a short sloped
 * bonnet, a blunt nose), so the silhouette is always right; glass, pillars, door lines, lights, bumpers and wheels
 * are thin flat parts laid on it, each at its own depth so nothing flickers. It faces −x (towards the garage door
 * and the road), with its rear bumper at x = 0 and its tow ball at x = +0.5; `buildCar` returns it in its own
 * coordinates, and exterior.ts puts it in front of the trailer. ⚠ Placeholder model (docs/ASSETS.md).
 */
import * as THREE from 'three';
import { block, mat } from './build';
import { GROUND_Y } from './world';

/** The car's length (rear bumper to front bumper), width and height in metres. */
export const CAR = { length: 5.0, width: 1.9, height: 1.75, towBall: 0.5 } as const;

const L = CAR.length;
const W = CAR.width / 2;
const g = GROUND_Y;
/** Wheel centres (x) and radius. */
const WHEELS = [-0.95, -3.95] as const;
const R = 0.34;

/**
 * The body's side profile as (x, y above the ground) points, clockwise from the rear bottom:
 * tailgate, roof, windscreen, bonnet, nose, underside.
 */
export const PROFILE: readonly (readonly [number, number])[] = [
  [0, 0.32], [0, 1.18], [-0.1, 1.62], [-0.2, 1.75], // rear, tailgate leaning forward to the roof
  [-2.8, 1.75], [-3.55, 1.02], // roof, then the steep windscreen
  [-4.7, 0.9], [-4.98, 0.82], [-5.0, 0.55], [-4.96, 0.32], // bonnet, nose
];

/** A flat shape in the side plane (x, y above the ground), as a mesh laid on the car's side at depth z. */
function sidePart(parent: THREE.Group, ink: Parameters<typeof mat>[0], points: readonly (readonly [number, number])[], z: number): void {
  const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, g + y)));
  for (const side of [1, -1]) {
    const mesh = new THREE.Mesh(new THREE.ShapeGeometry(shape), mat(ink));
    mesh.position.z = side * z;
    // The far side is the same shape seen from the other way: mirrored in z, which flips its facing back.
    if (side < 0) mesh.scale.z = -1;
    parent.add(mesh);
  }
}

/** A disc on the car's side (wheel arch, hub), lying flat on it. */
function sideDisc(parent: THREE.Group, ink: Parameters<typeof mat>[0], x: number, y: number, radius: number, z: number, sides = 20): void {
  for (const side of [1, -1]) {
    const mesh = new THREE.Mesh(new THREE.CircleGeometry(radius, sides), mat(ink));
    mesh.position.set(x, g + y, side * z);
    if (side < 0) mesh.scale.z = -1;
    parent.add(mesh);
  }
}

function wheel(parent: THREE.Group, x: number): void {
  for (const side of [1, -1]) {
    const z = side * (W - 0.02);
    const spin = (geometry: THREE.BufferGeometry, ink: Parameters<typeof mat>[0], dz: number) => {
      const m = new THREE.Mesh(geometry, mat(ink));
      m.rotation.x = Math.PI / 2;
      m.position.set(x, g + R, z + side * dz);
      parent.add(m);
    };
    spin(new THREE.CylinderGeometry(R, R, 0.26, 20), 'night', 0);
    spin(new THREE.CylinderGeometry(0.235, 0.235, 0.02, 16), 'concrete', 0.135);
    spin(new THREE.CylinderGeometry(0.06, 0.06, 0.03, 8), 'white', 0.15);
    // Five spokes: thin flat boxes turned round the axle.
    for (let i = 0; i < 5; i++) {
      const spoke = block(parent, 'white', [-0.2, -0.016, -0.004, 0.2, 0.016, 0.004]);
      spoke.position.set(x, g + R, z + side * 0.152);
      spoke.rotation.z = (i * Math.PI) / 5;
    }
  }
}

export function buildCar(): THREE.Group {
  const car = new THREE.Group();

  // ── The body: the profile pushed out across the width ──
  const shape = new THREE.Shape(PROFILE.map(([x, y]) => new THREE.Vector2(x, g + y)));
  const body = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: CAR.width, bevelEnabled: false }), mat('ink'));
  body.position.z = -W;
  car.add(body);

  // ── Side glass and pillars (depth: glass first, pillars on top of it) ──
  const belt = 1.04;
  const top = 1.64;
  // One long strip of glass under the roof, from the rear quarter to the windscreen pillar.
  sidePart(car, 'tealLight', [[-0.34, belt], [-0.3, top], [-2.88, top], [-3.5, belt]], W + 0.004);
  // The B, C and D pillars, and the sill of the windows, as dark strips on the glass.
  for (const x of [-0.9, -2.3]) sidePart(car, 'ink', [[x - 0.05, belt - 0.02], [x - 0.05, top + 0.02], [x + 0.05, top + 0.02], [x + 0.05, belt - 0.02]], W + 0.008);
  sidePart(car, 'ink', [[-0.34, belt - 0.03], [-0.34, belt + 0.04], [-3.52, belt + 0.04], [-3.52, belt - 0.03]], W + 0.008);
  // The wheel arches: dark discs behind the wheels, and the body's lower trim.
  for (const x of WHEELS) sideDisc(car, 'night', x, R + 0.06, R + 0.06, W + 0.004);
  sidePart(car, 'inkSoft', [[-0.3, 0.32], [-0.3, 0.46], [-4.7, 0.46], [-4.7, 0.32]], W + 0.004);
  // Door lines (front door, sliding door, tailgate gap) and handles.
  for (const x of [-0.9, -2.3, -3.5]) sidePart(car, 'night', [[x - 0.008, 0.46], [x - 0.008, belt - 0.03], [x + 0.008, belt - 0.03], [x + 0.008, 0.46]], W + 0.006);
  for (const x of [-1.9, -2.7]) sidePart(car, 'concrete', [[x, 0.9], [x, 0.94], [x + 0.16, 0.94], [x + 0.16, 0.9]], W + 0.006);
  // A character line along the side.
  sidePart(car, 'inkSoft', [[-0.2, 0.72], [-0.2, 0.745], [-4.5, 0.745], [-4.5, 0.72]], W + 0.003);

  // ── Windscreen and tailgate glass, flat panels leaning like the body ──
  windscreen(car);
  tailgateGlass(car);

  // ── Front: grille, headlights, fog lights, bumper, badge, plate ──
  const nose = -L;
  block(car, 'night', [nose - 0.02, g + 0.56, -0.52, nose, g + 0.78, 0.52]); // grille opening
  for (const y of [0.6, 0.66, 0.72]) block(car, 'inkSoft', [nose - 0.03, g + y, -0.48, nose - 0.02, g + y + 0.025, 0.48]);
  block(car, 'concrete', [nose - 0.035, g + 0.66 - 0.03, -0.05, nose - 0.03, g + 0.66 + 0.03, 0.05]); // badge
  for (const s of [-1, 1]) {
    const zc = s * 0.72;
    block(car, 'white', [nose - 0.03, g + 0.62, zc - 0.18, nose, g + 0.8, zc + 0.18]); // headlight
    block(car, 'mustard', [nose - 0.03, g + 0.42, s * 0.66 - 0.08, nose - 0.01, g + 0.5, s * 0.66 + 0.08]); // fog light
  }
  block(car, 'inkSoft', [nose - 0.06, g + 0.3, -W + 0.03, nose + 0.2, g + 0.52, W - 0.03]); // bumper
  block(car, 'mustard', [nose - 0.075, g + 0.34, -0.26, nose - 0.06, g + 0.46, 0.26]); // plate
  // ── Rear: bumper, tail lights up the corners, plate ──
  block(car, 'inkSoft', [0, g + 0.3, -W + 0.03, 0.08, g + 0.52, W - 0.03]);
  for (const s of [-1, 1]) block(car, 'red', [0, g + 0.78, s < 0 ? -W + 0.02 : W - 0.24, 0.02, g + 1.22, s < 0 ? -W + 0.24 : W - 0.02]);
  block(car, 'mustard', [0.08, g + 0.34, -0.26, 0.095, g + 0.46, 0.26]);

  // ── Roof rails and mirrors ──
  for (const s of [-1, 1]) {
    block(car, 'inkSoft', [-2.7, g + 1.75, s * 0.78 - 0.025, -0.35, g + 1.8, s * 0.78 + 0.025]);
    // A mirror: an arm and a small housing, at the foot of the windscreen pillar.
    block(car, 'ink', [-3.28, g + 1.0, s * (W + 0.02) - 0.02, -3.18, g + 1.04, s * (W + 0.14) + 0.02]);
    block(car, 'ink', [-3.34, g + 1.02, s * (W + 0.14) - 0.04, -3.14, g + 1.2, s * (W + 0.17) + 0.04]);
  }
  for (const x of [-1.1, -2.0]) block(car, 'inkSoft', [x - 0.025, g + 1.75, -0.78, x + 0.025, g + 1.79, 0.78]);

  // ── Wheels ──
  for (const x of WHEELS) wheel(car, x);

  // ── Underneath: a dark floor, and the tow bar with its ball ──
  block(car, 'night', [-L + 0.3, g + 0.2, -W + 0.12, -0.1, g + 0.32, W - 0.12]);
  block(car, 'inkSoft', [0.1, g + 0.4, -0.05, CAR.towBall - 0.06, g + 0.46, 0.05]);
  block(car, 'ink', [CAR.towBall - 0.025, g + 0.43, -0.025, CAR.towBall + 0.025, g + 0.5, 0.025]);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), mat('concrete'));
  ball.position.set(CAR.towBall, g + 0.52, 0);
  car.add(ball);
  return car;
}

/** The windscreen: a flat panel lying on the sloped front of the glasshouse, a little inside the body's width. */
function windscreen(car: THREE.Group): void {
  // Both ends lie on the body's sloped face (from (−2.8, 1.75) to (−3.55, 1.02)), so the glass sits just outside it.
  const x = (y: number) => -2.8 + (-0.75 * (1.75 - y)) / 0.73;
  const [x1, y1] = [x(1.64), 1.64];
  const [x2, y2] = [x(1.04), 1.04];
  placeGlass(car, x1, y1, x2, y2, W - 0.1, -1);
}

/** The tailgate glass, leaning forward like the tailgate. */
function tailgateGlass(car: THREE.Group): void {
  const x = (y: number) => (-0.1 * (y - 1.18)) / 0.44; // the tailgate's face, from (0, 1.18) to (−0.1, 1.62)
  placeGlass(car, x(1.56), 1.56, x(1.28), 1.28, W - 0.22, 1);
}

/**
 * A flat panel from (x1, y1) (its top edge) to (x2, y2) (its bottom edge) in the side plane, spanning ±`half`
 * across the car and sitting a hair outside the body's sloped face. `facing` is −1 for the front (the outside looks
 * forward and up, towards −x) and +1 for the rear (backwards and up). The panel's own axes are set directly: its
 * width runs along z, its length up the slope, and its normal points out of the body.
 */
function placeGlass(car: THREE.Group, x1: number, y1: number, x2: number, y2: number, half: number, facing: -1 | 1): void {
  const len = Math.hypot(x2 - x1, y2 - y1);
  const up = new THREE.Vector3(x1 - x2, y1 - y2, 0).normalize(); // up the slope
  const across = new THREE.Vector3(0, 0, -facing); // chosen so that across × up points out of the body
  const normal = new THREE.Vector3().crossVectors(across, up);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2 * half, len), mat('tealLight'));
  mesh.matrixAutoUpdate = false;
  mesh.matrix.makeBasis(across, up, normal);
  const mid = new THREE.Vector3((x1 + x2) / 2, g + (y1 + y2) / 2, 0).addScaledVector(normal, 0.008);
  mesh.matrix.setPosition(mid);
  car.add(mesh);
}
