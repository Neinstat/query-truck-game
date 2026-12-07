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
  box(g, COLOUR.navy, x + 3.4, z + 6, 4.6, 2.1, 2.2, 0.5);
  box(g, COLOUR.slate, x + 3.6, z + 6, 2.6, 0.9, 2.1, 2.6);
}
function park(g: THREE.Group): void {
  const { x, z } = STOP_AT.park;
  cyl(g, COLOUR.leaf2, x, z, 10, 0.12, 0, 10, 28).castShadow = false;
  const pond = cyl(g, COLOUR.water, x + 3.5, z + 2, 2.8, 0.2, 0, 2.8, 20);
  pond.castShadow = false;
  const path = cyl(g, COLOUR.road, x, z, 3, 0.18, 0, 3, 20);
  path.castShadow = false;
  for (const [dx, dz, s] of [[-6, -4, 1.1], [-7, 3, 1], [5, -6, 1.2], [7, -2, 0.9], [-2, 7, 1], [2, -7.5, 0.9], [8, 5, 1.1]] as const) tree(g, x + dx, z + dz, s, dx % 2 ? COLOUR.leaf : COLOUR.leaf2);
  box(g, COLOUR.woodDark, x - 3.4, z + 0.4, 2.2, 0.7, 0.7, 0.35, 0.3);
  box(g, COLOUR.red, x + 1.5, z - 3, 1.8, 0.5, 1.8, 0.05, 0.4); // a picnic blanket
}
function school(g: THREE.Group): void {
  const { x, z } = STOP_AT.school;
  box(g, COLOUR.concrete, x, z + 1, 17, 0.15, 12, 0).castShadow = false;
  box(g, COLOUR.brick, x, z - 2, 14, 5, 4.4);
  box(g, COLOUR.slate, x, z - 2, 14.6, 0.5, 5, 5);
  box(g, COLOUR.cream, x, z - 4.3, 3.6, 3.6, 0.5, 0);
  roof(g, COLOUR.slate, x, z - 2, 3.4, 4.8, 1.8, 5.5);
  box(g, COLOUR.white, x - 5, z - 4.2, 1.1, 1.3, 0.2, 1.4);
  box(g, COLOUR.white, x + 5, z - 4.2, 1.1, 1.3, 0.2, 1.4);
  cyl(g, COLOUR.concrete, x + 7.5, z + 3, 0.12, 5);
  box(g, COLOUR.red, x + 8.2, z + 3, 1.4, 0.8, 0.1, 4.2);
  box(g, COLOUR.grassDark, x - 4, z + 4, 6, 0.2, 4, 0).castShadow = false; // a small pitch
}
function square(g: THREE.Group): void {
  const { x, z } = STOP_AT.square;
  box(g, COLOUR.sand, x, z, 16, 0.15, 14, 0).castShadow = false;
  cyl(g, COLOUR.concrete, x - 3, z + 2, 2.2, 0.7);
  cyl(g, COLOUR.water, x - 3, z + 2, 1.8, 0.75);
  cyl(g, COLOUR.concrete, x - 3, z + 2, 0.35, 2);
  // A clock tower with a pointed roof, and a row of shophouses behind.
  box(g, COLOUR.brick, x + 4.5, z - 2.5, 2.6, 8, 2.6);
  box(g, COLOUR.white, x + 4.5, z - 0.9, 1.6, 1.6, 0.2, 5.5);
  roof(g, COLOUR.slate, x + 4.5, z - 2.5, 2.8, 2.8, 2.6, 8);
  [COLOUR.teal, COLOUR.mustard, COLOUR.red, COLOUR.cream].forEach((hex, i) => {
    box(g, hex, x - 6.5 + i * 4.3, z - 7.8, 4, 4.5 + (i % 2), 3);
    box(g, COLOUR.roof, x - 6.5 + i * 4.3, z - 7.8, 4.2, 0.4, 3.2, 4.5 + (i % 2));
  });
  box(g, COLOUR.woodDark, x + 1, z + 5.5, 2, 0.6, 0.7, 0.4);
}
function skatepark(g: THREE.Group): void {
  const { x, z } = STOP_AT.skatepark;
  box(g, COLOUR.concrete, x, z, 16, 0.2, 13, 0).castShadow = false;
  // Ramps: sloped boxes.
  for (const [dx, dz, rot] of [[-3.5, -2, 0], [3.5, 2.5, Math.PI]] as const) {
    const ramp = box(g, 0x7d808c, x + dx, z + dz, 5, 0.5, 4.5, 0.6, rot);
    ramp.rotation.z = rot === 0 ? 0.45 : -0.45;
    box(g, COLOUR.concrete, x + dx, z + dz, 5, 1.4, 1, 0.2, rot).castShadow = true;
  }
  box(g, COLOUR.mustard, x + 0.5, z + 4.8, 4.5, 0.3, 0.3, 0.9); // a rail
  box(g, 0x7d808c, x + 0.5, z - 5.5, 6, 1.1, 2.4); // a fun box
  // The overpass above, with two pillars.
  box(g, COLOUR.slate, x, z - 8.5, 22, 1, 3.2, 4.2);
  box(g, COLOUR.concrete, x - 8, z - 8.5, 1.4, 4.2, 1.4);
  box(g, COLOUR.concrete, x + 8, z - 8.5, 1.4, 4.2, 1.4);
}
function harbour(g: THREE.Group): void {
  const { x, z } = STOP_AT.harbour;
  box(g, COLOUR.sand, x, z - 2, 18, 0.2, 7, 0).castShadow = false; // the quay
  // A pier into the water, with posts, and two boats.
  box(g, COLOUR.wood, x + 1, z + 7, 3.2, 0.4, 14, 0.1);
  for (let i = 0; i < 5; i++) box(g, COLOUR.woodDark, x - 0.8, z + 2 + i * 3, 0.4, 0.9, 0.4, 0.1);
  box(g, COLOUR.red, x + 6, z + 8, 3.2, 1.1, 6.5, 0.1, 0.15);
  box(g, COLOUR.white, x + 6, z + 8, 2.2, 1.6, 2.6, 1.1, 0.15);
  box(g, COLOUR.teal, x - 5.5, z + 11, 3, 0.9, 6, 0.1, -0.2);
  // A lighthouse and a warehouse on the quay.
  cyl(g, COLOUR.white, x - 6, z - 3, 1.5, 7, 0, 1.0);
  cyl(g, COLOUR.red, x - 6, z - 3, 1.2, 1.4, 3, 1.1);
  cyl(g, COLOUR.mustard, x - 6, z - 3, 0.8, 1, 7);
  box(g, COLOUR.slate, x + 3.5, z - 3, 6.5, 3.4, 3.8);
  box(g, COLOUR.cream, x + 3.5, z - 1.05, 3, 2.2, 0.2, 0.2);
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
    const x = (rand() - 0.5) * 100;
    const z = (rand() - 0.5) * 62;
    if (z > 15 && x < 0) continue; // the sea
    if (Object.values(STOP_AT).some((p) => Math.hypot(p.x - x, p.z - z) < 13)) continue;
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
