import * as THREE from 'three';
import type { PlaceId } from '../../sql-core/truck/places';

/**
 * The morning map as a picture taken from a 3D model (owner, 7 Dec 2026: the pixel map was hard to read): a small low-poly
 * city seen from above at an angle, with home, the park, the school, the square, the skatepark and the harbour joined by
 * roads. `renderCityMap()` takes one photo of it and works out where every stop lands on the picture, so the pins can sit
 * on the right buildings. Pure three.js (no game code); the photo is taken once and kept.
 */
export type MapStop = PlaceId | 'home';
export type MapSpot = { x: number; y: number };

/** Where each stop is in the model (x across, z down the picture), in metres. */
export const STOP_AT: Record<MapStop, { x: number; z: number }> = {
  home: { x: -37, z: -7 },
  park: { x: -12, z: 0 },
  school: { x: 0, z: -19 },
  square: { x: 25, z: -13 },
  skatepark: { x: 31, z: 11 },
  harbour: { x: -31, z: 14 },
};

/** Roads: pairs of stops. */
export const ROADS: readonly [MapStop, MapStop][] = [
  ['home', 'park'],
  ['park', 'school'],
  ['school', 'square'],
  ['square', 'skatepark'],
  ['park', 'skatepark'],
  ['park', 'harbour'],
];

const COLOUR = {
  grass: 0x79b25d, grassDark: 0x4f8a49, road: 0xe8cf9f, roadEdge: 0xb89b66, water: 0x5aa9d6, sand: 0xe6d6b6, concrete: 0x9fa1ab,
  brick: 0xb98154, cream: 0xf6e7c8, roof: 0xb1532f, slate: 0x4c6170, white: 0xfffaf0, red: 0xe4573d, teal: 0x2b9c8e, wood: 0xc27b4b,
  woodDark: 0x8a5134, trunk: 0x6e4430, leaf: 0x3f7f3a, leaf2: 0x5c9a3d, navy: 0x2c3640, mustard: 0xf2b234,
};

const material = (hex: number) => new THREE.MeshLambertMaterial({ color: hex });
const shared = new Map<number, THREE.MeshLambertMaterial>();
const mat = (hex: number) => {
  let m = shared.get(hex);
  if (!m) shared.set(hex, (m = material(hex)));
  return m;
};

/** A box standing on the ground at (x, z), `h` tall (y from `y0`). */
function box(g: THREE.Object3D, hex: number, x: number, z: number, w: number, h: number, d: number, y0 = 0, rotY = 0): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(hex));
  mesh.position.set(x, y0 + h / 2, z);
  mesh.rotation.y = rotY;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  g.add(mesh);
  return mesh;
}
function cyl(g: THREE.Object3D, hex: number, x: number, z: number, r: number, h: number, y0 = 0, top = r, sides = 16): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(top, r, h, sides), mat(hex));
  mesh.position.set(x, y0 + h / 2, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  g.add(mesh);
  return mesh;
}
/** A pitched roof (a four-sided pyramid) over a footprint. */
function roof(g: THREE.Object3D, hex: number, x: number, z: number, w: number, d: number, h: number, y0: number): void {
  const mesh = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1, 4), mat(hex));
  mesh.scale.set(w * 1.414, h, d * 1.414);
  mesh.rotation.y = Math.PI / 4;
  mesh.position.set(x, y0 + h / 2, z);
  mesh.castShadow = true;
  g.add(mesh);
}
function tree(g: THREE.Object3D, x: number, z: number, s = 1, hex = COLOUR.leaf): void {
  cyl(g, COLOUR.trunk, x, z, 0.35 * s, 1.6 * s);
  const crown = new THREE.Mesh(new THREE.ConeGeometry(1.7 * s, 4.2 * s, 7), mat(hex));
  crown.position.set(x, 1.4 * s + 2.1 * s, z);
  crown.castShadow = true;
  g.add(crown);
}
function road(g: THREE.Object3D, a: { x: number; z: number }, b: { x: number; z: number }): void {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const len = Math.hypot(dx, dz);
  const angle = -Math.atan2(dz, dx);
  const mx = (a.x + b.x) / 2;
  const mz = (a.z + b.z) / 2;
  const edge = box(g, COLOUR.roadEdge, mx, mz, len, 0.12, 3.4, 0, angle);
  edge.castShadow = false;
  const top = box(g, COLOUR.road, mx, mz, len, 0.16, 2.6, 0, angle);
  top.castShadow = false;
}

function home(g: THREE.Group): void {
  const { x, z } = STOP_AT.home;
  cyl(g, COLOUR.grassDark, x, z, 8, 0.1, 0, 8, 24).castShadow = false;
  box(g, COLOUR.cream, x, z - 1, 7, 4.2, 5.5);
  roof(g, COLOUR.roof, x, z - 1, 7.6, 6.1, 3.4, 4.2);
  box(g, COLOUR.woodDark, x + 1.5, z + 1.8, 1.4, 2.4, 0.3);
  box(g, COLOUR.mustard, x - 1.7, z + 1.8, 1.4, 1.4, 0.3, 1.2);
  box(g, COLOUR.brick, x + 2.2, z - 3, 1, 2.4, 1, 4.2);
  // The truck, parked beside it: the red trailer and the navy car that tows it.
  box(g, COLOUR.white, x - 3.2, z + 6, 6.4, 3, 2.8, 0.5);
  box(g, COLOUR.red, x - 3.2, z + 6, 6.5, 1.2, 2.9, 0.5);
  box(g, COLOUR.teal, x - 3.2, z + 7.5, 5.4, 0.5, 0.6, 2.8);
  for (let i = -3; i <= 3; i++) box(g, COLOUR.white, x + i * 1.05, z + 3.4, 0.12, 0.8, 0.12, 0); // a picket fence
  box(g, COLOUR.white, x, z + 3.4, 7.2, 0.08, 0.08, 0.55);
  for (const [dx, hex] of [[-3.2, COLOUR.red], [3.2, COLOUR.mustard]] as const) box(g, hex, x + dx, z + 2.6, 1.2, 0.4, 0.8, 0.1); // flower beds
  tree(g, x - 6.5, z - 3.5, 0.9, COLOUR.leaf2);
  box(g, COLOUR.navy, x + 3.4, z + 6, 4.6, 2.1, 2.2, 0.5);
  box(g, COLOUR.slate, x + 3.6, z + 6, 2.6, 0.9, 2.1, 2.6);
}
/** A gable roof: a triangular prism over a footprint (`w` along x, `d` along z), ridge along x. */
function gable(g: THREE.Object3D, hex: number, x: number, z: number, w: number, d: number, h: number, y0: number): void {
  const shape = new THREE.Shape();
  shape.moveTo(-d / 2 - 0.3, 0);
  shape.lineTo(d / 2 + 0.3, 0);
  shape.lineTo(0, h);
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: w + 0.6, bevelEnabled: false });
  geometry.translate(0, 0, -(w + 0.6) / 2);
  geometry.rotateY(Math.PI / 2);
  const mesh = new THREE.Mesh(geometry, mat(hex));
  mesh.position.set(x, y0, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  g.add(mesh);
}
/** A picnic table with a red parasol over it. */
function picnic(g: THREE.Object3D, x: number, z: number, rotY = 0): void {
  const h = new THREE.Group();
  h.position.set(x, 0, z);
  h.rotation.y = rotY;
  g.add(h);
  box(h, COLOUR.wood, 0, 0, 1.8, 0.14, 0.9, 0.7);
  for (const dz of [-0.75, 0.75]) box(h, COLOUR.woodDark, 0, dz, 1.8, 0.1, 0.35, 0.4);
  cyl(h, COLOUR.concrete, 0, 0, 0.05, 2.4, 0, 0.05, 6);
  const shade = new THREE.Mesh(new THREE.ConeGeometry(1.5, 0.6, 8), mat(COLOUR.red));
  shade.position.set(0, 2.7, 0);
  shade.castShadow = true;
  h.add(shade);
}
function parkLamp(g: THREE.Object3D, x: number, z: number): void {
  cyl(g, 0x3b4452, x, z, 0.09, 3.2, 0, 0.06, 8);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 6), mat(0xffe9a8));
  head.position.set(x, 3.4, z);
  g.add(head);
}
/** A small trailer (another food truck): a box on wheels with a window, an awning and a coloured band. */
function trailer(g: THREE.Object3D, hex: number, x: number, z: number, rotY: number): void {
  const h = new THREE.Group();
  h.position.set(x, 0, z);
  h.rotation.y = rotY;
  g.add(h);
  box(h, COLOUR.white, 0, 0, 5, 2.4, 2.3, 0.5);
  box(h, hex, 0, 0, 5.1, 0.9, 2.4, 0.5);
  box(h, COLOUR.navy, 0, 1.17, 2.6, 0.9, 0.1, 1.5);
  box(h, hex, 0, 1.3, 3, 0.15, 0.7, 2.25);
  for (const dx of [-1.2, 1.2]) cyl(h, COLOUR.navy, dx, 1.25, 0.5, 0.3, 0, 0.5, 10).rotation.x = Math.PI / 2;
}
/**
 * The park (world.ts, terrain.ts): a round green with gravel walks meeting at a plaza with a fountain, picnic tables under red
 * parasols, benches, lamps, flower beds, a pond, trees all round, and two other food trailers parked at the edge.
 */
function park(g: THREE.Group): void {
  const { x, z } = STOP_AT.park;
  cyl(g, COLOUR.leaf2, x, z, 10, 0.12, 0, 10, 28).castShadow = false;
  const pond = cyl(g, COLOUR.water, x + 4.6, z + 4.6, 2.6, 0.2, 0, 2.6, 20);
  pond.castShadow = false;
  cyl(g, COLOUR.sand, x, z, 4.4, 0.18, 0, 4.4, 24).castShadow = false; // the plaza
  cyl(g, COLOUR.concrete, x, z, 1.5, 0.6, 0.18, 1.5, 16); // the fountain: a basin, water and a jet
  cyl(g, COLOUR.water, x, z, 1.2, 0.68, 0.18, 1.2, 16);
  cyl(g, COLOUR.concrete, x, z, 0.22, 1.6, 0.18, 0.15, 8);
  for (const [dx, dz, s] of [[-7, -3, 1.1], [-7.5, 3, 1], [5, -7, 1.2], [8, -2.5, 0.9], [-2, 7.5, 1], [2, -8, 0.9], [8.5, 3.5, 1.1], [-5, -7.5, 1]] as const) tree(g, x + dx, z + dz, s, dx % 2 ? COLOUR.leaf : COLOUR.leaf2);
  picnic(g, x - 5.6, z + 1.2, 0.3);
  picnic(g, x + 1.5, z - 5.6, -0.2);
  box(g, COLOUR.woodDark, x - 2.4, z + 3.6, 2.2, 0.5, 0.6, 0.35, 0.9); // benches
  box(g, COLOUR.woodDark, x + 3, z - 2.8, 2.2, 0.5, 0.6, 0.35, -0.7);
  parkLamp(g, x - 3.2, z - 3);
  parkLamp(g, x + 3.4, z + 2.6);
  for (const [dx, dz, hex] of [[-4.2, 5, COLOUR.red], [-3.2, 6, COLOUR.mustard], [3.6, 6.2, COLOUR.red]] as const) box(g, hex, x + dx, z + dz, 1.4, 0.45, 0.9, 0.12); // flower beds
  trailer(g, COLOUR.teal, x + 11, z - 6, -0.5);
  trailer(g, COLOUR.mustard, x - 11, z - 7, 0.5);
}
/**
 * The school (world.ts): a brick building with a gable roof, a middle entrance with steps and a clock, tall windows, a
 * basketball court in front with two hoops, a bike rack, a flag pole and a fence along the street.
 */
function school(g: THREE.Group): void {
  const { x, z } = STOP_AT.school;
  box(g, COLOUR.concrete, x, z + 1, 20, 0.15, 14, 0).castShadow = false;
  box(g, COLOUR.brick, x, z - 3.5, 15, 4.6, 4.8);
  gable(g, COLOUR.slate, x, z - 3.5, 15, 4.8, 2.2, 4.6);
  for (const dx of [-5.2, -3, 3, 5.2]) box(g, 0xcfe6f2, x + dx, z - 0.97, 1.1, 1.6, 0.12, 1.4); // windows
  box(g, COLOUR.cream, x, z - 1.1, 3.2, 3.6, 0.5, 0); // the entrance
  gable(g, COLOUR.roof, x, z - 0.9, 3.4, 1.5, 1.2, 3.6);
  box(g, COLOUR.woodDark, x, z - 0.82, 1.4, 2.2, 0.15, 0.2);
  for (let i = 0; i < 3; i++) box(g, 0xb5b7c0, x, z - 0.5 + i * 0.5, 3.2, 0.3 - i * 0.1, 0.5, 0.15); // steps
  const clock = cyl(g, COLOUR.white, x, z - 0.6, 0.55, 0.14, 4.4, 0.55, 14);
  clock.rotation.x = Math.PI / 2;
  clock.position.set(x, 4.6, z - 0.62);
  // The basketball court in front: a painted slab with lines and two hoops.
  box(g, 0xc8643a, x - 3.5, z + 5, 10, 0.12, 6, 0.15).castShadow = false;
  box(g, COLOUR.white, x - 3.5, z + 5, 0.1, 0.02, 5.6, 0.27).castShadow = false;
  box(g, COLOUR.white, x - 3.5, z + 5, 9.6, 0.02, 0.08, 0.27).castShadow = false;
  for (const dx of [-8, 1]) {
    cyl(g, COLOUR.concrete, x + dx, z + 5, 0.07, 3.2, 0.15, 0.07, 6);
    box(g, COLOUR.white, x + dx + (dx < -4 ? 0.4 : -0.4), z + 5, 0.1, 1.0, 1.4, 3.0);
  }
  // A bike rack, a flag pole and the fence.
  for (let i = 0; i < 4; i++) box(g, COLOUR.red, x + 6 + i * 0.6, z + 3, 0.1, 0.7, 0.5, 0.15);
  cyl(g, COLOUR.concrete, x + 8.5, z + 0.5, 0.1, 6, 0.15, 0.08, 6);
  box(g, COLOUR.red, x + 9.1, z + 0.5, 1.2, 0.7, 0.08, 5.3);
  for (let i = -9; i <= 9; i++) box(g, 0x4c5260, x + i * 1.05, z + 7.8, 0.06, 1.0, 0.06, 0.15);
  box(g, 0x4c5260, x, z + 7.8, 20, 0.06, 0.06, 1.0);
}
/** A market stall: a table under a striped canopy on four poles, with crates of goods. */
function stall(g: THREE.Object3D, x: number, z: number, rotY: number, hex: number): void {
  const h = new THREE.Group();
  h.position.set(x, 0, z);
  h.rotation.y = rotY;
  g.add(h);
  box(h, COLOUR.wood, 0, 0, 3, 0.9, 1.2, 0);
  for (const dx of [-1.4, 1.4]) for (const dz of [-0.6, 0.6]) box(h, COLOUR.woodDark, dx, dz, 0.1, 2.4, 0.1, 0);
  for (let i = 0; i < 6; i++) box(h, i % 2 ? COLOUR.white : hex, -1.25 + i * 0.5, 0, 0.5, 0.12, 1.7, 2.4);
  box(h, hex, 0, 0.8, 3, 0.35, 0.1, 2.1);
  for (const [dx, c] of [[-0.9, COLOUR.red], [0, COLOUR.mustard], [0.9, COLOUR.leaf2]] as const) box(h, c, dx, 0, 0.6, 0.3, 0.5, 0.9);
}
/** A row of windows on a wall facing +z. */
function windows(g: THREE.Object3D, x: number, z: number, count: number, gap: number, y: number, w = 0.9, h = 1.1): void {
  for (let i = 0; i < count; i++) box(g, 0xcfe6f2, x + (i - (count - 1) / 2) * gap, z, w, h, 0.12, y);
}
/**
 * The town square (world.ts): a sandy plaza with a fountain, a row of shophouses with pitched roofs and striped awnings, a
 * clock tower, three market stalls, planters, benches and lamps, and a tree.
 */
function square(g: THREE.Group): void {
  const { x, z } = STOP_AT.square;
  box(g, COLOUR.sand, x, z, 16, 0.15, 14, 0).castShadow = false;
  box(g, 0xd9c79c, x, z + 1, 10, 0.05, 8, 0.15).castShadow = false; // a paved centre
  cyl(g, COLOUR.concrete, x - 3, z + 2, 2.2, 0.7);
  cyl(g, COLOUR.water, x - 3, z + 2, 1.8, 0.75);
  cyl(g, COLOUR.concrete, x - 3, z + 2, 0.35, 2);
  // The row of shophouses behind: each with a pitched roof, windows, a door and a striped awning.
  [COLOUR.teal, COLOUR.mustard, COLOUR.red].forEach((hex, i) => {
    const sx = x - 6.5 + i * 4.3;
    const floors = 4.5 + (i % 2);
    box(g, hex, sx, z - 7.8, 4, floors, 3);
    gable(g, COLOUR.roof, sx, z - 7.8, 4, 3, 1.4, floors);
    windows(g, sx, z - 6.25, 2, 1.7, floors - 1.6);
    box(g, COLOUR.woodDark, sx, z - 6.25, 0.9, 1.6, 0.12, 0);
    for (let k = 0; k < 4; k++) box(g, k % 2 ? COLOUR.white : COLOUR.red, sx - 1.4 + k * 0.7, z - 5.85, 0.7, 0.1, 0.9, 1.9);
  });
  // The clock tower on the right: a brick shaft, a clock face and a pointed roof.
  box(g, COLOUR.brick, x + 4.5, z - 2.5, 2.6, 8, 2.6);
  box(g, COLOUR.cream, x + 4.5, z - 2.5, 2.9, 0.3, 2.9, 5.6);
  const face = cyl(g, COLOUR.white, x + 4.5, z - 0.9, 0.7, 0.2, 6.2, 0.7, 14);
  face.rotation.x = Math.PI / 2;
  face.position.set(x + 4.5, 6.6, z - 1.15);
  box(g, COLOUR.navy, x + 4.5, z - 1.03, 0.08, 0.5, 0.05, 6.35);
  roof(g, COLOUR.slate, x + 4.5, z - 2.5, 2.8, 2.8, 2.6, 8);
  // The stalls, planters, benches and lamps.
  stall(g, x - 5, z - 3.2, 0.2, COLOUR.red);
  stall(g, x + 6.2, z + 3.6, -0.9, COLOUR.teal);
  stall(g, x + 0.8, z - 4, 0, COLOUR.mustard);
  for (const [dx, dz] of [[-6.2, 3.6], [3, 4.8]] as const) {
    box(g, COLOUR.woodDark, x + dx, z + dz, 1.8, 0.6, 0.8, 0);
    box(g, COLOUR.leaf2, x + dx, z + dz, 1.6, 0.5, 0.6, 0.6);
  }
  box(g, COLOUR.woodDark, x + 6.4, z - 5.2, 2.2, 0.5, 0.6, 0.35, -0.4);
  parkLamp(g, x - 3.8, z + 5.2);
  parkLamp(g, x + 2.6, z + 5.6);
  tree(g, x - 7, z + 4.5, 0.9, COLOUR.leaf);
}
/**
 * A quarter pipe: a flat run that curves up into a steep wall (a concave ramp), `w` long, `h` high and `d` wide, with a steel
 * coping along the lip. It stands with its wall at +x before turning by `rotY`.
 */
function quarterPipe(g: THREE.Object3D, hex: number, x: number, z: number, w: number, h: number, d: number, rotY: number): void {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(w, 0);
  shape.lineTo(w, h);
  shape.quadraticCurveTo(w * 0.62, 0.04, 0, 0);
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: false, curveSegments: 10 });
  geometry.translate(-w / 2, 0, -d / 2);
  const mesh = new THREE.Mesh(geometry, mat(hex));
  mesh.position.set(x, 0.2, z);
  mesh.rotation.y = rotY;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  g.add(mesh);
  const holder = new THREE.Group();
  holder.position.set(x, 0.2, z);
  holder.rotation.y = rotY;
  g.add(holder);
  box(holder, 0xd9dbe2, w / 2 + 0.05, 0, 0.16, 0.16, d + 0.1, h - 0.08); // the steel coping on the lip
  box(holder, 0x6f7380, w / 2 - 0.3, 0, 0.6, h - 0.2, d, 0.02).castShadow = false; // the back, so it is a solid block from behind
}
/** A fun box: a low block with ramped ends and a flat top, with a painted edge and a ledge along it. */
function funBox(g: THREE.Object3D, x: number, z: number, rotY: number): void {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(5.6, 0);
  shape.lineTo(4.4, 1.1);
  shape.lineTo(1.2, 1.1);
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: 2.6, bevelEnabled: false });
  geometry.translate(-2.8, 0, -1.3);
  const mesh = new THREE.Mesh(geometry, mat(0x8d90a0));
  mesh.position.set(x, 0.2, z);
  mesh.rotation.y = rotY;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  g.add(mesh);
  const holder = new THREE.Group();
  holder.position.set(x, 0.2, z);
  holder.rotation.y = rotY;
  g.add(holder);
  box(holder, COLOUR.mustard, 0, -1.34, 3.2, 0.12, 0.12, 1.1); // the painted ledge edge
  box(holder, 0xd9dbe2, 0, 0, 3.2, 0.1, 2.7, 1.1); // the metal cap on top
}
/** A grind rail on two posts. */
function grindRail(g: THREE.Object3D, x: number, z: number, rotY: number): void {
  const holder = new THREE.Group();
  holder.position.set(x, 0.2, z);
  holder.rotation.y = rotY;
  g.add(holder);
  box(holder, COLOUR.mustard, 0, 0, 4.6, 0.18, 0.18, 0.8);
  for (const dx of [-2, 2]) box(holder, 0x5e6270, dx, 0, 0.2, 0.8, 0.2, 0);
}
/** A step set with a rail: three steps up and a side rail. */
function stairs(g: THREE.Object3D, x: number, z: number): void {
  for (let i = 0; i < 3; i++) box(g, 0xa9abb5, x, z - i * 0.7, 3.4, 0.3 + i * 0.3, 0.7, 0.2);
  box(g, COLOUR.mustard, x + 1.85, z - 0.7, 0.12, 0.12, 2.2, 1.0);
}
function lampPost(g: THREE.Object3D, x: number, z: number): void {
  cyl(g, 0x4c5260, x, z, 0.1, 3.6, 0.2, 0.07, 8);
  box(g, COLOUR.mustard, x, z, 0.45, 0.28, 0.45, 3.8);
}
/** A tiny person: legs, a coloured top, a head, and a board when they ride one. */
function figure(g: THREE.Object3D, x: number, z: number, top: number, rotY = 0, board = false): void {
  const h = new THREE.Group();
  h.position.set(x, 0.2, z);
  h.rotation.y = rotY;
  g.add(h);
  if (board) box(h, COLOUR.woodDark, 0, 0, 0.9, 0.08, 0.28, 0.12);
  const y0 = board ? 0.2 : 0;
  box(h, COLOUR.navy, 0, 0, 0.3, 0.5, 0.2, y0);
  box(h, top, 0, 0, 0.36, 0.5, 0.24, y0 + 0.5);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 8, 6), mat(0xf0c8a0));
  head.position.set(0, y0 + 1.18, 0);
  h.add(head);
}
/**
 * The skatepark is a concrete plaza under a road overpass (world.ts: pillars, two quarter pipes, a fun box, a rail, benches and
 * lamps), so the miniature has those: a deck on four pillars with painted panels, two real curved quarter pipes facing each
 * other, a fun box, a rail, steps, a bench, lamps and a few skaters.
 */
function skatepark(g: THREE.Group): void {
  const { x, z } = STOP_AT.skatepark;
  box(g, 0xa6a9b4, x, z, 17, 0.2, 14, 0).castShadow = false; // the plaza
  box(g, 0xc5c7d0, x, z + 7.25, 17.6, 0.24, 0.5, 0).castShadow = false; // a kerb along the front
  for (let i = -3; i <= 3; i++) box(g, 0x9496a2, x + i * 2.4, z, 0.05, 0.22, 14, 0).castShadow = false; // slab joints
  // The overpass above: a deck on four pillars, with a guard wall and the road on top, and bright painted panels on the pillars.
  box(g, COLOUR.slate, x, z - 8, 24, 1.1, 6, 4.1);
  box(g, 0x7f8c98, x, z - 11, 24.2, 0.6, 0.3, 5.2);
  box(g, 0x7f8c98, x, z - 5, 24.2, 0.6, 0.3, 5.2);
  box(g, 0x333b44, x, z - 8, 24, 0.1, 4.4, 5.2);
  for (let i = -5; i <= 5; i++) box(g, 0xf4e6a8, x + i * 2.1, z - 8, 1, 0.05, 0.2, 5.3);
  [[-9, -10.2], [-9, -5.8], [9, -10.2], [9, -5.8]].forEach(([dx, dz], i) => {
    box(g, COLOUR.concrete, x + dx, z + dz, 1.3, 4.1, 1.3);
    box(g, [COLOUR.teal, COLOUR.red, COLOUR.mustard, COLOUR.teal][i], x + dx, z + dz + 0.67, 1.0, 1.6, 0.06, 0.6);
  });
  // The ramps and the rest of the park.
  // Each wall stands at the outer end, so a rider crosses the plaza towards it.
  quarterPipe(g, 0x8d90a0, x - 5.5, z - 3.5, 4.6, 1.7, 5.2, Math.PI);
  quarterPipe(g, 0x8d90a0, x + 5.5, z - 1.5, 4.6, 1.7, 4.4, 0);
  funBox(g, x + 0.5, z + 3.2, 0);
  grindRail(g, x - 3.8, z + 5.2, 0);
  stairs(g, x - 7, z + 4.2);
  box(g, COLOUR.woodDark, x + 6.6, z + 4.6, 2.2, 0.5, 0.7, 0.2, -0.3); // a bench
  box(g, 0x4c5260, x + 6.6, z + 4.9, 2.2, 0.3, 0.1, 0.55, -0.3);
  lampPost(g, x - 7.4, z - 2.4);
  lampPost(g, x + 7.4, z + 0.6);
  cyl(g, COLOUR.teal, x + 7.4, z + 5.8, 0.35, 0.8, 0.2, 0.3, 8); // a bin
  figure(g, x - 1.6, z - 4.4, COLOUR.red, 0.5, true);
  figure(g, x + 3.0, z + 0.6, COLOUR.teal, -1.2, true);
  figure(g, x + 6.2, z + 3.0, COLOUR.mustard, 2.6);
}
/** A boat: a hull with a pointed bow, a cabin, and a mast or a funnel. */
function boat(g: THREE.Object3D, x: number, z: number, rotY: number, hull: number, big: boolean): void {
  const len = big ? 7 : 5.2;
  const beam = big ? 2.8 : 2.1;
  const shape = new THREE.Shape();
  shape.moveTo(-len / 2, -beam / 2);
  shape.lineTo(len / 2 - 1.4, -beam / 2);
  shape.lineTo(len / 2 + 0.6, 0);
  shape.lineTo(len / 2 - 1.4, beam / 2);
  shape.lineTo(-len / 2, beam / 2);
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: 1.0, bevelEnabled: false });
  geometry.rotateX(-Math.PI / 2);
  const h = new THREE.Group();
  h.position.set(x, 0.05, z);
  h.rotation.y = rotY;
  g.add(h);
  const body = new THREE.Mesh(geometry, mat(hull));
  body.castShadow = true;
  h.add(body);
  box(h, COLOUR.white, -len * 0.12, 0, len * 0.38, 0.9, beam * 0.62, 1.0); // the cabin
  box(h, 0x4c6170, -len * 0.12, 0, len * 0.38 + 0.02, 0.35, beam * 0.62 + 0.02, 1.35); // its windows
  if (big) {
    cyl(h, COLOUR.mustard, len * 0.12 - 1.4, 0, 0.28, 0.9, 1.9, 0.28, 8);
  } else {
    cyl(h, COLOUR.concrete, len * 0.18, 0, 0.06, 3.4, 1.0, 0.04, 6); // a mast
    box(h, COLOUR.white, len * 0.18, 0, 0.05, 2.2, 1.5, 1.4); // a sail
  }
}
/**
 * The harbour (world.ts): a stone quay with a warehouse, a striped lighthouse, crates, barrels, bollards and lamps, a wooden
 * pier with posts and a rail running out into the water, and two boats moored beside it.
 */
function harbour(g: THREE.Group): void {
  const { x, z } = STOP_AT.harbour;
  box(g, COLOUR.sand, x, z - 2, 18, 0.2, 7, 0).castShadow = false; // the quay
  box(g, 0xb9ad95, x, z + 1.45, 18, 0.28, 0.4, 0).castShadow = false; // the quay edge
  // The pier, with posts and a rail on each side.
  box(g, COLOUR.wood, x + 1, z + 7, 3.2, 0.4, 14, 0.1);
  for (let i = 0; i < 5; i++) {
    box(g, COLOUR.woodDark, x - 0.8, z + 2 + i * 3, 0.4, 0.9, 0.4, 0.1);
    box(g, COLOUR.woodDark, x + 2.8, z + 2 + i * 3, 0.4, 0.9, 0.4, 0.1);
  }
  for (const dx of [-0.8, 2.8]) box(g, COLOUR.concrete, x + dx, z + 7, 0.08, 0.08, 12.4, 0.95);
  boat(g, x + 6.5, z + 8, 0.1, COLOUR.red, true);
  boat(g, x - 5, z + 10.5, -0.15, COLOUR.teal, false);
  // The lighthouse: red and white bands, a gallery and a lantern room.
  for (let i = 0; i < 4; i++) cyl(g, i % 2 ? COLOUR.red : COLOUR.white, x - 6, z - 3, 1.5 - i * 0.12, 1.7, i * 1.7, 1.5 - (i + 1) * 0.12, 14);
  cyl(g, COLOUR.navy, x - 6, z - 3, 1.35, 0.2, 6.8, 1.35, 14);
  cyl(g, COLOUR.mustard, x - 6, z - 3, 0.7, 1.0, 7.0, 0.7, 10);
  cyl(g, COLOUR.red, x - 6, z - 3, 0.9, 0.5, 8.0, 0.1, 10);
  // The warehouse with a pitched roof and a big sliding door.
  box(g, COLOUR.slate, x + 3.5, z - 3, 6.5, 3.2, 3.8);
  gable(g, COLOUR.roof, x + 3.5, z - 3, 6.5, 3.8, 1.2, 3.2);
  box(g, COLOUR.cream, x + 3.5, z - 1.05, 3, 2.2, 0.2, 0.2);
  box(g, COLOUR.mustard, x + 3.5, z - 0.93, 3, 0.15, 0.08, 2.2);
  // Crates, barrels, bollards and lamps along the quay.
  for (const [dx, dz, r] of [[-2, -0.6, 0.3], [-1.4, -0.4, -0.2], [-1.6, -0.6, 0.1]] as const) box(g, COLOUR.wood, x + dx, z + dz, 0.9, 0.9, 0.9, dx === -1.6 ? 0.9 : 0.2, r);
  for (const [dx, dz] of [[7, -0.8], [7.8, -1.6]] as const) cyl(g, COLOUR.teal, x + dx, z + dz, 0.4, 0.9, 0.2, 0.36, 10);
  for (let i = 0; i < 4; i++) cyl(g, COLOUR.navy, x - 8 + i * 5, z + 1.1, 0.18, 0.5, 0.2, 0.13, 8);
  parkLamp(g, x - 3, z + 0.2);
  parkLamp(g, x + 7.5, z + 0.5);
}

/** The whole model: ground, water, roads, trees and the six stops. */
export function buildCityMap(): THREE.Group {
  const g = new THREE.Group();
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(320, 260), mat(COLOUR.grass));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  g.add(ground);
  // The sea in the bottom left corner, with a sandy shore.
  box(g, COLOUR.sand, -34, 19, 36, 0.06, 10, 0).castShadow = false;
  const sea = box(g, COLOUR.water, -34, 25, 40, 0.1, 18, 0);
  sea.castShadow = false;
  for (const [a, b] of ROADS) road(g, STOP_AT[a], STOP_AT[b]);
  // Trees scattered on the open ground, away from the stops and the roads, from a fixed seed so the picture never changes.
  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  let placed = 0;
  for (let tries = 0; tries < 400 && placed < 46; tries++) {
    const x = (rand() - 0.5) * 78; // kept inside the picture: nothing is cut by the right-hand frame
    const z = (rand() - 0.5) * 54;
    if (z > 15 && x < 0) continue; // the sea
    if (Object.values(STOP_AT).some((p) => Math.hypot(p.x - x, p.z - z) < 15)) continue;
    if (Math.abs(x - STOP_AT.skatepark.x) < 16 && Math.abs(z - STOP_AT.skatepark.z) < 14) continue; // the skatepark's plaza and its overpass are wider than the ring above
    const near = ROADS.some(([a, b]) => {
      const A = STOP_AT[a];
      const B = STOP_AT[b];
      const t = Math.max(0, Math.min(1, ((x - A.x) * (B.x - A.x) + (z - A.z) * (B.z - A.z)) / ((B.x - A.x) ** 2 + (B.z - A.z) ** 2)));
      return Math.hypot(x - (A.x + (B.x - A.x) * t), z - (A.z + (B.z - A.z) * t)) < 4;
    });
    if (near) continue;
    tree(g, x, z, 0.7 + rand() * 0.6, rand() > 0.5 ? COLOUR.leaf : COLOUR.leaf2);
    placed++;
  }
  home(g);
  park(g);
  school(g);
  square(g);
  skatepark(g);
  harbour(g);
  return g;
}

/** The camera for the photo: above and in front, looking down at an angle. */
export function mapCamera(aspect: number): THREE.PerspectiveCamera {
  const camera = new THREE.PerspectiveCamera(32, aspect, 1, 400);
  camera.position.set(0, 98, 66);
  camera.lookAt(0, 0, -1);
  camera.updateMatrixWorld(true);
  return camera;
}

/** Where a stop lands on the picture, as a percentage across and down (for the pins). */
export function spotOnPicture(stop: MapStop, camera: THREE.Camera): MapSpot {
  const p = new THREE.Vector3(STOP_AT[stop].x, 3, STOP_AT[stop].z).project(camera);
  return { x: (p.x * 0.5 + 0.5) * 100, y: (1 - (p.y * 0.5 + 0.5)) * 100 };
}

export type CityMapShot = { url: string; spots: Record<MapStop, MapSpot> };
let cached: CityMapShot | null = null;

/** Take the photo (once). Needs WebGL; returns null where it is missing so the map can fall back to a flat picture. */
export function renderCityMap(width = 1280, height = 800): CityMapShot | null {
  if (cached) return cached;
  let renderer: THREE.WebGLRenderer | null = null;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  } catch {
    return null;
  }
  try {
    renderer.setPixelRatio(1);
    renderer.setSize(width, height, false);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(COLOUR.grass);
    scene.add(buildCityMap());
    scene.add(new THREE.HemisphereLight(0xeaf4ff, 0x8a7a5a, 1.35));
    const sun = new THREE.DirectionalLight(0xfff1d6, 2.1);
    sun.position.set(-40, 90, 30);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    const cam = sun.shadow.camera;
    cam.left = -75;
    cam.right = 75;
    cam.top = 55;
    cam.bottom = -55;
    cam.far = 260;
    sun.shadow.bias = -0.0006;
    scene.add(sun);
    const camera = mapCamera(width / height);
    renderer.render(scene, camera);
    const spots = {} as Record<MapStop, MapSpot>;
    for (const stop of Object.keys(STOP_AT) as MapStop[]) spots[stop] = spotOnPicture(stop, camera);
    cached = { url: renderer.domElement.toDataURL('image/jpeg', 0.9), spots };
    return cached;
  } finally {
    renderer.dispose();
    renderer.forceContextLoss();
  }
}
