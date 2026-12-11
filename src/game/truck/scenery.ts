/**
 * The places the truck parks (docs/GAME_DESIGN.md §7; which place on which day: sql-core/truck/places.ts).
 * Each place has its own ground, its own things near the truck (world.ts PLACE_PROPS, kept off the
 * customers' path), a far backdrop, and a little life (cars on the overpass, a skater, a bouncing
 * basketball, bobbing boats and gulls, a fountain). Built from boxes, cylinders and spheres in the
 * palette, flat-shaded. ⚠ PLACEHOLDER models (docs/ASSETS.md).
 */
import * as THREE from 'three';
import { RISO, type Ink } from '../art/riso';
import type { PlaceId } from '../../sql-core/truck/places';
import { block, buildCustomer, mat } from './build';
import { inkColour } from './colour';
import { coveredCells, isCovered, tidyTrees } from './tidy';
import { dirtTexture, dirtyBlock, type DirtKind } from './textures';
import type { Sky } from './sky';
import { contactShadows, type Spot } from './contactShadow';
import { BACK_PROPS, CAR_BLOCK, GROUND_Y, TRUCK_BLOCK, PLACE_PROPS, distanceToQueuePath, propRadius, type Prop, type PropKind } from './world';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { buildRivalTrailer } from './exterior';
import { driveAlong } from './traffic';
import { solidsOf } from './solids';
import { PARK_PADS, PARK_PATHS, PARK_PLAZA, PATH_HALF, clearOfPaths, distanceToPaths, groundHeight, parkHeight, pathBlend } from './terrain';

type Animate = (time: number, rain: number) => void;

/** A shape placed at (x, y, z). */
function shape(g: THREE.Object3D, geometry: THREE.BufferGeometry, ink: Ink | THREE.Material, x: number, y: number, z: number): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, typeof ink === 'string' ? mat(ink) : ink);
  mesh.position.set(x, y, z);
  g.add(mesh);
  return mesh;
}

/** A small seeded random generator, so a place looks the same every visit. */
function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ── Lamps (shared, so they all light up together at dusk) ─────────────────────────────

const LAMP_ON = { mustard: inkColour('mustard'), red: inkColour('red') };
const LAMP_OFF = new THREE.Color('#e9e2cf');
const lampMaterials = {
  mustard: new THREE.MeshBasicMaterial({ color: LAMP_OFF.clone() }),
  red: new THREE.MeshBasicMaterial({ color: LAMP_OFF.clone() }),
};

// ── Things near the truck ───────────────────────────────────────────────────────────

// ── Trees ───────────────────────────────────────────────────────────────────────────

const treeMaterials = new Map<number, THREE.MeshLambertMaterial>();
const treeMaterial = (hex: number): THREE.MeshLambertMaterial => {
  let m = treeMaterials.get(hex);
  if (!m) treeMaterials.set(hex, (m = new THREE.MeshLambertMaterial({ color: hex, flatShading: true })));
  return m;
};

/** Leaf colours: dark green to light green, and (for a few maples) orange and yellow. Never red or pink. */
const BROADLEAF = [0x2f6b45, 0x3d7a4a, 0x4f8a49, 0x5f9a46, 0x79b25d, 0x8fb858];
const CONIFER = [0x25604a, 0x2c6a4a, 0x357a58, 0x1f5640];
const AUTUMN = [0xe0892f, 0xe8b43a, 0xd9a02e, 0xcf8a2a];
const BARK = [0x6b4a34, 0x7a5538, 0x5a4030, 0x806046];

/** The kinds of tree (one picked by a seed; a place may weight them differently). */
export type TreeKind = 'oak' | 'spruce' | 'birch' | 'poplar' | 'maple' | 'linden';
export const TREE_KINDS: readonly TreeKind[] = ['oak', 'spruce', 'birch', 'poplar', 'maple', 'linden'];

/**
 * A tree built like a real one (owner, 2 Dec 2026): a tapered trunk with a root flare that **runs up into the crown**, limbs
 * that go from the trunk to the clumps of leaves (so nothing floats), and a crown of many clumps, in one of six kinds: a broad
 * oak, a tiered spruce, a white birch, a tall narrow poplar, a maple in autumn orange and yellow, and a round linden. At size 1
 * a tree is 6–9 m high (a person is 1.7 m, the truck 2.4 m); the pieces are merged into a few meshes per tree.
 * `kind` forces a kind; otherwise the seed picks one. The tree's parts are tested to be joined (scenery.test.ts).
 */
export function tree(g: THREE.Group, size: number, seed = 1, kind?: TreeKind): void {
  const r = seeded(Math.floor(seed * 9301 + size * 49297));
  const parts = new Map<number, THREE.BufferGeometry[]>();
  /** The box of every piece, kept so a test can check the tree is all in one piece. */
  const pieces: THREE.Box3[] = [];
  const add = (hex: number, geometry: THREE.BufferGeometry, x: number, y: number, z: number, scale: [number, number, number] = [1, 1, 1], rot: [number, number, number] = [0, 0, 0]) => {
    const flat = geometry.index ? geometry.toNonIndexed() : geometry;
    flat.deleteAttribute('uv');
    flat.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(...scale)));
    pieces.push(new THREE.Box3().setFromBufferAttribute(flat.attributes.position as THREE.BufferAttribute));
    if (!parts.has(hex)) parts.set(hex, []);
    parts.get(hex)!.push(flat);
  };
  const pick = (list: number[]) => list[Math.floor(r() * list.length)];
  const chosen: TreeKind = kind ?? TREE_KINDS[Math.floor(r() * TREE_KINDS.length)];
  const bark = pick(BARK);
  /** A tapered trunk from the ground up to `top` (in metres at size 1), with a flare at the foot. */
  const trunk = (top: number, base: number, tip: number, hex = bark) => {
    add(hex, new THREE.CylinderGeometry(tip * size, base * size, top * size, 7), 0, (top * size) / 2, 0);
    add(hex, new THREE.CylinderGeometry(base * size, base * 1.7 * size, 0.45 * size, 7), 0, 0.22 * size, 0);
  };
  /** A limb from one point to another (in metres at size 1), thick at the trunk and thin at the tip. */
  const limb = (from: [number, number, number], to: [number, number, number], thick = 0.1, hex = bark) => {
    const a = new THREE.Vector3(...from).multiplyScalar(size);
    const b = new THREE.Vector3(...to).multiplyScalar(size);
    const length = a.distanceTo(b);
    const mid = a.clone().add(b).multiplyScalar(0.5);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
    const e = new THREE.Euler().setFromQuaternion(q);
    add(hex, new THREE.CylinderGeometry(thick * 0.55 * size, thick * size, length, 5), mid.x, mid.y, mid.z, [1, 1, 1], [e.x, e.y, e.z]);
  };
  const clumps: [number, number, number][] = [];
  const clump = (hex: number, radius: number, x: number, y: number, z: number, squash = 0.82) => {
    clumps.push([x, y, z]);
    add(hex, new THREE.IcosahedronGeometry(radius * size, 1), x * size, y * size, z * size, [1, squash, 1], [r() * 6, r() * 6, 0]);
  };
  /** Limbs from the trunk to the outermost clumps, so every crown hangs on the trunk. */
  const holdCrown = (fromY: number, count: number, thick = 0.1) => {
    const outer = [...clumps].sort((u, v) => Math.hypot(v[0], v[2]) - Math.hypot(u[0], u[2])).slice(0, count);
    for (const c of outer) limb([0, fromY, 0], c, thick);
  };

  if (chosen === 'oak') {
    // A broad oak: a thick trunk running into a wide dome of many clumps, held by forked limbs.
    const h = 3 + r() * 1.1;
    const leaf = pick(BROADLEAF);
    const alt = pick(BROADLEAF);
    const n = 8 + Math.floor(r() * 4);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + r() * 0.6;
      const ring = i < 3 ? 0.3 : 1;
      clump(i % 3 === 0 ? alt : leaf, 1.05 + r() * 0.7, Math.cos(a) * 1.7 * ring, h + 0.9 + r() * 1.3 + (i < 3 ? 0.9 : 0), Math.sin(a) * 1.7 * ring);
    }
    trunk(h + 1.7, 0.26, 0.16);
    holdCrown(h * 0.75, 5, 0.12);
  } else if (chosen === 'spruce') {
    // A spruce: tiers of cones, wide at the bottom, and the trunk runs up through them.
    const h = 1.4 + r() * 0.6;
    const leaf = pick(CONIFER);
    const tiers = 6 + Math.floor(r() * 2);
    for (let i = 0; i < tiers; i++) {
      const t = i / tiers;
      add(leaf, new THREE.ConeGeometry((2.1 - t * 1.6) * size, 1.5 * size, 8), 0, (h + i * 0.8 + 0.7) * size, 0, [1, 1, 1], [0, r() * 3, 0]);
    }
    add(leaf, new THREE.ConeGeometry(0.2 * size, 1 * size, 6), 0, (h + tiers * 0.8 + 0.7) * size, 0);
    trunk(h + tiers * 0.8 + 0.4, 0.2, 0.06);
  } else if (chosen === 'birch') {
    // A birch: a slim white trunk with dark marks, a loose light crown of oval clumps hung on thin limbs.
    const h = 3.6 + r() * 1.1;
    const leaf = pick([0x79b25d, 0x8fb858, 0x6aa04a]);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + r();
      clump(leaf, 0.75 + r() * 0.4, Math.cos(a) * 0.9, h + 0.5 + r() * 1.7, Math.sin(a) * 0.9, 1.35);
    }
    trunk(h + 1.5, 0.16, 0.07, 0xe9e4d6);
    for (let i = 0; i < 6; i++) add(0x3a3a3a, new THREE.BoxGeometry(0.18 * size, 0.05 * size, 0.18 * size), 0, (0.8 + i * 0.5 + r() * 0.2) * size, 0, [1, 1, 1], [0, r() * 3, 0]);
    holdCrown(h * 0.7, 4, 0.07);
  } else if (chosen === 'poplar') {
    // A poplar: tall and narrow, a column of clumps around a trunk that climbs through all of them.
    const h = 1.6;
    const leaf = pick(BROADLEAF);
    for (let i = 0; i < 6; i++) clump(leaf, 1.05 - i * 0.07, (r() - 0.5) * 0.4, h + 0.8 + i * 1.05, (r() - 0.5) * 0.4, 1.3);
    trunk(h + 5.6, 0.2, 0.07);
  } else if (chosen === 'maple') {
    // A maple in autumn: orange and yellow clumps among some green, never red.
    const h = 2.6 + r() * 0.8;
    const leaves = [pick(AUTUMN), pick(AUTUMN), pick(BROADLEAF)];
    const n = 7;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + r() * 0.5;
      clump(leaves[i % 3], 0.95 + r() * 0.5, Math.cos(a) * 1.3, h + 0.9 + r() * 1.2, Math.sin(a) * 1.3);
    }
    clump(leaves[0], 1.1, 0, h + 2.1, 0);
    trunk(h + 1.7, 0.22, 0.12);
    holdCrown(h * 0.75, 4, 0.1);
  } else {
    // A linden: a dense, rounded dark-green ball of a crown on a straight trunk.
    const h = 2.4 + r() * 0.6;
    const leaf = pick(BROADLEAF.slice(0, 4));
    const alt = pick(BROADLEAF.slice(0, 4));
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + r() * 0.5;
      clump(i % 2 ? alt : leaf, 1.0 + r() * 0.35, Math.cos(a) * 1.0, h + 1.2 + (i % 3) * 0.7, Math.sin(a) * 1.0, 0.95);
    }
    clump(leaf, 1.3, 0, h + 2.4, 0, 0.95);
    trunk(h + 2.4, 0.2, 0.1);
    holdCrown(h * 0.8, 3, 0.08);
  }
  for (const [hex, geoms] of parts) {
    const merged = mergeGeometries(geoms);
    if (merged) g.add(new THREE.Mesh(merged, treeMaterial(hex)));
  }
  g.userData.kind = chosen;
  g.userData.pieces = pieces;
  g.rotation.z = (r() - 0.5) * 0.05;
}

// ── Birds and butterflies (owner, 9 Dec 2026: they were flat slabs): small models with real shapes ──

/** A flattened, pointed ellipsoid: a feather-like wing piece, a body or a tail. */
function blob(g: THREE.Object3D, ink: Ink, sx: number, sy: number, sz: number, x: number, y: number, z: number, detail = 1): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.IcosahedronGeometry(1, detail), mat(ink));
  m.scale.set(sx, sy, sz);
  m.position.set(x, y, z);
  g.add(m);
  return m;
}

/**
 * A gull in flight, about 1.2 m across: a plump white body, head and orange beak, a fanned tail with a dark band, and two wings of
 * two parts each (an arm and a grey-tipped hand) that bend at the elbow as they beat. It looks along +x; `flap(t)` beats the wings.
 */
function gullModel(): { root: THREE.Group; flap: (phase: number) => void } {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  blob(body, 'white', 0.3, 0.12, 0.1, 0, 0, 0); // the body
  blob(body, 'white', 0.1, 0.085, 0.085, 0.3, 0.035, 0); // the head
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.14, 5), mat('mustard'));
  beak.rotation.z = -Math.PI / 2;
  beak.position.set(0.44, 0.02, 0);
  body.add(beak);
  blob(body, 'ink', 0.012, 0.012, 0.012, 0.36, 0.06, 0.04, 0); // the eyes
  blob(body, 'ink', 0.012, 0.012, 0.012, 0.36, 0.06, -0.04, 0);
  blob(body, 'white', 0.17, 0.018, 0.08, -0.4, 0, 0, 0); // the tail
  blob(body, 'inkSoft', 0.05, 0.02, 0.08, -0.54, 0, 0, 0); // its dark tip
  const wings: { arm: THREE.Group; hand: THREE.Group; side: number }[] = [];
  for (const side of [-1, 1]) {
    const arm = new THREE.Group();
    arm.position.set(0.06, 0.04, side * 0.06);
    body.add(arm);
    blob(arm, 'white', 0.15, 0.015, 0.2, -0.02, 0, side * 0.2, 1); // the arm: broad and rounded
    const hand = new THREE.Group();
    hand.position.set(0, 0, side * 0.4);
    arm.add(hand);
    blob(hand, 'white', 0.11, 0.012, 0.2, -0.08, 0, side * 0.18, 1); // the hand: long and narrow, swept back
    blob(hand, 'inkSoft', 0.07, 0.013, 0.1, -0.14, 0, side * 0.34, 0); // its dark tip
    wings.push({ arm, hand, side });
  }
  return {
    root,
    flap: (phase) => {
      const beat = Math.sin(phase);
      for (const { arm, hand, side } of wings) {
        arm.rotation.x = side * (0.25 + beat * 0.5); // up and down about the shoulder
        hand.rotation.x = side * (0.1 + beat * 0.35); // the hand follows a little further
        hand.rotation.y = -side * 0.12;
      }
      body.position.y = Math.sin(phase + 1.2) * 0.02; // the body rides the beat
    },
  };
}

/** A butterfly, about 18 cm across: veined wings of two lobes (a larger upper and a smaller lower), a dark rim, a bright patch, and a body with feelers. */
function butterflyModel(ink: Ink, patch: Ink): { root: THREE.Group; left: THREE.Group; right: THREE.Group } {
  const root = new THREE.Group();
  const wing = new THREE.Shape();
  wing.moveTo(0, 0.005);
  wing.bezierCurveTo(0.02, 0.09, 0.13, 0.14, 0.17, 0.08); // the upper lobe's rounded front
  wing.bezierCurveTo(0.19, 0.04, 0.13, 0.015, 0.09, 0.0); // back along its trailing edge
  wing.bezierCurveTo(0.14, -0.02, 0.15, -0.1, 0.09, -0.115); // the lower lobe
  wing.bezierCurveTo(0.04, -0.12, 0.01, -0.05, 0, -0.005);
  const patchShape = new THREE.Shape();
  patchShape.moveTo(0.03, 0.02);
  patchShape.bezierCurveTo(0.05, 0.08, 0.11, 0.1, 0.13, 0.07);
  patchShape.bezierCurveTo(0.12, 0.04, 0.08, 0.025, 0.05, 0.015);
  const make = (flip: number): THREE.Group => {
    const half = new THREE.Group();
    const rim = new THREE.Mesh(new THREE.ShapeGeometry(wing), mat('ink'));
    rim.scale.setScalar(1.08);
    rim.position.set(-0.004, 0, -0.001);
    const base = new THREE.Mesh(new THREE.ShapeGeometry(wing), mat(ink));
    const spot = new THREE.Mesh(new THREE.ShapeGeometry(patchShape), mat(patch));
    spot.position.z = 0.001;
    for (const m of [rim, base, spot]) {
      (m.material as THREE.Material).side = THREE.DoubleSide;
      half.add(m);
    }
    half.scale.x = flip;
    // The wing lies flat (the shape is in x/y): turn it so it spreads sideways from the body, hinged along the body's line.
    half.rotation.x = -Math.PI / 2;
    const hinge = new THREE.Group();
    hinge.add(half);
    return hinge;
  };
  const left = make(1);
  const right = make(-1);
  root.add(left, right);
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.007, 0.13, 5), mat('ink'));
  body.rotation.z = Math.PI / 2;
  root.add(body);
  blob(root, 'ink', 0.016, 0.016, 0.016, 0.07, 0, 0, 0); // the head
  for (const side of [-1, 1]) {
    const feeler = new THREE.Mesh(new THREE.CylinderGeometry(0.002, 0.002, 0.07, 3), mat('ink'));
    feeler.position.set(0.1, 0.02, side * 0.02);
    feeler.rotation.set(side * 0.4, 0, -0.9);
    root.add(feeler);
  }
  return { root, left, right };
}

/** A pigeon standing on the ground, about 30 cm long: a round grey body, a glossy teal-green neck, head and beak, folded wings, a fanned tail and pink feet. It looks along +z. */
function pigeonModel(light: boolean): THREE.Group {
  const bird = new THREE.Group();
  const grey: Ink = light ? 'white' : 'inkSoft';
  blob(bird, grey, 0.085, 0.085, 0.14, 0, 0.14, 0, 1); // the body
  blob(bird, 'tealDark', 0.07, 0.065, 0.07, 0, 0.19, 0.1, 1); // the neck and breast, glossy
  blob(bird, grey, 0.048, 0.048, 0.05, 0, 0.255, 0.15, 1); // the head
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.05, 4), mat('mustard'));
  beak.rotation.x = Math.PI / 2;
  beak.position.set(0, 0.25, 0.21);
  bird.add(beak);
  for (const side of [-1, 1]) {
    blob(bird, 'ink', 0.008, 0.008, 0.008, side * 0.03, 0.27, 0.18, 0); // an eye
    blob(bird, light ? 'paperShade' : 'ink', 0.025, 0.06, 0.12, side * 0.075, 0.16, -0.01, 1); // a folded wing
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.07, 4), mat('pink'));
    foot.position.set(side * 0.035, 0.035, 0.01);
    bird.add(foot);
  }
  blob(bird, 'ink', 0.07, 0.015, 0.1, 0, 0.12, -0.2, 1); // the tail
  return bird;
}

/** A thin rope or wire through points (for string lights and bunting). */
function rope(g: THREE.Group, points: THREE.Vector3[], ink: Ink = 'ink'): void {
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    const length = a.distanceTo(b);
    const piece = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, length, 4), mat(ink));
    piece.position.copy(a).add(b).multiplyScalar(0.5);
    piece.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
    g.add(piece);
  }
}

/** Points along a sagging line from a to b. */
function sag(a: THREE.Vector3, b: THREE.Vector3, depth: number, steps = 14): THREE.Vector3[] {
  return Array.from({ length: steps + 1 }, (_, k) => {
    const t = k / steps;
    const p = new THREE.Vector3().lerpVectors(a, b, t);
    p.y -= Math.sin(t * Math.PI) * depth;
    return p;
  });
}

/** A bush: three or four overlapping clumps of leaves, low and wide, in a mix of greens. */
function bush(g: THREE.Group, size: number): void {
  g.userData.decor = 'bush';
  const colours = [0x4f8a49, 0x5f9a46, 0x3d7a4a];
  const byColour = new Map<number, THREE.BufferGeometry[]>();
  const n = 3 + (Math.floor(size * 7) % 2);
  for (let i = 0; i < n; i++) {
    const a = i * 2.1 + size * 3;
    const geometry = new THREE.IcosahedronGeometry((0.42 + (i % 2) * 0.1) * size, 1).toNonIndexed();
    geometry.deleteAttribute('uv');
    geometry.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(Math.cos(a) * 0.38 * size, (0.3 + 0.1 * (i % 2)) * size, Math.sin(a) * 0.38 * size), new THREE.Quaternion().setFromEuler(new THREE.Euler(i, i * 2, 0)), new THREE.Vector3(1, 0.8, 1)));
    const hex = colours[i % colours.length];
    byColour.set(hex, [...(byColour.get(hex) ?? []), geometry]);
  }
  for (const [hex, geoms] of byColour) {
    const merged = mergeGeometries(geoms);
    if (merged) g.add(new THREE.Mesh(merged, treeMaterial(hex)));
  }
}

function bench(g: THREE.Group): void {
  block(g, 'wood', [-0.8, 0.42, -0.22, 0.8, 0.48, 0.22]);
  block(g, 'wood', [-0.8, 0.55, 0.18, 0.8, 0.85, 0.24]);
  block(g, 'ink', [-0.7, 0, -0.2, -0.64, 0.42, 0.2]);
  block(g, 'ink', [0.64, 0, -0.2, 0.7, 0.42, 0.2]);
}

function picnicTable(g: THREE.Group): void {
  block(g, 'wood', [-0.9, 0.72, -0.4, 0.9, 0.78, 0.4]);
  block(g, 'woodDark', [-0.9, 0.42, -0.85, 0.9, 0.46, -0.6]);
  block(g, 'woodDark', [-0.9, 0.42, 0.6, 0.9, 0.46, 0.85]);
  // Legs under the table and both seats, tied together low down (the seats never float).
  block(g, 'ink', [-0.7, 0, -0.06, -0.62, 0.72, 0.06]);
  block(g, 'ink', [0.62, 0, -0.06, 0.7, 0.72, 0.06]);
  for (const x of [-0.7, 0.62]) {
    for (const z of [-0.77, 0.69]) block(g, 'ink', [x, 0, z, x + 0.08, 0.42, z + 0.08]);
    // The crossbar sits just inside the legs, so their faces never share a plane.
    block(g, 'inkSoft', [x + 0.01, 0.16, -0.76, x + 0.07, 0.22, 0.76]);
  }
  block(g, 'ink', [-0.02, 0.78, -0.02, 0.02, 2.1, 0.02]);
  shape(g, new THREE.ConeGeometry(1.2, 0.5, 8), 'red', 0, 2.1, 0);
  shape(g, new THREE.ConeGeometry(0.5, 0.22, 8), 'white', 0, 2.28, 0);
}

function lamp(g: THREE.Group): void {
  g.userData.decor = 'lamp';
  block(g, 'ink', [-0.05, 0, -0.05, 0.05, 3.2, 0.05]);
  shape(g, new THREE.SphereGeometry(0.2, 8, 6), lampMaterials.mustard, 0, 3.3, 0);
}

function bin(g: THREE.Group): void {
  shape(g, new THREE.CylinderGeometry(0.25, 0.22, 0.8, 8), 'teal', 0, 0.4, 0);
  shape(g, new THREE.CylinderGeometry(0.27, 0.27, 0.06, 8), 'tealDark', 0, 0.82, 0);
}

/** A skate ramp: a curved face rising away from the truck (−z) to a deck with a metal coping. */
function quarterPipe(g: THREE.Group): void {
  const width = 3.2;
  const steps = 7;
  const R = 1.4;
  for (let i = 0; i < steps; i++) {
    const a0 = (i / steps) * (Math.PI / 2);
    const a1 = ((i + 1) / steps) * (Math.PI / 2);
    // A point on the curve: flat at the front (z = 0), vertical at the back (z = −R).
    const z0 = -Math.sin(a0) * R;
    const y0 = R - Math.cos(a0) * R;
    const z1 = -Math.sin(a1) * R;
    const y1 = R - Math.cos(a1) * R;
    const len = Math.hypot(z1 - z0, y1 - y0) + 0.02;
    const slab = new THREE.Mesh(new THREE.BoxGeometry(width, 0.08, len), mat(i % 2 ? 'concrete' : 'tealLight'));
    slab.position.set(0, (y0 + y1) / 2, (z0 + z1) / 2);
    slab.rotation.x = -Math.atan2(y1 - y0, z0 - z1);
    g.add(slab);
  }
  // Side walls under the curve, the deck on top, and its coping.
  for (const x of [-width / 2, width / 2 - 0.08]) {
    for (let i = 0; i < 4; i++) block(g, 'concrete', [x, 0, -R + i * 0.25, x + 0.08, R - i * 0.38, -R + (i + 1) * 0.25]);
  }
  block(g, 'concrete', [-width / 2, 0, -R - 1.4, width / 2, R, -R]);
  block(g, 'red', [-width / 2 - 0.01, 0.3, -R - 1.2, -width / 2, 1.0, -R - 0.3]);
  shape(g, new THREE.CylinderGeometry(0.045, 0.045, width, 6), 'inkSoft', 0, R + 0.03, -R).rotation.z = Math.PI / 2;
  // A railing along the back of the deck.
  for (const x of [-width / 2 + 0.05, width / 2 - 0.05]) block(g, 'ink', [x - 0.03, R, -R - 1.4, x + 0.03, R + 1, -R - 1.34]);
  block(g, 'ink', [-width / 2, R + 0.95, -R - 1.4, width / 2, R + 1, -R - 1.34]);
}

function funBox(g: THREE.Group): void {
  block(g, 'pink', [-1.0, 0, -0.6, 1.0, 0.5, 0.6]);
  for (const side of [-1, 1]) {
    const ramp = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.06, 1.2), mat('lilac'));
    ramp.position.set(side * 1.45, 0.25, 0);
    ramp.rotation.z = side * -0.47;
    g.add(ramp);
  }
  block(g, 'mustard', [-1.0, 0.5, -0.62, 1.0, 0.52, -0.58]);
  shape(g, new THREE.CylinderGeometry(0.03, 0.03, 2, 6), 'inkSoft', 0, 0.54, 0).rotation.z = Math.PI / 2;
}

function rail(g: THREE.Group): void {
  for (const x of [-1.1, 1.1]) block(g, 'ink', [x - 0.04, 0, -0.04, x + 0.04, 0.45, 0.04]);
  shape(g, new THREE.CylinderGeometry(0.035, 0.035, 2.6, 8), 'mustard', 0, 0.47, 0).rotation.z = Math.PI / 2;
}

/** An overpass pillar, painted with graffiti stripes. */
function pillar(g: THREE.Group, rand: () => number): void {
  shape(g, new THREE.CylinderGeometry(0.55, 0.6, 7, 10), 'concrete', 0, 3.5, 0);
  const inks: Ink[] = ['red', 'mustard', 'teal', 'pink', 'lilac'];
  for (let i = 0; i < 3; i++) {
    const band = shape(g, new THREE.CylinderGeometry(0.62, 0.62, 0.25 + rand() * 0.4, 10, 1, true, rand() * 6, 1.5 + rand() * 2), inks[Math.floor(rand() * inks.length)], 0, 0.6 + i * 0.7 + rand() * 0.3, 0);
    (band.material as THREE.Material).side = THREE.DoubleSide;
  }
}

function hoop(g: THREE.Group): void {
  block(g, 'inkSoft', [-0.07, 0, 0.55, 0.07, 3.0, 0.69]);
  block(g, 'inkSoft', [-0.05, 2.9, 0.1, 0.05, 3.0, 0.6]);
  block(g, 'white', [-0.9, 2.6, 0.06, 0.9, 3.6, 0.12]);
  block(g, 'red', [-0.3, 2.75, 0.05, 0.3, 3.15, 0.06]);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.025, 4, 12), mat('red'));
  ring.rotation.x = Math.PI / 2;
  ring.position.set(0, 3.05, -0.25);
  g.add(ring);
  block(g, 'red', [-0.03, 3.03, -0.06, 0.03, 3.07, 0.06]);
  // The net hanging from the rim.
  const net = new THREE.Mesh(
    new THREE.CylinderGeometry(0.23, 0.15, 0.4, 10, 2, true),
    // Lit like everything else (a basic material was pure white and ignored light and shadow): a worn, creamy cord.
    new THREE.MeshLambertMaterial({ color: 0xcbc3ae, wireframe: true }),
  );
  net.position.set(0, 2.85, -0.25);
  g.add(net);
}

function bike(g: THREE.Group, x: number, ink: Ink): void {
  for (const z of [-0.5, 0.5]) {
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.035, 4, 12), mat('ink'));
    wheel.rotation.y = Math.PI / 2;
    wheel.position.set(x, 0.34, z);
    g.add(wheel);
  }
  const frame = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 1.0), mat(ink));
  frame.position.set(x, 0.62, 0);
  g.add(frame);
  block(g, ink, [x - 0.025, 0.34, 0.1, x + 0.025, 0.65, 0.15]);
  block(g, 'ink', [x - 0.06, 0.66, 0.08, x + 0.06, 0.7, 0.28]);
  block(g, 'inkSoft', [x - 0.25, 0.82, -0.45, x + 0.25, 0.85, -0.42]);
  block(g, ink, [x - 0.02, 0.6, -0.445, x + 0.02, 0.84, -0.425]);
}

function bikeRack(g: THREE.Group): void {
  for (const x of [-0.6, 0, 0.6]) {
    const loop = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.03, 4, 10, Math.PI), mat('inkSoft'));
    loop.rotation.y = Math.PI / 2;
    loop.position.set(x, 0, 0);
    g.add(loop);
  }
  bike(g, -0.3, 'red');
  bike(g, 0.3, 'teal');
}

function flagPole(g: THREE.Group): void {
  shape(g, new THREE.CylinderGeometry(0.05, 0.06, 7, 6), 'white', 0, 3.5, 0);
  block(g, 'red', [0.05, 6.1, -0.01, 1.35, 6.5, 0.01]);
  block(g, 'white', [0.05, 5.7, -0.01, 1.35, 6.1, 0.01]);
}

function bollard(g: THREE.Group): void {
  shape(g, new THREE.CylinderGeometry(0.18, 0.22, 0.55, 8), 'ink', 0, 0.28, 0);
  shape(g, new THREE.CylinderGeometry(0.26, 0.26, 0.08, 8), 'ink', 0, 0.58, 0);
}

function crates(g: THREE.Group): void {
  block(g, 'wood', [-0.75, 0, -0.4, 0.05, 0.8, 0.4]);
  block(g, 'woodDark', [0.1, 0, -0.35, 0.8, 0.7, 0.35]);
  block(g, 'wood', [-0.5, 0.8, -0.3, 0.2, 1.4, 0.3]);
  for (const y of [0.25, 0.55]) block(g, 'woodDark', [-0.76, y, -0.41, 0.06, y + 0.05, 0.41]);
}

function barrel(g: THREE.Group, ink: Ink): void {
  shape(g, new THREE.CylinderGeometry(0.32, 0.32, 0.9, 10), ink, 0, 0.45, 0);
  for (const y of [0.15, 0.75]) shape(g, new THREE.CylinderGeometry(0.335, 0.335, 0.06, 10), 'ink', 0, y, 0);
}

/** A market stall: a counter with goods, four posts and a striped awning. */
function stall(g: THREE.Group, stripe: Ink, rand: () => number): void {
  block(g, 'wood', [-1.2, 0, -0.5, 1.2, 0.9, 0.5]);
  const goods: Ink[] = ['red', 'mustard', 'grass', 'pink', 'peach'];
  for (let i = 0; i < 8; i++) {
    shape(g, new THREE.IcosahedronGeometry(0.12, 0), goods[Math.floor(rand() * goods.length)], -1.0 + (i % 4) * 0.6 + rand() * 0.1, 1.0, -0.25 + Math.floor(i / 4) * 0.45);
  }
  for (const x of [-1.2, 1.15]) for (const z of [-0.55, 0.5]) block(g, 'ink', [x, 0, z, x + 0.05, 2.1, z + 0.05]);
  for (let i = 0; i < 6; i++) {
    const s = block(g, i % 2 ? 'white' : stripe, [-1.35 + i * 0.45, 0, -0.75, -0.9 + i * 0.45, 0.04, 0.75]);
    s.position.y = 2.15;
    s.rotation.x = -0.15;
  }
}

function fountain(g: THREE.Group): Animate {
  shape(g, new THREE.CylinderGeometry(2.1, 2.2, 0.5, 16), 'concrete', 0, 0.25, 0);
  shape(g, new THREE.CylinderGeometry(1.9, 1.9, 0.05, 16), 'tealLight', 0, 0.46, 0);
  shape(g, new THREE.CylinderGeometry(0.3, 0.4, 1.4, 8), 'concrete', 0, 0.9, 0);
  shape(g, new THREE.CylinderGeometry(0.9, 0.6, 0.25, 12), 'concrete', 0, 1.6, 0);
  shape(g, new THREE.CylinderGeometry(0.75, 0.75, 0.04, 12), 'tealLight', 0, 1.72, 0);
  const jet = shape(g, new THREE.ConeGeometry(0.22, 1, 6), 'white', 0, 2.2, 0);
  return (time) => {
    jet.scale.y = 0.85 + Math.sin(time * 3) * 0.15;
  };
}

function planter(g: THREE.Group): void {
  block(g, 'woodDark', [-0.5, 0, -0.5, 0.5, 0.5, 0.5]);
  shape(g, new THREE.IcosahedronGeometry(0.5, 0), 'grass', 0, 0.75, 0).scale.set(1, 0.8, 1);
  for (const [x, z, ink] of [
    [-0.2, -0.3, 'red'],
    [0.25, -0.25, 'mustard'],
    [0, -0.4, 'pink'],
  ] as const) {
    shape(g, new THREE.IcosahedronGeometry(0.09, 0), ink, x, 0.98, z);
  }
}

/** A chalkboard face for the A-frame sign: OPEN at the top, then a few things from the menu. */
function chalkboard(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 384;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#25304f';
  ctx.fillRect(0, 0, 256, 384);
  ctx.fillStyle = '#e4573d';
  ctx.fillRect(20, 20, 216, 70);
  ctx.fillStyle = '#fffaf0';
  ctx.font = 'bold 54px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('OPEN', 128, 57);
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillStyle = '#f2b234';
  ctx.fillText(',  MENU , ', 128, 122);
  ctx.font = '24px system-ui, sans-serif';
  ctx.fillStyle = '#fffaf0';
  ctx.textAlign = 'left';
  // Prices from the menu_items table, so the sign agrees with the data.
  ([['Espresso', '2.50'], ['Latte', '4.00'], ['Green Tea', '2.75'], ['Croissant', '3.25'], ['Apple Pie', '4.75']] as const).forEach(([item, price], i) => {
    ctx.textAlign = 'left';
    ctx.fillText(item, 24, 168 + i * 38);
    ctx.textAlign = 'right';
    ctx.fillText('$' + price, 234, 168 + i * 38);
  });
  ctx.font = 'italic 20px system-ui, sans-serif';
  ctx.fillStyle = '#9ad6c8';
  ctx.textAlign = 'center';
  ctx.fillText('ask at the window →', 128, 360);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

let chalk: THREE.MeshLambertMaterial | null = null;

/** A folding A-frame sign: two wooden-framed chalkboards leaning together. */
function aFrame(g: THREE.Group): void {
  // Lit like everything else (owner, 8 Dec 2026: the menu board shone by itself, with no shading).
  chalk ??= new THREE.MeshLambertMaterial({ map: chalkboard() });
  const lean = 0.22;
  for (const side of [-1, 1]) {
    const leaf = new THREE.Group();
    // Feet far enough apart that the leaves only meet at the hinge, not cross each other.
    leaf.position.set(0, 0, side * (Math.sin(lean) * 1.05 + 0.03));
    leaf.rotation.x = side * -lean;
    block(leaf, 'wood', [-0.32, 0, -0.025, 0.32, 1.05, 0.025]);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(0.54, 0.86), chalk);
    face.position.set(0, 0.54, side * 0.03);
    face.rotation.y = side > 0 ? 0 : Math.PI;
    leaf.add(face);
    g.add(leaf);
  }
  // The hinge on top, where the two leaves meet.
  block(g, 'woodDark', [-0.33, 1.0, -0.07, 0.33, 1.06, 0.07]);
}

/**
 * The truck's folding bistro set (for customers who eat in, dineIn.ts): a small round table on
 * one post and two round stools, in the truck's colours. Seats are 0.48 m high, the table 0.72 m.
 */
function bistroSet(g: THREE.Group): void {
  const round = (r: number, h: number, ink: Ink, x: number, y: number) =>
    shape(g, new THREE.CylinderGeometry(r, r, h, 10), ink, x, y, 0);
  round(0.36, 0.04, 'white', 0, 0.7);
  round(0.37, 0.012, 'red', 0, 0.676);
  round(0.03, 0.66, 'ink', 0, 0.34);
  round(0.22, 0.02, 'ink', 0, 0.01);
  for (const x of [-0.62, 0.62]) {
    round(0.17, 0.05, 'mustard', x, 0.455);
    round(0.025, 0.43, 'ink', x, 0.215);
    round(0.13, 0.015, 'ink', x, 0.008);
  }
}

/** The place being built: the ground's height under a thing is looked up with it (terrain.ts). */
let building: PlaceId = 'park';
/** Where things stand on the ground, for their soft contact shadows (contactShadow.ts); filled while a place is built. */
let spots: Spot[] = [];
/** The size of the dark patch under each kind of prop: half-width and half-depth at size 1 (m). */
const FOOTPRINT: Partial<Record<PropKind, [number, number]>> = {
  bench: [1.0, 0.45], picnicTable: [1.35, 1.05], bin: [0.4, 0.4], quarterPipe: [1.9, 1.2], funBox: [1.6, 1.0], rail: [1.4, 0.4],
  pillar: [0.8, 0.8], hoop: [0.5, 0.5], bikeRack: [1.0, 0.45], bollard: [0.3, 0.3], crates: [0.9, 0.7], barrel: [0.5, 0.5],
  stall: [1.6, 1.05], fountain: [2.7, 2.7], planter: [0.85, 0.85], aFrame: [0.45, 0.4], bistroSet: [0.85, 0.85], lamp: [0.3, 0.3],
  tree: [0.9, 0.9], bush: [0.8, 0.8],
};
/** A contact shadow under something at (x, z). */
const stand = (x: number, z: number, rx: number, rz: number, yaw = 0): void => {
  spots.push({ x, y: groundAt(x, z) + 0.035, z, rx, rz, yaw });
};
/** Where a thing stands: on the ground at (x, z), which is not flat in the park. */
const groundAt = (x: number, z: number): number => GROUND_Y + groundHeight(building, x, z);

/** Builds one prop at its place; some props come back with an animation. */
function buildProp(parent: THREE.Group, p: Prop, rand: () => number): Animate | null {
  const g = new THREE.Group();
  g.userData.decor = p.kind;
  g.position.set(p.x, groundAt(p.x, p.z), p.z);
  g.rotation.y = p.yaw ?? 0;
  parent.add(g);
  const size = p.size ?? 1;
  switch (p.kind) {
    case 'tree':
      tree(g, size, p.x * 13 + p.z * 7);
      break;
    case 'bush':
      bush(g, size);
      break;
    case 'bench':
      bench(g);
      break;
    case 'picnicTable':
      picnicTable(g);
      break;
    case 'lamp':
      lamp(g);
      break;
    case 'bin':
      bin(g);
      break;
    case 'quarterPipe':
      quarterPipe(g);
      break;
    case 'funBox':
      funBox(g);
      break;
    case 'rail':
      rail(g);
      break;
    case 'pillar':
      pillar(g, rand);
      break;
    case 'hoop':
      hoop(g);
      break;
    case 'bikeRack':
      bikeRack(g);
      break;
    case 'flagPole':
      flagPole(g);
      break;
    case 'bollard':
      bollard(g);
      break;
    case 'crates':
      crates(g);
      break;
    case 'barrel':
      barrel(g, rand() < 0.5 ? 'red' : 'teal');
      break;
    case 'stall':
      stall(g, (['red', 'teal', 'mustard'] as const)[Math.floor(rand() * 3)], rand);
      break;
    case 'fountain':
      return fountain(g);
    case 'planter':
      planter(g);
      break;
    case 'aFrame':
      aFrame(g);
      break;
    case 'bistroSet':
      bistroSet(g);
      break;
  }
  return null;
}

// ── Ground and backdrops ──────────────────────────────────────────────────────────────

function ground(g: THREE.Group, ink: Ink, z = -40, size = 160, kind?: DirtKind): THREE.Mesh {
  let material: THREE.Material = mat(ink);
  const map = kind ? dirtTexture(kind) : null;
  if (map) {
    const m = map.clone();
    m.needsUpdate = true;
    m.repeat.set(size / 8, size / 8);
    material = new THREE.MeshLambertMaterial({ map: m });
  }
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(size, size), material);
  plane.rotation.x = -Math.PI / 2;
  plane.position.set(0, GROUND_Y, z);
  g.add(plane);
  return plane;
}

/** A flat patch on the ground (painted lines, a court, a shadow). */
function patch(g: THREE.Group, ink: Ink, x1: number, z1: number, x2: number, z2: number, lift = 0.006): void {
  block(g, ink, [x1, GROUND_Y + lift - 0.003, z1, x2, GROUND_Y + lift, z2]);
}

/** A thin slab of a real surface (asphalt, concrete slabs, setts, paint) on the ground, textured in metres (O8: no blank plates). */
function slab(g: THREE.Group, kind: DirtKind, x1: number, z1: number, x2: number, z2: number, lift: number, tile: number, fallback: number): THREE.Mesh {
  return dirtyBlock(g, kind, [x1, GROUND_Y + lift - 0.012, z1, x2, GROUND_Y + lift, z2], tile, fallback);
}

/** A far-away city skyline: office and flat blocks with glazed facades, varied heights, flat roofs with plant rooms and masts. */
function skyline(g: THREE.Group, z = -58, inks: [Ink, Ink] = ['lilac', 'inkSoft']): void {
  const tint = [0xffffff, 0xe6ecf4, 0xf4e8e0, 0xd8e0ea];
  for (let i = 0, x = -70; x < 70; i++) {
    const w = 5 + ((i * 7) % 6);
    const h = 8 + ((i * 11) % 18);
    const zz = z - (i % 3) * 4;
    const m = dirtyBlock(g, 'facade', [x, GROUND_Y, zz, x + w, GROUND_Y + h, zz + 6], 12, 0x8a96a8);
    (m.material as THREE.MeshLambertMaterial).color.setHex(tint[i % tint.length]);
    block(g, i % 2 ? inks[0] : inks[1], [x - 0.15, GROUND_Y + h, zz - 0.15, x + w + 0.15, GROUND_Y + h + 0.4, zz + 6.15]);
    if (i % 3 === 0) block(g, 'inkSoft', [x + w * 0.3, GROUND_Y + h + 0.4, zz + 1.5, x + w * 0.7, GROUND_Y + h + 1.8, zz + 4]);
    if (i % 4 === 1) block(g, 'ink', [x + w / 2 - 0.08, GROUND_Y + h + 0.4, zz + 3, x + w / 2 + 0.08, GROUND_Y + h + 4, zz + 3.16]);
    x += w + 0.8;
  }
}

// ── Behind the truck ────────────────────────────────────────────────────────────────

/**
 * What stands behind the truck (+z), so the view past it is never empty (owner's feedback,
 * 23 Nov 2026: the title film looked across bare grass). Each place gets its own: trees and a
 * path in the park, a graffiti wall and the overpass ramp at the skatepark, houses and a fence
 * behind the school, the other side of the harbour with containers, shophouses on the square;
 * a far skyline closes every view.
 */
/** Which kinds of tree suit each place, with weights (a kind repeated is likelier): no two places plant the same mix. */
const TREE_MIX: Record<PlaceId, TreeKind[]> = {
  park: ['oak', 'oak', 'linden', 'linden', 'spruce', 'spruce', 'birch', 'birch', 'maple', 'poplar'],
  skatepark: ['poplar', 'poplar', 'birch', 'linden'],
  school: ['linden', 'linden', 'oak', 'birch', 'maple', 'maple'],
  harbour: ['poplar', 'spruce', 'birch'],
  square: ['linden', 'linden', 'linden', 'oak', 'maple'],
};
const treeKindFor = (place: PlaceId, rand: () => number): TreeKind => TREE_MIX[place][Math.floor(rand() * TREE_MIX[place].length)];

/** A number from a place's name, so every place has its own random sequence. */
const hashId = (id: string): number => [...id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

/** The sea lies 1.6 m below the pier's deck, like a real quay, so real-sized boats and ships sit right beside it. */
const SEA_Y = GROUND_Y - 1.6;
/** The pier's half-length: 30 m of deck and a 6 m apron at each end where the container stacks stand. */
const PIER_X = 36;

/** A small static boat moored at the pier: a hull with a bow, a cabin, and a mast or a funnel. */
function mooredBoat(g: THREE.Group, x: number, z: number, yaw: number, hull: Ink, kind: 'sail' | 'cabin'): void {
  const root = new THREE.Group();
  root.position.set(x, SEA_Y, z);
  root.rotation.y = yaw;
  root.scale.setScalar(2.6);
  block(root, hull, [-2, -0.35, -0.8, 2, 0.55, 0.8]);
  block(root, 'white', [-2.05, 0.33, -0.82, 2.05, 0.5, 0.82]);
  const bow = new THREE.Mesh(new THREE.ConeGeometry(0.8, 1.2, 4), mat(hull));
  bow.rotation.z = -Math.PI / 2;
  bow.rotation.x = Math.PI / 4;
  bow.position.set(2.55, 0.1, 0);
  root.add(bow);
  block(root, 'woodDark', [-1.9, 0.55, -0.7, 1.9, 0.6, 0.7]); // the deck
  if (kind === 'sail') {
    block(root, 'ink', [-0.05, 0.6, -0.05, 0.05, 4.6, 0.05]);
    block(root, 'paper', [0.08, 0.9, -0.02, 1.9, 4.2, 0.02]);
  } else {
    block(root, 'white', [-1.2, 0.6, -0.55, 0.3, 1.5, 0.55]);
    block(root, 'inkSoft', [-1.1, 0.95, -0.56, 0.2, 1.3, 0.56]);
    block(root, 'mustard', [-0.6, 1.5, -0.2, -0.2, 2.1, 0.2]);
  }
  g.add(root);
}

/** A finger jetty out into the water with posts, cleats and a lamp at the end. */
function jetty(g: THREE.Group, x: number, z1: number, z2: number): void {
  block(g, 'wood', [x - 1.1, SEA_Y, z1, x + 1.1, GROUND_Y, z2]);
  slab(g, 'planks', x - 1.1, z1, x + 1.1, z2, 0.012, 1.8, 0xb98456);
  for (let z = z1 + 1; z <= z2; z += 3) for (const sx of [-1.15, 1.15]) block(g, 'woodDark', [x + sx - 0.12, SEA_Y - 0.8, z - 0.12, x + sx + 0.12, GROUND_Y + 0.7, z + 0.12]);
  for (let z = z1 + 2; z < z2; z += 3) for (const sx of [-0.9, 0.9]) block(g, 'concrete', [x + sx - 0.12, GROUND_Y, z - 0.05, x + sx + 0.12, GROUND_Y + 0.12, z + 0.05]); // cleats
  const l = new THREE.Group();
  l.position.set(x, GROUND_Y, z2 - 0.4);
  lamp(l);
  g.add(l);
}

/** The ends of the pier (where the walkable ground stops): stacks of containers, a crane post and a lamp, instead of a wall. */
function harbourSides(g: THREE.Group, rand: () => number): void {
  const boxes: Ink[] = ['red', 'teal', 'mustard', 'tealDark', 'redDark', 'lilac', 'peach'];
  for (const sx of [-1, 1]) {
    const x0 = sx > 0 ? 30 : -30; // the stacks stand on the pier's 6 m apron, never over the water
    for (let row = 0; row < 3; row++) {
      const z = -12 + row * 6.5;
      const height = 1 + Math.floor(rand() * 3);
      for (let k = 0; k < height; k++) {
        const ink = boxes[Math.floor(rand() * boxes.length)];
        block(g, ink, [Math.min(x0, x0 + sx * 5.9), GROUND_Y + k * 2.65, z, Math.max(x0, x0 + sx * 5.9), GROUND_Y + 2.6 + k * 2.65, z + 2.5]);
        for (let r = 0; r < 6; r++) block(g, 'ink', [Math.min(x0, x0 + sx * 6) + r, GROUND_Y + 0.15 + k * 2.65, z - 0.02, Math.min(x0, x0 + sx * 6) + r + 0.06, GROUND_Y + 2.45 + k * 2.65, z + 0.0]); // ribs
      }
    }
    const l = new THREE.Group();
    l.position.set(x0 - sx * 2, GROUND_Y, 4);
    lamp(l);
    g.add(l);
  }
}

/** The back of the pier (owner, 8 Dec 2026: odd and undesigned): an edge with posts and ropes, finger jetties with moored boats, buoys, a fish shed and a net frame. */
function harbourBack(g: THREE.Group, rand: () => number): void {
  // The pier's back edge: a kerb with a post every three metres and two ropes, open at the jetties.
  const gaps = [[-13.4, -10.6], [10.1, 12.9]];
  const inGap = (x: number) => gaps.some(([a, b]) => x > a - 0.2 && x < b + 0.2);
  block(g, 'concrete', [-PIER_X + 0.1, GROUND_Y + 0.001, 7.7, -13.4, GROUND_Y + 0.22, 7.99]);
  block(g, 'concrete', [-10.6, GROUND_Y + 0.001, 7.7, 10.1, GROUND_Y + 0.22, 7.99]);
  block(g, 'concrete', [12.9, GROUND_Y + 0.001, 7.7, PIER_X - 0.1, GROUND_Y + 0.22, 7.99]);
  for (let x = -PIER_X; x <= PIER_X; x += 3) {
    if (inGap(x)) continue;
    block(g, 'inkSoft', [x - 0.05, GROUND_Y + 0.22, 7.8, x + 0.05, GROUND_Y + 1.15, 7.9]);
  }
  for (const [x1, x2] of [[-PIER_X, -13.4], [-10.6, 10.1], [12.9, PIER_X]]) for (const y of [0.55, 0.95]) block(g, 'ink', [x1, GROUND_Y + y, 7.83, x2, GROUND_Y + y + 0.03, 7.87]);
  // Life rings on three posts.
  for (const x of [-24, -3, 21]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.08, 6, 14), mat('red'));
    ring.position.set(x, GROUND_Y + 0.8, 7.75);
    g.add(ring);
  }
  // Two finger jetties with boats moored along them.
  jetty(g, -12, 8, 28);
  jetty(g, 11.5, 8, 28);
  // Real-sized boats (11 m) alongside, a jetty's width and 0.3 m of fender away from the planks.
  mooredBoat(g, -15.4, 17, Math.PI / 2, 'red', 'cabin');
  mooredBoat(g, -8.6, 19, Math.PI / 2, 'teal', 'sail');
  mooredBoat(g, 8.2, 16, Math.PI / 2, 'mustard', 'cabin');
  mooredBoat(g, 14.8, 18, Math.PI / 2, 'tealDark', 'sail');
  mooredBoat(g, -25, 24, Math.PI / 2 + 0.1, 'redDark', 'cabin');
  mooredBoat(g, 25, 25, Math.PI / 2 - 0.1, 'lilac', 'sail');
  // Buoys floating further out, in a loose line.
  for (let i = 0; i < 12; i++) {
    const x = -27 + i * 5 + (rand() - 0.5) * 2;
    const z = 34 + (i % 3) * 1.4 + rand();
    const buoy = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 6), mat(i % 2 ? 'red' : 'white'));
    buoy.position.set(x, SEA_Y + 0.1, z);
    g.add(buoy);
    block(g, 'ink', [x - 0.03, SEA_Y + 0.3, z - 0.03, x + 0.03, SEA_Y + 0.8, z + 0.03]);
  }
  // Mooring piles standing in the water along the back.
  for (let x = -33; x <= 33; x += 6) block(g, 'woodDark', [x - 0.2, SEA_Y - 0.5, 31.8, x + 0.2, GROUND_Y + 1.2, 32.2]);
  // On the pier: a fish shed, a net drying on a frame, and a stack of lobster pots (nothing stands empty).
  block(g, 'wood', [-25, GROUND_Y, 0.8, -19.5, GROUND_Y + 2.8, 5.8]);
  block(g, 'woodDark', [-25.3, GROUND_Y + 2.8, 0.5, -19.2, GROUND_Y + 3.05, 6.1]); // the roof, a gentle slope in two parts
  block(g, 'red', [-25.4, GROUND_Y + 3.05, 0.5, -19.1, GROUND_Y + 3.3, 3.4]);
  block(g, 'redDark', [-25.4, GROUND_Y + 3.05, 3.4, -19.1, GROUND_Y + 3.3, 6.1]);
  block(g, 'inkSoft', [-22.9, GROUND_Y, 0.74, -21.6, GROUND_Y + 2.1, 0.8]); // door
  block(g, 'tealLight', [-24.4, GROUND_Y + 1.2, 0.74, -23.4, GROUND_Y + 2.0, 0.8]); // window
  block(g, 'paper', [-24.6, GROUND_Y + 2.3, 0.7, -20.2, GROUND_Y + 2.7, 0.76]); // a sign board
  block(g, 'red', [-24.3, GROUND_Y + 2.38, 0.68, -20.5, GROUND_Y + 2.62, 0.7]);
  for (const x of [17, 22]) block(g, 'woodDark', [x - 0.1, GROUND_Y, 2.9, x + 0.1, GROUND_Y + 2.6, 3.1]);
  block(g, 'woodDark', [16.9, GROUND_Y + 2.5, 2.9, 22.1, GROUND_Y + 2.65, 3.1]);
  for (let i = 0; i < 9; i++) block(g, 'tealLight', [17.3 + i * 0.55, GROUND_Y + 0.7, 2.96, 17.35 + i * 0.55, GROUND_Y + 2.5, 3.02]); // net strands
  for (let i = 0; i < 4; i++) block(g, 'inkSoft', [17.3, GROUND_Y + 0.7 + i * 0.45, 2.92, 22.2, GROUND_Y + 0.74 + i * 0.45, 2.97]);
  for (let i = 0; i < 6; i++) {
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.6, 8), mat('tealDark'));
    pot.position.set(25 + (i % 3) * 0.95, GROUND_Y + 0.3 + Math.floor(i / 3) * 0.62, 4.2 + (i % 2) * 0.2);
    g.add(pot);
  }
}

function behindTheTruck(g: THREE.Group, id: PlaceId, rand: () => number): void {
  /** Trees in a band: scattered at random (never in a row), at least a few metres apart, in sizes and kinds that suit the place. */
  const trees = (z1: number, z2: number, from = -40, to = 40, sizes: [number, number] = [0.9, 1.3], perTree = 28) => {
    const placed: [number, number][] = [];
    const want = Math.round(((to - from) * (z2 - z1)) / perTree);
    for (let tries = 0; tries < want * 12 && placed.length < want; tries++) {
      const x = from + rand() * (to - from);
      const tz = z1 + rand() * (z2 - z1);
      const size = sizes[0] + rand() * sizes[1];
      if (placed.some(([px, pz]) => Math.hypot(px - x, pz - tz) < 2.6 + size * 1.6)) continue;
      if (id === 'park' && !clearOfPaths(x, tz, size * 1.4)) continue; // never on a gravel walk
      placed.push([x, tz]);
      const t = new THREE.Group();
      t.position.set(x, groundAt(x, tz), tz);
      tree(t, size, x * 3 + z1 + tries, treeKindFor(building, rand));
      g.add(t);
    }
  };
  const hedges = (z: number, from: number, to: number) => {
    for (let x = from; x <= to; x += 1.6 + rand() * 1.2) {
      const b = new THREE.Group();
      const bz = z + rand() * 0.6;
      b.position.set(x, groundAt(x, bz), bz);
      bush(b, 0.7 + rand() * 0.5);
      g.add(b);
    }
  };
  const farSkyline = (z: number, inks?: [Ink, Ink]) => {
    const far = new THREE.Group();
    far.rotation.y = Math.PI;
    skyline(far, -z, inks);
    g.add(far);
  };

  // ── The sides (owner, 8 Dec 2026: nothing may look empty where the player can now look): beyond the sides a hedge and then
  // belts of trees (or a wall, at the harbour and the skatepark), so the view always ends in something. ──
  const hedgeAlong = (x: number, z1: number, z2: number) => {
    for (let z = z1; z <= z2; z += 1.5 + rand() * 1.0) {
      const b = new THREE.Group();
      const bx = x + rand() * 0.6;
      if (id === 'park' && !clearOfPaths(bx, z, 1)) continue;
      b.position.set(bx, groundAt(bx, z), z);
      bush(b, 0.7 + rand() * 0.5);
      g.add(b);
    }
  };
  if (id === 'harbour') {
    // The pier ends are closed by stacks of containers and a light (redone below, with the rest of the pier's back).
    harbourSides(g, rand);
  } else {
    const hedgeEnd = id === 'square' || id === 'park' ? 5.2 : 12; // the square's street and the park's footpath start at z 6
    const hedgeX = id === 'skatepark' ? 33.5 : 26; // the skate yard's fence stands at ±30: its hedge grows outside it
    hedgeAlong(-hedgeX, -40, hedgeEnd);
    hedgeAlong(hedgeX, -40, hedgeEnd);
    trees(-60, 40, -56, -30, [1.0, 1.3], 60);
    trees(-60, 40, 30, 56, [1.0, 1.3], 60);
  }

  if (id === 'park') {
    // A paved footpath behind the truck, lamps along it, hedges and a belt of trees.
    // A real footpath: concrete paving slabs with joints, between two low kerbs (a bare white plate looked like nothing).
    dirtyBlock(g, 'paving', [-45, GROUND_Y, 6.1, 45, GROUND_Y + 0.025, 8.3], 2.4, 0xa9a69e).userData.walkway = true; // the park's footpath: nothing stands on it
    block(g, 'concrete', [-45, GROUND_Y, 5.92, 45, GROUND_Y + 0.1, 6.1]);
    block(g, 'concrete', [-45, GROUND_Y, 8.3, 45, GROUND_Y + 0.1, 8.48]);
    for (let x = -24; x <= 24; x += 8) {
      const l = new THREE.Group();
      l.position.set(x, GROUND_Y, 9);
      lamp(l);
      g.add(l);
    }
    hedges(10.5, -30, 30);
    trees(13, 20, -44, 44, [1, 1.2]);
    trees(22, 30, -50, 50, [1.2, 1.2]);
    farSkyline(60);
  } else if (id === 'skatepark') {
    // A long board-formed concrete wall with pilasters and murals, the overpass's ramp rising behind it.
    const wall = new Batch();
    // A wall in bays with a wide gate in it (owner, 8 Dec 2026: how does a car get in?): a driveway runs through the gate and
    // under the overpass out to the service road.
    muralWall(wall, 9, -40, 5, 5);
    muralWall(wall, 9, 10, 40, 6, [10.3, 15.3]);
    wall.flush(g);
    slab(g, 'asphalt', 5.4, 9.2, 9.6, 30, 0.02, 4, 0x45474b);
    slab(g, 'asphalt', -ROAD_REACH, 24, ROAD_REACH, 29.5, 0.02, 4, 0x45474b);
    for (let z = 10; z < 24; z += 3) block(g, 'mustard', [7.45, GROUND_Y + 0.02, z, 7.55, GROUND_Y + 0.025, z + 1.5]); // dashed centre line
    for (let x = -ROAD_REACH + 2; x < ROAD_REACH - 2; x += 6) block(g, 'white', [x, GROUND_Y + 0.02, 26.7, x + 3, GROUND_Y + 0.025, 26.8]);
    // The sliding gate, pushed open along the wall: a steel frame with mesh, a rail across the opening, and posts with lamps.
    block(g, 'inkSoft', [5.1, GROUND_Y, 8.5, 5.5, GROUND_Y + 3.1, 8.9]); // posts
    block(g, 'inkSoft', [9.7, GROUND_Y, 8.5, 10.1, GROUND_Y + 3.1, 8.9]);
    for (const px of [5.3, 9.9]) block(g, 'mustard', [px - 0.14, GROUND_Y + 3.1, 8.56, px + 0.14, GROUND_Y + 3.4, 8.84]);
    block(g, 'inkSoft', [10.3, GROUND_Y + 0.1, 8.3, 15.3, GROUND_Y + 0.25, 8.4]); // the gate leaf's lower rail
    block(g, 'inkSoft', [10.3, GROUND_Y + 2.1, 8.3, 15.3, GROUND_Y + 2.25, 8.4]);
    for (let x = 10.3; x <= 15.3; x += 0.5) block(g, 'inkSoft', [x, GROUND_Y + 0.1, 8.3, x + 0.05, GROUND_Y + 2.25, 8.4]);
    block(g, 'ink', [5.5, GROUND_Y, 8.6, 15.3, GROUND_Y + 0.04, 8.7]); // the gate's track
    block(g, 'concrete', [-60, GROUND_Y + 4.5, 18, 60, GROUND_Y + 5.4, 23]);
    block(g, 'red', [-60, GROUND_Y + 5.4, 18, 60, GROUND_Y + 5.9, 18.3]);
    for (let x = -50; x <= 50; x += 12) block(g, 'inkSoft', [x - 0.6, GROUND_Y, 19.9, x + 0.6, GROUND_Y + 4.5, 21.1]);
    warehouseRow(g, new THREE.Vector3(60, 0, 30), [14, 12, 16, 12, 14, 16, 12, 14], ['concrete', 'inkSoft', 'lilac', 'tealLight'], ['red', 'teal', 'mustard'], 41);
    farSkyline(62);
  } else if (id === 'school') {
    // A low fence, a strip of lawn with trees, and a row of houses across the street.
    for (let x = -40; x < 40; x += 2.4) block(g, 'ink', [x, GROUND_Y, 7.9, x + 0.08, GROUND_Y + 1.2, 8.0]);
    block(g, 'ink', [-40, GROUND_Y + 1.05, 7.92, 40, GROUND_Y + 1.12, 7.98]);
    block(g, 'ink', [-40, GROUND_Y + 0.4, 7.92, 40, GROUND_Y + 0.47, 7.98]);
    trees(10, 13, -40, 40, [0.9, 1.0]);
    slab(g, 'asphalt', -ROAD_REACH, 14.5, ROAD_REACH, 20.5, 0.012, 4, 0x45474b);
    for (let x = -ROAD_REACH + 2; x < ROAD_REACH - 2; x += 6) block(g, 'white', [x, GROUND_Y + 0.02, 17.46, x + 3, GROUND_Y + 0.025, 17.54]); // a dashed centre line
    // Houses across the street (front steps, porches, framed windows, ridge or flat roofs, low front walls).
    shophouseRow(g, Math.PI, new THREE.Vector3(60, 0, 27), [7, 8, 6, 9, 7, 8, 6, 7, 9, 8, 7, 6, 8, 9, 7, 6], 59, false);
    farSkyline(62);
  } else if (id === 'harbour') {
    // Across the water, behind the truck: a quay with 12 m container stacks, a gantry crane over a ferry, and warehouses.
    const farTop = SEA_Y + 4.2;
    block(g, 'concrete', [-80, SEA_Y - 0.5, 54, 80, farTop, 64]);
    slab(g, 'concrete', -79.98, 54.02, 79.98, 63.98, farTop - GROUND_Y + 0.004, 6, 0x8d9094);
    const boxes: Ink[] = ['red', 'teal', 'mustard', 'tealDark', 'redDark', 'lilac'];
    const stacks = new Batch();
    for (let x = -72; x < 66; x += 6.7) {
      for (const [z, rowNo] of [[56.5, 0], [60, 1]] as const) {
        const stack = 1 + Math.floor(rand() * 3 + rowNo);
        for (let k = 0; k < stack; k++) stacks.box(boxes[Math.floor(rand() * boxes.length)], x, farTop + k * 2.62, z, x + 6.1, farTop + k * 2.62 + 2.6, z + 2.44);
      }
    }
    stacks.flush(g);
    for (const x of [-24, 20]) {
      for (const lz of [54.8, 63.2]) for (const lx of [x, x + 10]) block(g, 'red', [lx, farTop, lz - 0.4, lx + 0.8, farTop + 30, lz + 0.4]);
      block(g, 'red', [x - 0.1, farTop + 28, 54.3, x + 10.9, farTop + 30.1, 63.7]);
      block(g, 'redDark', [x + 4, farTop + 28.4, 42, x + 6.4, farTop + 29.6, 63.6]); // the boom, over the water
    }
    const ferry = new THREE.Group();
    block(ferry, 'white', [-6, 0, -1.5, 6, 1.6, 1.5]);
    block(ferry, 'red', [-6.02, 0, -1.52, 6.02, 0.5, 1.52]);
    block(ferry, 'white', [-3, 1.6, -1.2, 3, 2.8, 1.2]);
    block(ferry, 'tealLight', [-2.8, 2.0, -1.21, 2.8, 2.5, 1.21]);
    block(ferry, 'mustard', [-0.4, 2.8, -0.4, 0.4, 3.8, 0.4]);
    ferry.scale.setScalar(2.2);
    ferry.position.set(-8, SEA_Y, 48);
    g.add(ferry);
    warehouseRow(g, new THREE.Vector3(70, 0, 68), [16, 14, 18, 14, 16, 18, 14, 12], ['concrete', 'tealLight', 'lilac', 'peach'], ['teal', 'red', 'tealDark'], 73);
    harbourBack(g, rand);
    farSkyline(86);
  } else {
    // The far side of the square: a pavement with trees and benches, and colourful shophouses. It is laid out for a street that ends at
    // z 9 and then moved back by what the wider street takes (STREET_WIDTH).
    const farStart = g.children.length;
    const farSpots = spots.length;
    slab(g, 'paving', -44, 9, 44, 14, 0.012, 2.4, 0xa9a69e);
    // The pavement is arranged in groups, not a row (owner, 8 Dec 2026: the back was repetitive): a café corner, a bus stop,
    // a kiosk, a pocket garden with a hedge, a bike rack and a few trees of different kinds, each its own spot.
    const at = (px: number, pz: number, yaw: number, make: (t: THREE.Group) => void) => {
      const t = new THREE.Group();
      t.position.set(px, GROUND_Y, pz);
      t.rotation.y = yaw;
      make(t);
      g.add(t);
    };
    const prop = (kind: PropKind, px: number, pz: number, yaw = 0, size = 1, planted = false) => {
      const t = new THREE.Group();
      t.userData.planted = planted;
      t.position.set(px, GROUND_Y, pz);
      t.rotation.y = yaw;
      t.scale.setScalar(size);
      const animate = buildProp(t, { kind, x: 0, z: 0, yaw: 0 }, rand);
      void animate;
      g.add(t);
    };
    // Café corner on the left: three bistro sets with a planter and a lamp.
    prop('bistroSet', -26, 11, 0.2);
    prop('bistroSet', -23.2, 12.2, -0.4);
    prop('bistroSet', -20.5, 10.8, 0.6);
    prop('planter', -28.5, 12.6);
    prop('lamp', -18.2, 12);
    // A kiosk with a striped awning.
    at(-9, 11.4, Math.PI, (t) => {
      block(t, 'tealDark', [-1.4, 0, -0.9, 1.4, 2.4, 0.9]);
      block(t, 'paper', [-1.2, 1.1, 0.88, 1.2, 1.9, 0.92]);
      for (let i = 0; i < 6; i++) block(t, i % 2 ? 'white' : 'red', [-1.6 + i * 0.55, 2.4, 0.9, -1.05 + i * 0.55, 2.55, 1.6]);
      block(t, 'mustard', [-0.9, 2.65, -0.7, 0.9, 3.05, -0.5]);
    });
    prop('bin', -6.6, 10.4);
    // A bus stop shelter with a bench.
    at(8, 11.6, Math.PI, (t) => {
      for (const sx of [-1.6, 1.6]) block(t, 'inkSoft', [sx - 0.06, 0, -0.5, sx + 0.06, 2.4, -0.4]);
      block(t, 'tealLight', [-1.65, 0.7, -0.52, 1.65, 2.3, -0.5]);
      block(t, 'inkSoft', [-1.8, 2.4, -0.7, 1.8, 2.55, 0.5]);
      block(t, 'wood', [-1.4, 0.45, -0.4, 1.4, 0.55, 0.1]);
      block(t, 'red', [1.9, 1.2, -0.08, 2.0, 2.6, 0.02]);
      block(t, 'white', [1.78, 2.2, -0.12, 2.12, 2.7, -0.08]); // the stop sign
    });
    prop('lamp', 11.5, 12.4);
    // A pocket garden with a low hedge round it and a tree in it, a bike rack and a bench beyond.
    for (let i = 0; i < 7; i++) prop('bush', 17 + i * 0.95, 10.2, 0, 0.8);
    for (let i = 0; i < 3; i++) prop('bush', 17, 10.2 + (i + 1) * 0.95, 0, 0.8);
    for (let i = 0; i < 3; i++) prop('bush', 23.1, 10.2 + (i + 1) * 0.95, 0, 0.8);
    block(g, 'grass', [17.4, GROUND_Y, 11.2, 22.7, GROUND_Y + 0.05, 13.1]);
    prop('tree', 20, 12.2, 0, 0.7, true);
    prop('bikeRack', 27, 11, 0.1);
    prop('bench', 30.5, 11.6, Math.PI);
    prop('planter', 33.5, 12.4);
    prop('lamp', 36, 11.6);
    // A few trees of different kinds, in the pavement's own spots.
    prop('tree', -34, 12.6, 0, 1.0);
    prop('tree', -14, 13, 0, 0.8);
    prop('tree', 3, 13.2, 0, 1.1);
    prop('tree', 14, 13.4, 0, 0.9);
    prop('tree', 41, 12.8, 0, 1.2);
    prop('crates', -37, 10.4, 0.5);
    prop('barrel', -31.6, 10.2);
    // Detailed shophouses (shopfronts, awnings, balconies, roofs) across the road, facing the truck.
    shophouseRow(g, Math.PI, new THREE.Vector3(60, 0, 20), [8, 7, 9, 6, 8, 7, 9, 8, 6, 7, 8, 9, 7, 6, 8, 7], 97);
    for (let i = farStart; i < g.children.length; i++) g.children[i].position.z += STREET_WIDTH - 2.92;
    for (let i = farSpots; i < spots.length; i++) spots[i].z += STREET_WIDTH - 2.92;
    farSkyline(64);
  }
}

// ── The places ──────────────────────────────────────────────────────────────────────

function park(g: THREE.Group, animations: Animate[]): void {
  const rocks = lawn(g, animations);
  const rand = seeded(hashId('park') + 7);
  // ── A register of what stands where, so nothing overlaps (owner, 2 Dec 2026: benches, trailers, beds and rocks collided) ──
  const occupied: { x: number; z: number; r: number }[] = [];
  /** Claim a spot of radius r (keeping half a metre clear of everything else); false if it is taken or on a walk. */
  const claim = (x: number, z: number, r: number): boolean => {
    if (!clearOfPaths(x, z, r * 0.6)) return false;
    if (occupied.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + r + 0.5)) return false;
    occupied.push({ x, z, r });
    return true;
  };
  const register = (x: number, z: number, r: number) => occupied.push({ x, z, r });
  for (const p of PLACE_PROPS.park) register(p.x, p.z, propRadius(p));
  for (const rock of rocks) register(rock.x, rock.z, rock.s * 1.1 + 0.1);
  register(0, 0, 3.6); // the truck
  register(-6, 0, 2.2); // the car

  // Two other food trailers, each parked on its own level gravel pad (terrain.ts) with the serving window towards the plaza.
  const rivals: [Ink, Ink][] = [['mustard', 'red'], ['teal', 'white']];
  PARK_PADS.forEach((pad, i) => {
    const toward = Math.atan2(-(PARK_PLAZA.x - pad.x), -(PARK_PLAZA.z - pad.z));
    // The trailer's own origin, so that the middle of its footprint (local −0.6, −0.6) is the pad's centre.
    const x = pad.x + 0.6 * Math.cos(toward) + 0.6 * Math.sin(toward);
    const z = pad.z - 0.6 * Math.sin(toward) + 0.6 * Math.cos(toward);
    const trailer = buildRivalTrailer(rivals[i % rivals.length][0], rivals[i % rivals.length][1]);
    trailer.position.set(x, groundHeight(building, pad.x, pad.z), z);
    trailer.rotation.y = toward;
    g.add(trailer);
    register(pad.x, pad.z, pad.r + 0.3);
  });

  const seat = (x: number, z: number, yaw: number, r: number, make: (t: THREE.Group) => void): boolean => {
    if (!claim(x, z, r)) return false;
    stand(x, z, r * 0.95, r * 0.6, yaw);
    const t = new THREE.Group();
    t.position.set(x, groundAt(x, z), z);
    t.rotation.y = yaw;
    make(t);
    g.add(t);
    return true;
  };
  // Benches beside the walks, facing them, spread out along the walks (never in a row), each with room round it.
  let sinceBench = 0;
  for (const line of PARK_PATHS) {
    for (let i = 4; i < line.length - 4; i++) {
      sinceBench++;
      if (sinceBench < 12 + Math.floor(rand() * 8)) continue;
      const [ax, az] = line[i - 1];
      const [bx, bz] = line[i + 1];
      const len = Math.hypot(bx - ax, bz - az) || 1;
      const side = (rand() < 0.5 ? 1 : -1) * (PATH_HALF + 1.4);
      const x = line[i][0] - ((bz - az) / len) * side;
      const z = line[i][1] + ((bx - ax) / len) * side;
      if (Math.hypot(x - PARK_PLAZA.x, z - PARK_PLAZA.z) < PARK_PLAZA.r + 2.5) continue;
      if (seat(x, z, Math.atan2(line[i][0] - x, line[i][1] - z), 1.1, bench)) {
        sinceBench = 0;
        if (rand() < 0.5) seat(x + 1.5 * Math.cos(rand() * 6), z + 1.5 * Math.sin(rand() * 6), 0, 0.5, bin);
      }
    }
  }
  // Food stalls and an ice-cream cart round the plaza, with picnic tables nearby.
  for (const [dx, dz, stripe] of [[-8, -7, 'red'], [9, -2, 'teal']] as const) {
    const x = PARK_PLAZA.x + dx;
    const z = PARK_PLAZA.z + dz;
    seat(x, z, Math.atan2(PARK_PLAZA.x - x, PARK_PLAZA.z - z), 2, (t) => stall(t, stripe, rand));
  }
  seat(PARK_PLAZA.x + 7, PARK_PLAZA.z - 8, Math.atan2(-7, 8), 1.6, iceCreamCart);
  for (const [dx, dz] of [[-9, 1], [9, 6], [3, 8], [-4, -9]] as const) seat(PARK_PLAZA.x + dx, PARK_PLAZA.z + dz, rand() * 6, 1.7, picnicTable);
  nearTruckDressing(g, rand, claim);

  // Trees (owner, 2 Dec 2026: not the same places every time, and none at all far back): groves, scattered single trees and a
  // dense belt at the far edge; every trunk keeps its distance from everything else, and the kinds are mixed.
  const planted: { x: number; z: number }[] = [];
  const plant = (x: number, z: number, size: number): boolean => {
    if (planted.some((p) => Math.hypot(p.x - x, p.z - z) < 2.2 + size * 1.5)) return false;
    if (!claim(x, z, 0.9 + size * 0.3)) return false;
    planted.push({ x, z });
    const t = new THREE.Group();
    t.position.set(x, groundAt(x, z), z);
    tree(t, size, x * 7.3 + z * 3.1, treeKindFor('park', rand));
    g.add(t);
    return true;
  };
  // The far belt, deep and uneven, across the whole width.
  for (let tries = 0, n = 0; tries < 900 && n < 70; tries++) {
    const x = -62 + rand() * 124;
    const z = -58 - rand() * 36 + Math.sin(x * 0.07) * 4;
    if (plant(x, z, 1.1 + rand() * 0.9)) n++;
  }
  // Groves on the lawn: a few trees round a centre.
  for (let k = 0; k < 6; k++) {
    const cx = -44 + rand() * 88;
    const cz = -50 + rand() * 26;
    if (!clearOfPaths(cx, cz, 3)) continue;
    for (let i = 0; i < 5; i++) plant(cx + (rand() - 0.5) * 11, cz + (rand() - 0.5) * 11, 0.9 + rand() * 0.8);
  }
  // Single trees here and there, and a few at the sides of the truck.
  for (let tries = 0, n = 0; tries < 400 && n < 16; tries++) {
    if (plant(-52 + rand() * 104, -54 + rand() * 46, 0.9 + rand() * 0.9)) n++;
  }
  for (let tries = 0, n = 0; tries < 200 && n < 6; tries++) {
    const side = rand() < 0.5 ? -1 : 1;
    if (plant(side * (17 + rand() * 18), -17 + rand() * 20, 0.8 + rand() * 0.6)) n++;
  }
  // Bushes (never a row): in single clumps wherever the ground still feels empty, away from everything claimed, and not on rocks.
  for (let tries = 0, n = 0; tries < 1200 && n < 34; tries++) {
    const x = -50 + rand() * 100;
    const z = -56 + rand() * 60.4; // up to z = 4.4: the paved footpath behind the truck starts at 5.4 and stays free of bushes
    if (occupied.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + 3.2)) continue; // only where it is empty
    if (!claim(x, z, 1.0)) continue;
    n++;
    const clumpOf = 1 + Math.floor(rand() * 3);
    for (let i = 0; i < clumpOf; i++) {
      const bx = x + (i ? (rand() - 0.5) * 1.8 : 0);
      const bz = z + (i ? (rand() - 0.5) * 1.8 : 0);
      if (!clearOfPaths(bx, bz, 0.6)) continue;
      const b = new THREE.Group();
      b.position.set(bx, groundAt(bx, bz), bz);
      bush(b, 0.7 + rand() * 0.6);
      g.add(b);
    }
  }
  skyline(g);
}

/**
 * The ground round the truck (owner, 2 Dec 2026: the closer to the truck, the richer it must be, not emptier): flower
 * beds, a small pond with reeds and two ducks, picnic blankets with baskets, a bike rack with two bikes, a drinking
 * fountain, low hedges, shrubs and small flowering trees. Everything keeps off the queue's way, the walks and the
 * parked trailers, and stays low in front of the serving window so the view out is never blocked.
 */
function nearTruckDressing(g: THREE.Group, rand: () => number, claim: (x: number, z: number, r: number) => boolean): void {
  /** Clear of the queue's way, the truck and the car, and not touching anything else (the claim is made here). */
  const free = (x: number, z: number, r: number) => distanceToQueuePath(x, z, 'park') > r + 1 && !(x > -9.5 && x < 3.6 && z > -2.4 && z < 2.4) && claim(x, z, r);
  const put = (x: number, z: number, r: number, yaw: number, make: (t: THREE.Group) => void) => {
    if (!free(x, z, r)) return;
    const t = new THREE.Group();
    t.position.set(x, groundAt(x, z), z);
    t.rotation.y = yaw;
    make(t);
    g.add(t);
  };
  const merged = (t: THREE.Group, byColour: Map<number, THREE.BufferGeometry[]>) => {
    for (const [hex, geoms] of byColour) {
      const m = mergeGeometries(geoms);
      if (m) t.add(new THREE.Mesh(m, treeMaterial(hex)));
    }
  };
  const addTo = (map: Map<number, THREE.BufferGeometry[]>, hex: number, geometry: THREE.BufferGeometry, x: number, y: number, z: number, sy = 1) => {
    const flat = geometry.index ? geometry.toNonIndexed() : geometry;
    flat.deleteAttribute('uv');
    flat.applyMatrix4(new THREE.Matrix4().makeScale(1, sy, 1).setPosition(x, y, z));
    map.set(hex, [...(map.get(hex) ?? []), flat]);
  };
  const bloom = [0xe4573d, 0xf3a59a, 0xf2b234, 0xfffaf0, 0xc9b3d9, 0xe98f86];

  /** A raised flower bed: a wooden frame, dark soil, and a crowd of stems with blooms. */
  const flowerBed = (w: number, d: number) => (t: THREE.Group) => {
    block(t, 'woodDark', [-w / 2, 0, -d / 2, w / 2, 0.24, -d / 2 + 0.07]);
    block(t, 'woodDark', [-w / 2, 0, d / 2 - 0.07, w / 2, 0.24, d / 2]);
    block(t, 'woodDark', [-w / 2, 0, -d / 2 + 0.07, -w / 2 + 0.07, 0.24, d / 2 - 0.07]);
    block(t, 'woodDark', [w / 2 - 0.07, 0, -d / 2 + 0.07, w / 2, 0.24, d / 2 - 0.07]);
    block(t, 'grime', [-w / 2 + 0.07, 0, -d / 2 + 0.07, w / 2 - 0.07, 0.2, d / 2 - 0.07]);
    const parts = new Map<number, THREE.BufferGeometry[]>();
    const n = Math.round(w * d * 14);
    for (let i = 0; i < n; i++) {
      const x = (rand() - 0.5) * (w - 0.3);
      const z = (rand() - 0.5) * (d - 0.3);
      const h = 0.3 + rand() * 0.35;
      addTo(parts, 0x4f8a49, new THREE.ConeGeometry(0.012, h, 4), x, 0.2 + h / 2, z);
      addTo(parts, bloom[Math.floor(rand() * bloom.length)], new THREE.IcosahedronGeometry(0.06 + rand() * 0.03, 0), x, 0.2 + h, z, 0.75);
    }
    for (let i = 0; i < n / 2; i++) addTo(parts, 0x5f9a46, new THREE.ConeGeometry(0.05, 0.24, 5), (rand() - 0.5) * (w - 0.3), 0.32, (rand() - 0.5) * (d - 0.3));
    merged(t, parts);
  };

  /** A picnic blanket with a basket, a cushion and a cup. */
  const blanket = (t: THREE.Group) => {
    block(t, 'red', [-0.9, 0, -0.7, 0.9, 0.02, 0.7]);
    for (const x of [-0.6, -0.2, 0.2, 0.6]) block(t, 'white', [x - 0.07, 0.02, -0.7, x + 0.07, 0.022, 0.7]);
    block(t, 'woodDark', [-0.5, 0.022, -0.3, -0.1, 0.26, 0.1]);
    block(t, 'wood', [-0.52, 0.26, -0.32, -0.08, 0.3, 0.12]);
    shape(t, new THREE.TorusGeometry(0.17, 0.014, 5, 12, Math.PI), 'woodDark', -0.3, 0.3, 0.0).rotation.y = Math.PI / 2;
    block(t, 'mustard', [0.3, 0.022, -0.45, 0.65, 0.1, -0.1]);
    block(t, 'teal', [0.35, 0.022, 0.15, 0.7, 0.09, 0.5]);
    shape(t, new THREE.CylinderGeometry(0.04, 0.035, 0.1, 8), 'white', 0.05, 0.07, 0.4);
  };

  /** A small pond: a shallow dish of water ringed with stones, reeds on the far side and two ducks. */
  const pond = (t: THREE.Group) => {
    const water = new THREE.Mesh(new THREE.CircleGeometry(2.3, 32), new THREE.MeshLambertMaterial({ color: 0x4a90b8, transparent: true, opacity: 0.9 }));
    water.rotation.x = -Math.PI / 2;
    water.scale.set(1, 0.72, 1);
    water.position.y = 0.04;
    t.add(water);
    const parts = new Map<number, THREE.BufferGeometry[]>();
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * Math.PI * 2;
      addTo(parts, [0x9fa2a6, 0xb4b7ba, 0x8c8f93][i % 3], new THREE.IcosahedronGeometry(0.2 + rand() * 0.14, 0), Math.cos(a) * 2.4, 0.08, Math.sin(a) * 1.75, 0.6);
    }
    for (let i = 0; i < 16; i++) {
      const a = Math.PI * (1.1 + rand() * 0.8);
      const x = Math.cos(a) * 2.2;
      const z = Math.sin(a) * 1.6;
      const h = 0.9 + rand() * 0.6;
      addTo(parts, 0x3d7a4a, new THREE.CylinderGeometry(0.012, 0.016, h, 4), x, h / 2, z);
      if (i % 3 === 0) addTo(parts, 0x6b4a34, new THREE.CylinderGeometry(0.04, 0.04, 0.22, 6), x, h, z);
    }
    for (const [dx, dz, face] of [[-0.6, 0.1, 1], [0.7, -0.3, -1]] as const) {
      addTo(parts, 0xfffaf0, new THREE.IcosahedronGeometry(0.2, 1), dx, 0.14, dz, 0.7);
      addTo(parts, 0xfffaf0, new THREE.IcosahedronGeometry(0.1, 1), dx + 0.15 * face, 0.32, dz);
      addTo(parts, 0xf2b234, new THREE.ConeGeometry(0.03, 0.09, 4), dx + 0.26 * face, 0.32, dz);
    }
    merged(t, parts);
  };

  // ── Where things go (all clear of the queue's way and of the walks; the view from the window stays open) ──
  put(-8.5, -15, 3, 0, pond);
  put(-5.5, -10.5, 2, 0.1, flowerBed(3.2, 1.2));
  put(6.5, -11, 1.8, -0.2, flowerBed(2.8, 1.2));
  put(-13.5, -5, 2, Math.PI / 2, flowerBed(3.2, 1.2));
  put(11.5, -4.5, 1.6, 0, flowerBed(2.4, 1.1));
  put(-3.5, -17, 1.4, 0.3, blanket);
  put(9.5, -14.5, 1.4, -0.4, blanket);
  put(-12.5, -12, 1.4, 1.1, blanket);
  for (const [x, z, yaw, kind] of [
    [12.5, -8, 1.3, 'bikeRack'],
    [-6.5, -4.6, 0.2, 'bin'],
    [8.2, -5.2, 0, 'bin'],
    [13, -13, -0.3, 'bench'],
    [-14, -9.5, 1.5, 'bench'],
    [2, -15.5, 0, 'planter'],
    [-1.6, -14, 0, 'planter'],
  ] as const) {
    if (free(x, z, 1.1)) buildProp(g, { kind, x, z, yaw }, rand);
  }
}

/** A little ice-cream cart: a pale box on two wheels, a striped parasol, a scoop on top. */
function iceCreamCart(g: THREE.Group): void {
  block(g, 'white', [-0.6, 0.35, -0.4, 0.6, 1.0, 0.4]);
  block(g, 'tealLight', [-0.62, 0.55, -0.42, 0.62, 0.7, 0.42]);
  for (const x of [-0.45, 0.45]) {
    const wheel = shape(g, new THREE.CylinderGeometry(0.3, 0.3, 0.08, 12), 'ink', x, 0.3, 0.46);
    wheel.rotation.z = Math.PI / 2;
  }
  block(g, 'woodDark', [-0.04, 1.0, -0.04, 0.04, 2.1, 0.04]);
  shape(g, new THREE.ConeGeometry(1.1, 0.4, 8), 'pink', 0, 2.25, 0);
  shape(g, new THREE.IcosahedronGeometry(0.14, 0), 'peach', 0, 1.15, 0.2);
  shape(g, new THREE.IcosahedronGeometry(0.14, 0), 'pink', 0.25, 1.15, 0.2);
}

/**
 * The park's lawn (redone 2 Dec 2026 after the owner's second look): a tidy faceted low-poly ground with gentle bumps
 * and thin terraces, **straight, level gravel walks** that cross at a round plaza (stone-edged and pebbly; the ground is
 * graded flat round them), and a living park on it: a good many grass tufts (some tall), clusters of flowers, rocks
 * along the walks and a few boulders with small stones round them, and butterflies drifting over the grass.
 */
function lawn(g: THREE.Group, animations: Animate[]): { x: number; z: number; s: number }[] {
  const size = 160;
  const cells = 200;
  const plane = new THREE.PlaneGeometry(size, size, cells, cells);
  plane.rotateX(-Math.PI / 2);
  const rand = seeded(41);
  // A very small nudge of each corner (the same for every triangle that shares it): tidy facets, not a grid.
  const pos = plane.attributes.position;
  const cell = size / cells;
  for (let i = 0; i < pos.count; i++) {
    pos.setX(i, pos.getX(i) + (rand() - 0.5) * cell * 0.22);
    pos.setZ(i, pos.getZ(i) + (rand() - 0.5) * cell * 0.22);
  }
  for (let i = 0; i < pos.count; i++) pos.setY(i, parkHeight(pos.getX(i), pos.getZ(i) - 40));
  const flat = plane.toNonIndexed(); // one set of corners per triangle: flat shading
  flat.computeVertexNormals();
  const p = flat.attributes.position;
  const colours = new Float32Array(p.count * 3);
  const light = new THREE.Color(RISO.grass);
  const dark = new THREE.Color(RISO.grassDark);
  const packedEarth = new THREE.Color(0x9c8660); // under the gravel: one even colour, no patchwork
  const c = new THREE.Color();
  for (let t = 0; t < p.count; t += 3) {
    const cx = (p.getX(t) + p.getX(t + 1) + p.getX(t + 2)) / 3;
    const cz = (p.getZ(t) + p.getZ(t + 1) + p.getZ(t + 2)) / 3 - 40;
    const cy = (p.getY(t) + p.getY(t + 1) + p.getY(t + 2)) / 3;
    // Grass: lighter on high ground, with broad soft blotches and only a hint of shade per facet.
    const blotch = 0.5 * (Math.sin(cx * 0.13 + cz * 0.09) * Math.sin(cz * 0.11 - cx * 0.06) + 1);
    c.copy(dark).lerp(light, Math.min(1, 0.4 + blotch * 0.3 + cy * 0.05 + (rand() - 0.5) * 0.1));
    const gravel = packedEarth;
    for (let k = 0; k < 3; k++) {
      // The walks are painted gravel, level with the lawn; each corner blends by how deep in the walk it is, so the edge is soft.
      const into = Math.min(1, Math.max(0, (pathBlend(p.getX(t + k), p.getZ(t + k) - 40) - 0.4) / 0.25));
      const corner = new THREE.Color().copy(c).lerp(gravel, into);
      colours.set([corner.r, corner.g, corner.b], (t + k) * 3);
    }
  }
  flat.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  const ground = new THREE.Mesh(flat, new THREE.MeshLambertMaterial({ vertexColors: true }));
  ground.position.set(0, GROUND_Y, -40);
  ground.userData.ground = true;
  g.add(ground);

  // ── The walks and the trailers' pads: real gravel (a texture of separate small stones), laid on the level ground ──
  const gravelMap = dirtTexture('gravel');
  const gravelMaterial = new THREE.MeshLambertMaterial(gravelMap ? { map: gravelMap } : { color: 0xb59a6c });
  gravelMaterial.polygonOffset = true;
  gravelMaterial.polygonOffsetFactor = -2;
  gravelMaterial.polygonOffsetUnits = -2;
  const layY = GROUND_Y + 0.012;
  for (const line of PARK_PATHS) {
    // A ribbon along the walk: two vertices per point, the texture laid in metres (u across, v along).
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    let along = 0;
    line.forEach(([x, z], i) => {
      const [ax, az] = line[Math.max(0, i - 1)];
      const [bx, bz] = line[Math.min(line.length - 1, i + 1)];
      const len = Math.hypot(bx - ax, bz - az) || 1;
      const nx = -(bz - az) / len;
      const nz = (bx - ax) / len;
      if (i > 0) along += Math.hypot(x - line[i - 1][0], z - line[i - 1][1]);
      positions.push(x - nx * PATH_HALF, layY, z - nz * PATH_HALF, x + nx * PATH_HALF, layY, z + nz * PATH_HALF);
      uvs.push(0, along / 3, (2 * PATH_HALF) / 3, along / 3); // the texture's tile is 3 m
      if (i > 0) indices.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i - 1, 2 * i + 1, 2 * i);
    });
    const ribbon = new THREE.BufferGeometry();
    ribbon.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    ribbon.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    ribbon.setIndex(indices);
    ribbon.computeVertexNormals();
    // Triangles wind either way along a bend: make every normal point up.
    const normals = ribbon.attributes.normal;
    for (let i = 0; i < normals.count; i++) normals.setXYZ(i, 0, 1, 0);
    const walk = new THREE.Mesh(ribbon, gravelMaterial);
    walk.material = gravelMaterial.clone();
    (walk.material as THREE.MeshLambertMaterial).side = THREE.DoubleSide;
    walk.userData.path = true;
    g.add(walk);
  }
  for (const disc of [{ x: PARK_PLAZA.x, z: PARK_PLAZA.z, r: PARK_PLAZA.r }, ...PARK_PADS]) {
    const geometry = new THREE.CircleGeometry(disc.r, 48);
    geometry.rotateX(-Math.PI / 2);
    const uv = geometry.attributes.uv;
    const pos = geometry.attributes.position;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (pos.getX(i) + disc.x) / 3, (pos.getZ(i) + disc.z) / 3);
    const pad = new THREE.Mesh(geometry, gravelMaterial);
    pad.position.set(disc.x, layY + 0.002, disc.z);
    pad.userData.path = true;
    g.add(pad);
  }

  // A small kerb along both sides of every walk and round the plaza (a low stone edging: the lawn is a little higher than the walk).
  {
    const pieces: THREE.BufferGeometry[] = [];
    const kerb = (x: number, z: number, len: number, angle: number) => {
      const box = new THREE.BoxGeometry(0.13, 0.08, len);
      box.rotateY(angle);
      box.translate(x, GROUND_Y + 0.03, z);
      pieces.push(box.toNonIndexed());
    };
    const distanceToOthers = (x: number, z: number, own: number) => {
      let best = Infinity;
      PARK_PATHS.forEach((line, k) => {
        if (k === own) return;
        for (let i = 1; i < line.length; i++) {
          const [ax, az] = line[i - 1];
          const [bx, bz] = line[i];
          const vx = bx - ax;
          const vz = bz - az;
          const t = Math.min(1, Math.max(0, ((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz)));
          best = Math.min(best, Math.hypot(x - (ax + vx * t), z - (az + vz * t)));
        }
      });
      return best;
    };
    PARK_PATHS.forEach((line, k) => {
      for (let i = 1; i < line.length; i++) {
        const [ax, az] = line[i - 1];
        const [bx, bz] = line[i];
        const len = Math.hypot(bx - ax, bz - az);
        const nx = -(bz - az) / len;
        const nz = (bx - ax) / len;
        const angle = Math.atan2(bx - ax, bz - az);
        for (const side of [-1, 1]) {
          const x = (ax + bx) / 2 + nx * side * (PATH_HALF + 0.065);
          const z = (az + bz) / 2 + nz * side * (PATH_HALF + 0.065);
          if (Math.hypot(x - PARK_PLAZA.x, z - PARK_PLAZA.z) < PARK_PLAZA.r + 0.4) continue;
          if (PARK_PADS.some((pad) => Math.hypot(x - pad.x, z - pad.z) < pad.r + 0.4)) continue;
          if (distanceToOthers(x, z, k) < PATH_HALF + 0.1) continue; // where two walks cross there is no kerb
          kerb(x, z, len + 0.04, angle);
        }
      }
    });
    for (let i = 0; i < 40; i++) {
      const a = ((i + 0.5) / 40) * Math.PI * 2;
      const r = PARK_PLAZA.r + 0.065;
      const x = PARK_PLAZA.x + Math.cos(a) * r;
      const z = PARK_PLAZA.z + Math.sin(a) * r;
      if (PARK_PATHS.some((line) => line.some(([lx, lz]) => Math.hypot(lx - x, lz - z) < PATH_HALF + 0.3))) continue; // a walk runs into the plaza here
      kerb(x, z, (2 * Math.PI * r) / 40 + 0.03, -a);
    }
    const merged = mergeGeometries(pieces.map((p2) => (p2.deleteAttribute('uv'), p2)));
    if (merged) {
      const kerbs = new THREE.Mesh(merged, new THREE.MeshLambertMaterial({ color: 0xaeaca6, flatShading: true }));
      kerbs.userData.path = true;
      g.add(kerbs);
    }
  }

  // ── Small things that make it a park: rocks, tufts, flowers ──
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const sc = new THREE.Vector3();
  const at = new THREE.Vector3();
  const colour = new THREE.Color();
  const nearTruck = (x: number, z: number) => x > -12 && x < 5 && z > -19 && z < 4; // the truck, the car, the queue and the seats (boulders keep out)
  // Grass and flowers grow right up to the truck (2 Dec 2026: the ground by the truck was bare); only the truck, the car and the queue's way are kept clear.
  const onTruckOrQueue = (x: number, z: number) => (x > -9.5 && x < 3.6 && z > -2.2 && z < 2.2) || distanceToQueuePath(x, z, 'park') < 1.5;
  const height = (x: number, z: number) => GROUND_Y + parkHeight(x, z);

  // Rocks (grey only, never in rows): a handful of boulders with small stones round them, little groups of stones
  // beside the walks, and single stones lying about.
  const rockPalette = [0xb4b7ba, 0x9fa2a6, 0xc4c6c8, 0x8c8f93].map((hex) => new THREE.Color(hex));
  const rocks: { x: number; z: number; s: number; flat: number }[] = [];
  const group = (x: number, z: number, n: number, spread: number, big: number) => {
    for (let j = 0; j < n; j++) rocks.push({ x: x + (rand() - 0.5) * spread, z: z + (rand() - 0.5) * spread, s: big * (0.35 + rand() * 0.65), flat: 0.55 + rand() * 0.2 });
  };
  for (let k = 0; k < 12; k++) {
    // A boulder out on the lawn, with a few small stones round it.
    let x = 0;
    let z = 0;
    let tries = 0;
    do {
      x = (rand() - 0.5) * 80;
      z = 4 - rand() * 62;
      tries++;
    } while ((nearTruck(x, z) || !clearOfPaths(x, z, 1.4)) && tries < 40);
    if (tries >= 40) continue;
    rocks.push({ x, z, s: 0.45 + rand() * 0.4, flat: 0.7 });
    group(x, z, 3, 2.2, 0.2);
  }
  for (let k = 0; k < 22; k++) {
    // A small group beside a walk (at a random place along it, a random distance off), or a lone stone.
    const line = PARK_PATHS[Math.floor(rand() * PARK_PATHS.length)];
    const i = 1 + Math.floor(rand() * (line.length - 1));
    const [ax, az] = line[i - 1];
    const [bx, bz] = line[i];
    const len = Math.hypot(bx - ax, bz - az) || 1;
    const off = (rand() < 0.5 ? -1 : 1) * (PATH_HALF + 0.5 + rand() * 2.5);
    const x = ax - ((bz - az) / len) * off;
    const z = az + ((bx - ax) / len) * off;
    if (nearTruck(x, z) || !clearOfPaths(x, z, 0.3)) continue;
    group(x, z, rand() < 0.35 ? 1 : 2 + Math.floor(rand() * 3), 0.9, 0.22);
  }
  for (let k = 0; k < 60; k++) {
    const x = (rand() - 0.5) * 90;
    const z = 6 - rand() * 66;
    if (nearTruck(x, z) || !clearOfPaths(x, z, 0.3)) continue;
    rocks.push({ x, z, s: 0.08 + rand() * 0.1, flat: 0.6 });
  }
  const rockMesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshLambertMaterial(), rocks.length);
  rocks.forEach((r, i) => {
    q.setFromEuler(new THREE.Euler(rand() * 0.4, rand() * Math.PI * 2, rand() * 0.4));
    sc.set(r.s * (1 + rand() * 0.3), r.s * r.flat, r.s * (1 + rand() * 0.3));
    m.compose(at.set(r.x, height(r.x, r.z) + r.s * 0.25, r.z), q, sc);
    rockMesh.setMatrixAt(i, m);
    rockMesh.setColorAt(i, colour.copy(rockPalette[Math.floor(rand() * rockPalette.length)]).multiplyScalar(0.85 + rand() * 0.25));
  });
  rockMesh.frustumCulled = false;
  g.add(rockMesh);
  // Pebbles on the walks themselves.
  const pebbleCount = 260;
  const pebbles = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshLambertMaterial(), pebbleCount);
  let placedPebbles = 0;
  for (let tries = 0; tries < 3000 && placedPebbles < pebbleCount; tries++) {
    const x = (rand() - 0.5) * 90;
    const z = 6 - rand() * 66;
    if (distanceToPaths(x, z) > PATH_HALF - 0.15 || nearTruck(x, z)) continue;
    sc.setScalar(0.03 + rand() * 0.04);
    sc.y *= 0.6;
    m.compose(at.set(x, GROUND_Y + 0.012, z), q.setFromEuler(new THREE.Euler(0, rand() * 6, 0)), sc);
    pebbles.setMatrixAt(placedPebbles, m);
    pebbles.setColorAt(placedPebbles, colour.copy(rockPalette[1 + Math.floor(rand() * 3)]).multiplyScalar(0.8 + rand() * 0.3));
    placedPebbles++;
  }
  pebbles.count = placedPebbles;
  pebbles.frustumCulled = false;
  g.add(pebbles);

  // Grass tufts: bigger, many, and in a few sizes (a leaning bunch of blades), none on the walks or near the truck.
  const blade = (tiltX: number, tiltZ: number, h = 0.42) => {
    const cone = new THREE.ConeGeometry(0.05, h, 4).translate(0, h / 2, 0);
    cone.rotateX(tiltX);
    cone.rotateZ(tiltZ);
    return cone;
  };
  const tuft = mergeGeometries([blade(0, 0, 0.5), blade(0.35, 0.2), blade(-0.3, -0.35), blade(0.25, -0.5, 0.36), blade(-0.4, 0.3, 0.38)]);
  const tuftCount = 1700;
  const tufts = new THREE.InstancedMesh(tuft, new THREE.MeshLambertMaterial(), tuftCount);
  let placed = 0;
  for (let tries = 0; tries < 9000 && placed < tuftCount; tries++) {
    const x = (rand() - 0.5) * 96;
    const z = 8 - rand() * 76;
    if (onTruckOrQueue(x, z) || distanceToPaths(x, z) < PATH_HALF + 0.5 || (z > 5 && z < 10.5)) continue; // none on a walk or on the footpath behind the truck
    q.setFromAxisAngle(up, rand() * Math.PI * 2);
    sc.setScalar(0.9 + rand() * 1.4);
    m.compose(at.set(x, height(x, z) - 0.02, z), q, sc);
    tufts.setMatrixAt(placed, m);
    tufts.setColorAt(placed, colour.set(rand() < 0.5 ? RISO.grassDark : RISO.grass).lerp(new THREE.Color(RISO.mustard), rand() < 0.1 ? 0.4 : 0).multiplyScalar(0.9 + rand() * 0.3));
    placed++;
  }
  tufts.count = placed;
  tufts.frustumCulled = false;
  g.add(tufts);

  // Flowers: clusters of little blooms on thin stems.
  const stem = new THREE.ConeGeometry(0.012, 0.36, 4).translate(0, 0.18, 0).toNonIndexed(); // the bloom has no index, so neither may the stem
  const head = new THREE.IcosahedronGeometry(0.065, 0).scale(1, 0.7, 1).translate(0, 0.38, 0);
  const flower = mergeGeometries([stem, head]);
  const flowerColours = [RISO.red, RISO.pink, RISO.mustard, RISO.white, RISO.lilac].map((hex) => new THREE.Color(hex));
  const flowerCount = 220;
  const flowers = new THREE.InstancedMesh(flower, new THREE.MeshLambertMaterial(), flowerCount);
  let bloom = 0;
  for (let k = 0; k < 34 && bloom < flowerCount; k++) {
    const cx = (rand() - 0.5) * 80;
    const cz = 4 - rand() * 62;
    if (onTruckOrQueue(cx, cz) || !clearOfPaths(cx, cz, 1.5)) continue;
    const tone = flowerColours[Math.floor(rand() * flowerColours.length)];
    for (let j = 0; j < 7 && bloom < flowerCount; j++) {
      const x = cx + (rand() - 0.5) * 2.4;
      const z = cz + (rand() - 0.5) * 2.4;
      if (!clearOfPaths(x, z, 0.1)) continue;
      sc.setScalar(0.8 + rand() * 0.7);
      m.compose(at.set(x, height(x, z) - 0.02, z), q.setFromAxisAngle(up, rand() * 6), sc);
      flowers.setMatrixAt(bloom, m);
      flowers.setColorAt(bloom, colour.copy(tone).lerp(flowerColours[Math.floor(rand() * flowerColours.length)], rand() < 0.2 ? 0.6 : 0));
      bloom++;
    }
  }
  flowers.count = bloom;
  flowers.frustumCulled = false;
  g.add(flowers);

  // Butterflies drifting in loops over the grass; they stay in when it rains.
  const butterflyColours: [Ink, Ink][] = [['mustard', 'red'], ['tealLight', 'white'], ['white', 'mustard'], ['pink', 'lilac']];
  for (let k = 0; k < 8; k++) {
    const [ink, patch] = butterflyColours[k % butterflyColours.length];
    const { root: body, left, right } = butterflyModel(ink, patch);
    const cx = -12 + rand() * 30;
    const cz = -6 - rand() * 26;
    const radius = 1.6 + rand() * 2.6;
    const phase = rand() * 6.28;
    const speed = 0.35 + rand() * 0.3;
    g.add(body);
    animations.push((time, rain) => {
      body.visible = rain < 0.2;
      const a = phase + time * speed;
      const x = cx + Math.cos(a) * radius;
      const z = cz + Math.sin(a * 1.3) * radius * 0.7;
      body.position.set(x, GROUND_Y + parkHeight(x, z) + 1.0 + Math.sin(a * 2.1) * 0.35, z);
      body.rotation.y = -a * 1.1 + Math.PI / 2;
      body.rotation.z = Math.sin(time * 1.7 + phase) * 0.18; // lurching a little as it flutters
      const flap = Math.sin(time * 13 + phase) * 1.0;
      left.rotation.x = flap;
      right.rotation.x = -flap;
    });
  }
  return rocks;
}

/** Does the straight run between two lamps pass over the truck or its car (with a margin for the sagging wire and the roof's fittings)? */
export function crossesTruck(a: { x: number; z: number }, b: { x: number; z: number }): boolean {
  for (let k = 0; k <= 24; k++) {
    const x = a.x + ((b.x - a.x) * k) / 24;
    const z = a.z + ((b.z - a.z) * k) / 24;
    for (const r of [TRUCK_BLOCK, CAR_BLOCK]) if (x > r.minX - 0.8 && x < r.maxX + 0.8 && z > r.minZ - 0.8 && z < r.maxZ + 0.8) return true;
  }
  return false;
}

/** Lamps strung together: each lamp joins the run of its left neighbour when they are at most `reach` apart; a lone lamp has no string. */
export function lampRuns<T extends { x: number; z: number }>(lamps: readonly T[], reach = 12, blocked: (a: T, b: T) => boolean = () => false): T[][] {
  const sorted = [...lamps].sort((a, b) => a.x - b.x);
  const runs: T[][] = [];
  for (const lamp of sorted) {
    const run = runs[runs.length - 1];
    const last = run?.[run.length - 1];
    // A string never runs through the truck or its car (owner, 8 Dec 2026: the lights went through the roof into the cabin).
    if (run && last && Math.hypot(lamp.x - last.x, lamp.z - last.z) <= reach && !blocked(last, lamp)) run.push(lamp);
    else runs.push([lamp]);
  }
  return runs.filter((r) => r.length > 1);
}

function stringLights(g: THREE.Group, points: THREE.Vector3[]): void {
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    rope(g, sag(a, b, 0.6));
    for (let k = 1; k < 12; k++) {
      const t = k / 12;
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 4), k % 2 ? lampMaterials.mustard : lampMaterials.red);
      bulb.position.lerpVectors(a, b, t);
      bulb.position.y -= Math.sin(t * Math.PI) * 0.6;
      g.add(bulb);
    }
  }
}

/** The skaters' lanes: along x at depth z, between `from` and `to`. */
export const SKATE_LANES = [
  { z: -18.6, from: -2, to: 10, speed: 0.35, kind: 'runner', seed: 101, deck: 'red' },
  { z: -23.2, from: -16, to: 6, speed: 0.27, kind: 'student', seed: 202, deck: 'teal' },
  { z: -17.6, from: 18, to: 27, speed: 0.42, kind: 'painter', seed: 303, deck: 'mustard' },
] as const;

function skatepark(g: THREE.Group, animations: Animate[], rand: () => number): void {
  ground(g, 'grassDark', -40, 160, 'lawn');
  // The yard: grey concrete near the truck, dark asphalt in the overpass's shadow (no paint
  // on the ground: the owner found the stripes and the ring confusing).
  // Real surfaces (O8): poured concrete slabs with sawn joints and wax streaks, and asphalt under the overpass.
  slab(g, 'concrete', -30, -26, 30, 6, 0.012, 6, 0x9a9a96);
  slab(g, 'asphalt', -30, -23, 30, -13.5, 0.024, 4, 0x45474b).userData.yard = true; // the skaters' asphalt under the overpass, not a street

  // Painted ends on the ramps' decks and coping colours come from the props; here, the
  // street details: traffic cones, a crate stage, a vending machine, a boombox, planters,
  // a graffiti-covered shipping container, benches and pennants along the fence.
  const cone = (x: number, z: number) => {
    shape(g, new THREE.ConeGeometry(0.2, 0.55, 8), 'red', x, GROUND_Y + 0.3, z);
    block(g, 'white', [x - 0.14, GROUND_Y + 0.25, z - 0.14, x + 0.14, GROUND_Y + 0.33, z + 0.14]).scale.set(0.85, 1, 0.85);
    block(g, 'red', [x - 0.25, GROUND_Y, z - 0.25, x + 0.25, GROUND_Y + 0.04, z + 0.25]);
  };
  for (const [x, z] of [
    [9.5, -9.8],
    [11, -10.6],
    [12.4, -9.6],
    [-11, -10.5],
  ] as const) {
    cone(x, z);
  }
  // The container, covered in paint.
  block(g, 'tealDark', [10, GROUND_Y, -22.5, 16, GROUND_Y + 2.6, -20]);
  for (let i = 0; i < 9; i++) block(g, 'teal', [10.2 + i * 0.66, GROUND_Y + 0.1, -20.01, 10.45 + i * 0.66, GROUND_Y + 2.5, -19.98]);
  // Each tag a few millimetres further out than the last, so overlapping paint never flickers.
  for (const [i, [x, y, w, h, ink]] of (
    [
      [10.6, 0.5, 2.2, 1.0, 'mustard'],
      [12.4, 1.1, 1.8, 0.9, 'pink'],
      [14.1, 0.4, 1.4, 1.45, 'red'],
    ] as const
  ).entries()) {
    block(g, ink, [x, GROUND_Y + y, -19.97 + i * 0.006, x + w, GROUND_Y + y + h, -19.95 + i * 0.006]);
  }
  // A vending machine glowing by the fence, and a boombox on a crate stage.
  block(g, 'red', [-14.5, GROUND_Y, -20.5, -13.4, GROUND_Y + 2.0, -19.8]);
  block(g, 'tealLight', [-14.3, GROUND_Y + 0.8, -19.81, -13.6, GROUND_Y + 1.8, -19.79]);
  block(g, 'ink', [-14.3, GROUND_Y + 0.25, -19.81, -13.6, GROUND_Y + 0.55, -19.79]);
  block(g, 'wood', [-12.5, GROUND_Y, -20.5, -9.5, GROUND_Y + 0.5, -19]);
  block(g, 'woodDark', [-12.5, GROUND_Y + 0.5, -20.5, -9.5, GROUND_Y + 0.54, -19]);
  block(g, 'ink', [-11.4, GROUND_Y + 0.54, -19.9, -10.4, GROUND_Y + 1.0, -19.6]);
  for (const x of [-11.15, -10.65]) {
    const speaker = shape(g, new THREE.CylinderGeometry(0.15, 0.15, 0.02, 10), 'mustard', x, GROUND_Y + 0.77, -19.59);
    speaker.rotation.x = Math.PI / 2;
  }
  for (const x of [-12, 13, 16]) {
    const b = new THREE.Group();
    b.position.set(x, GROUND_Y, -3.2);
    bench(b);
    b.rotation.y = x < 0 ? 0.4 : -0.3;
    g.add(b);
  }
  for (const [x, z] of [
    [-12.5, -6.5],
    [14.5, -5],
  ] as const) {
    const p = new THREE.Group();
    p.position.set(x, GROUND_Y, z);
    planter(p);
    g.add(p);
  }
  const pennants: Ink[] = ['red', 'mustard', 'teal', 'pink', 'white'];
  for (let i = 0; i < 4; i++) {
    const a = new THREE.Vector3(-24 + i * 12, GROUND_Y + 2.2, -25.55);
    const b = new THREE.Vector3(-12 + i * 12, GROUND_Y + 2.2, -25.55);
    rope(g, sag(a, b, 0.5));
    for (let k = 1; k < 16; k++) {
      const t = k / 16;
      const flag = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.26, 3), mat(pennants[(k + i) % pennants.length]));
      flag.position.lerpVectors(a, b, t);
      flag.position.y -= Math.sin(t * Math.PI) * 0.5 + 0.14;
      flag.rotation.x = Math.PI;
      g.add(flag);
    }
  }
  // The overpass: a deck across the sky with a railing, held by the pillars (props) and more
  // further out; cars drive across it.
  const deckY = GROUND_Y + 7;
  block(g, 'concrete', [-90, deckY, -22, 90, deckY + 0.9, -12]);
  block(g, 'paperShade', [-89.5, deckY - 0.3, -21.5, 89.5, deckY, -12.5]);
  block(g, 'inkSoft', [-90, deckY + 0.9, -12.2, 90, deckY + 1.6, -12]);
  block(g, 'mustard', [-89.8, deckY + 0.5, -12.02, 89.8, deckY + 0.6, -11.98]);
  for (const x of [-30, -20, 20, 30]) {
    const p = new THREE.Group();
    p.position.set(x, GROUND_Y, -13);
    pillar(p, rand);
    g.add(p);
  }
  // Traffic on the overpass and on the service road: a few cars of four shapes, one pass about every 40 seconds a lane (traffic.ts).
  animations.push(driveAlong(g, [{ z: -15, dir: -1 }, { z: -18.5, dir: 1 }], seeded(5301), deckY + 0.9 - GROUND_Y, 88));
  animations.push(driveAlong(g, [{ z: 25.3, dir: 1 }, { z: 28.1, dir: -1 }], seeded(5302)));
  // A chain-link fence at the back and a graffiti wall.
  for (let x = -24; x <= 24; x += 2.5) block(g, 'inkSoft', [x - 0.04, GROUND_Y, -25.6, x + 0.04, GROUND_Y + 2.2, -25.5]);
  for (const y of [0.1, 1.1, 2.15]) block(g, 'inkSoft', [-24, GROUND_Y + y, -25.6, 24, GROUND_Y + y + 0.05, -25.55]);
  block(g, 'concrete', [-18, GROUND_Y, -27, 18, GROUND_Y + 3.2, -26.6]);
  const inks: Ink[] = ['red', 'mustard', 'teal', 'pink', 'lilac', 'tealDark'];
  for (let i = 0; i < 14; i++) {
    const x = -17 + i * 2.5 + rand();
    const y = 0.3 + rand() * 1.6;
    block(g, inks[Math.floor(rand() * inks.length)], [x, GROUND_Y + y, -26.61, x + 1 + rand() * 1.5, GROUND_Y + y + 0.4 + rand() * 0.8, -26.58]);
  }
  // The yard is fenced and flanked: chain-link along both ends and the far side, warehouses beyond.
  const fences = new Batch();
  fenceRun(fences, -30, -26, -30, 6);
  fenceRun(fences, 30, -26, 30, 6);
  fenceRun(fences, -30, -26, 30, -26);
  fences.flush(g);
  // The overpass (z −22 … −12, 7 m up) runs on past the fence between the two nearer warehouses: no building stands under it.
  warehouseRow(g, new THREE.Vector3(-40, 0, 9), [14], ['concrete'], ['red', 'teal', 'mustard'], 151, Math.PI / 2);
  warehouseRow(g, new THREE.Vector3(-40, 0, -26), [12, 12], ['inkSoft', 'lilac'], ['teal', 'mustard', 'red'], 152, Math.PI / 2);
  warehouseRow(g, new THREE.Vector3(40, 0, -5), [14, 12], ['inkSoft', 'concrete'], ['teal', 'mustard', 'red'], 157, -Math.PI / 2);
  warehouseRow(g, new THREE.Vector3(36, 0, -36), [18, 14, 18, 14, 18], ['concrete', 'inkSoft', 'lilac', 'tealLight'], ['red', 'teal', 'mustard'], 163, 0);
  skyline(g, -60);
  // Skaters rolling back and forth, each on a lane that stays clear of every ramp, pillar and walker (skateLanes.test.ts).
  for (const lane of SKATE_LANES) {
    const skater = buildCustomer(lane.kind, lane.seed);
    // The rider stands side-on to the way the board runs, as on a real board, with the knees bent a little.
    const pivot = new THREE.Group();
    const board = new THREE.Group();
    block(board, lane.deck, [-0.45, 0.08, -0.12, 0.45, 0.11, 0.12]);
    for (const x of [-0.3, 0.3]) block(board, 'ink', [x - 0.05, 0, -0.13, x + 0.05, 0.08, 0.13]);
    skater.root.rotation.y = Math.PI / 2;
    skater.root.position.y = 0.11;
    skater.root.scale.multiplyScalar(0.96);
    pivot.add(board, skater.root);
    g.add(pivot);
    const phase = lane.seed;
    animations.push((time) => {
      const w = time * lane.speed + phase;
      const t = (Math.sin(w) + 1) / 2;
      const forward = Math.cos(w) > 0;
      pivot.position.set(lane.from + t * (lane.to - lane.from), GROUND_Y, lane.z);
      pivot.rotation.y = forward ? 0 : Math.PI; // the board's long side runs along x
      skater.arms[0].rotation.z = 0.35;
      skater.arms[1].rotation.z = -0.35;
      skater.root.position.y = 0.11 - 0.03 - Math.sin(time * 2 + phase) * 0.015; // a gentle crouch
      skater.root.rotation.x = 0.06;
    });
  }
}

function school(g: THREE.Group, animations: Animate[], rand: () => number): void {
  animations.push(driveAlong(g, [{ z: 16.1, dir: 1 }, { z: 18.9, dir: -1 }], seeded(5303))); // the street behind the school yard
  ground(g, 'grass', -40, 160, 'lawn');
  // The yard: asphalt with a basketball court painted on it.
  slab(g, 'asphalt', -14, -20, 16, 2, 0.012, 4, 0x45474b).userData.yard = true; // the school yard, not a road
  slab(g, 'court', 0, -16, 8, -6.5, 0.024, 4, 0x2c6678);
  for (const [x1, z1, x2, z2] of [
    [0, -16, 8, -15.9],
    [0, -6.6, 8, -6.5],
    [0, -16, 0.1, -6.5],
    [7.9, -16, 8, -6.5],
    [0, -11.3, 8, -11.2],
  ] as const) {
    patch(g, 'white', x1, z1, x2, z2, 0.04);
  }
  // A basketball bouncing under the far hoop.
  const ball = shape(g, new THREE.IcosahedronGeometry(0.13, 1), 'mustardDark', 4, GROUND_Y + 0.13, -12.8);
  animations.push((time) => {
    ball.position.y = GROUND_Y + 0.13 + Math.abs(Math.sin(time * 3.2)) * 1.1;
  });
  // The fence and the school: two floors of classrooms, a red roof, a clock and a door.
  // The fence, with an open gate in front of the school's door (customers come through it).
  for (let x = -14; x <= 16; x += 2) if (x < -2 || x > 1) block(g, 'tealDark', [x - 0.04, GROUND_Y, -20.1, x + 0.04, GROUND_Y + 1.8, -20]);
  for (const x of [-2.2, 1.2]) block(g, 'mustard', [x - 0.08, GROUND_Y, -20.14, x + 0.08, GROUND_Y + 2.1, -19.96]);
  block(g, 'tealDark', [-14, GROUND_Y + 1.75, -20.1, -2.3, GROUND_Y + 1.82, -20]);
  block(g, 'tealDark', [1.3, GROUND_Y + 1.75, -20.1, 16, GROUND_Y + 1.82, -20]);
  const schoolBlock = new Batch();
  schoolBuilding(schoolBlock);
  playground(schoolBlock, -22, -9);
  goal(schoolBlock, 26, -10, 'x');
  schoolBlock.box('white', 24.4, GROUND_Y + 0.02, -18, 24.5, GROUND_Y + 0.03, 0);
  schoolBlock.flush(g);
  // The neighbourhood each side of the grounds (houses facing in) so scrolling left or right is never empty.
  shophouseRow(g, Math.PI / 2, new THREE.Vector3(-42, 0, 8), [7, 8, 7, 8], 131, false);
  shophouseRow(g, -Math.PI / 2, new THREE.Vector3(44, 0, -16), [7, 8, 7, 8], 137, false);
  // A row of trees down each side and the city behind.
  for (const x of [-24, -20.5, -17, 19, 22.5, 26, 30]) {
    const t = new THREE.Group();
    t.position.set(x + rand(), GROUND_Y, -21.5 + rand() * 2);
    tree(t, 0.9 + rand() * 0.8, x * 3.1);
    g.add(t);
  }
  // Bushes along the fence, and flowers in a bed by the door.
  for (let x = -13; x <= 15; x += 2.5 + rand() * 2) {
    if (x > -3.5 && x < 2.5) continue; // keep the gate clear
    const b = new THREE.Group();
    b.position.set(x, GROUND_Y, -20.6);
    bush(b, 0.6 + rand() * 0.5);
    g.add(b);
  }
  skyline(g, -62);
}

function harbour(g: THREE.Group, animations: Animate[], rand: () => number): void {
  // The sea all around, the pier's boards where the truck stands, and its edge.
  const SEA = SEA_Y;
  ground(g, 'teal', -40, 400).position.y = SEA;
  block(g, 'wood', [-PIER_X, SEA, -14.2, PIER_X, GROUND_Y, 8]);
  // Real decking (O12): boards with grain, butt joints, nails and weathering, instead of lines on a plain plate.
  slab(g, 'planks', -PIER_X, -14.2, PIER_X, 8, 0.012, 1.8, 0xb98456);
  block(g, 'woodDark', [-PIER_X, SEA - 0.3, -14.5, PIER_X, GROUND_Y + 0.12, -14.2]);
  for (let x = -PIER_X + 1; x < PIER_X; x += 3) shape(g, new THREE.CylinderGeometry(0.2, 0.2, 3.6, 6), 'woodDark', x, GROUND_Y - 1.4, -14.5);
  // Waves: pale stripes that drift.
  const waves: THREE.Mesh[] = [];
  for (let i = 0; i < 14; i++) {
    const wave = block(g, 'tealLight', [-1.5, GROUND_Y + 0.01, -0.05, 1.5, GROUND_Y + 0.02, 0.05]);
    wave.position.set(-60 + rand() * 120, SEA + 0.01, -18 - rand() * 60);
    waves.push(wave);
  }
  // Boats bobbing, at real size (owner, 9 Dec 2026): a fishing boat is about 11 m long and 4.5 m wide, a sailboat's mast stands 13 m high.
  // Each lies along a jetty or in the open bay, none touching another or the jetty.
  const BOAT = 2.6;
  const boats: { root: THREE.Group; phase: number }[] = [];
  const boat = (x: number, z: number, hull: Ink, sail: boolean, yaw = Math.PI / 2) => {
    const root = new THREE.Group();
    block(root, hull, [-2, -0.4, -0.8, 2, 0.5, 0.8]);
    // The white band stops just under the deck, so its top never shares the deck's plane.
    block(root, 'white', [-2.05, 0.3, -0.82, 2.05, 0.47, 0.82]);
    const bow = new THREE.Mesh(new THREE.ConeGeometry(0.8, 1.2, 4), mat(hull));
    bow.rotation.z = -Math.PI / 2;
    bow.rotation.x = Math.PI / 4;
    bow.position.set(2.55, 0.05, 0);
    root.add(bow);
    if (sail) {
      block(root, 'ink', [-0.05, 0.5, -0.05, 0.05, 5, 0.05]);
      const sailShape = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(0, 4.2), new THREE.Vector2(2.4, 0)]);
      const s = new THREE.Mesh(new THREE.ShapeGeometry(sailShape), mat('white'));
      (s.material as THREE.Material).side = THREE.DoubleSide;
      s.position.set(0.1, 0.7, 0);
      root.add(s);
    } else {
      block(root, 'white', [-1.2, 0.5, -0.6, 0.2, 1.5, 0.6]);
      block(root, 'tealLight', [-1.21, 1.0, -0.5, 0.21, 1.3, 0.5]);
      block(root, 'red', [-1.3, 1.5, -0.7, 0.3, 1.6, 0.7]);
    }
    root.scale.setScalar(BOAT);
    root.position.set(x, SEA, z);
    root.rotation.y = yaw;
    g.add(root);
    boats.push({ root, phase: rand() * 6 });
  };
  // Beside the two jetties (a boat's side 0.3 m off the planks) and in the bay.
  boat(-28.6, -26, 'tealDark', false);
  boat(-20.9, -28, 'red', true);
  boat(20.9, -24, 'mustard', false);
  boat(28.6, -27, 'teal', true);
  boat(-8, -31, 'mustard', false, Math.PI / 2 + 0.15);
  boat(6, -28, 'white', true, Math.PI / 2 - 0.12);
  boat(-1, -50, 'redDark', false, Math.PI / 2 - 0.2);
  boat(-14, -46, 'teal', true, Math.PI / 2 + 0.3);
  // A lighthouse on its own rocks, 24 m tall.
  const lh = new THREE.Group();
  lh.scale.setScalar(1.5);
  lh.position.set(-44, -GROUND_Y * 0.5, -50);
  g.add(lh);
  for (const [dx, dz, rr] of [
    [0, 0, 3.2],
    [2.2, 1.4, 1.8],
    [-2, 1.8, 1.5],
  ] as const) {
    shape(lh, new THREE.DodecahedronGeometry(rr, 0), 'concrete', dx, SEA + rr * 0.35, dz).scale.y = 0.55;
  }
  shape(lh, new THREE.CylinderGeometry(1.2, 1.8, 2, 8), 'concrete', 0, GROUND_Y + 1, 0);
  for (let i = 0; i < 5; i++) shape(lh, new THREE.CylinderGeometry(1.2 - i * 0.08, 1.28 - i * 0.08, 2.4, 10), i % 2 ? 'red' : 'white', 0, GROUND_Y + 3.2 + i * 2.4, 0);
  shape(lh, new THREE.CylinderGeometry(0.7, 0.7, 1.2, 8), lampMaterials.mustard, 0, GROUND_Y + 15.6, 0);
  shape(lh, new THREE.ConeGeometry(1, 1, 8), 'red', 0, GROUND_Y + 16.7, 0);

  // The container terminal across the water, at real size: a quay 4 m above the sea, a yard of stacked 40-foot containers
  // (12 m long, 2.4 m wide, 2.6 m high), two gantry cranes 38 m high on rails, and a container ship, 130 m long, moored along it.
  const quay = { x1: 14, x2: 190, z1: -124, z2: -70 };
  const QUAY_TOP = SEA + 4.2;
  block(g, 'concrete', [quay.x1, SEA - 0.5, quay.z1, quay.x2, QUAY_TOP, quay.z2]);
  slab(g, 'concrete', quay.x1 + 0.02, quay.z1 + 0.02, quay.x2 - 0.02, quay.z2 - 0.02, QUAY_TOP - GROUND_Y + 0.004, 6, 0x8d9094);
  block(g, 'mustard', [quay.x1, QUAY_TOP, quay.z2 - 0.3, quay.x2, QUAY_TOP + 0.02, quay.z2 - 0.2]);
  for (let x = quay.x1 + 1; x < quay.x2; x += 4) block(g, 'ink', [x, QUAY_TOP - 1.4, quay.z2, x + 0.5, QUAY_TOP - 0.1, quay.z2 + 0.15]); // fenders
  const containerInks: Ink[] = ['red', 'teal', 'mustard', 'tealDark', 'redDark', 'lilac', 'white'];
  const yard = new Batch();
  // The yard: rows of stacks, two to four high, with an aisle between every two rows.
  for (let row = 0; row < 6; row++) {
    for (let col = 0; col < 26; col++) {
      const height = 2 + Math.floor(rand() * 3);
      const ink = containerInks[Math.floor(rand() * containerInks.length)];
      for (let level = 0; level < height; level++) {
        const x = quay.x1 + 4 + col * 6.7;
        const z = quay.z1 + 4 + row * 2.75 + (row >= 2 ? 3 : 0) + (row >= 4 ? 3 : 0);
        yard.box(level % 2 ? containerInks[(col + level) % containerInks.length] : ink, x, QUAY_TOP + level * 2.62, z, x + 6.1, QUAY_TOP + level * 2.62 + 2.6, z + 2.44);
      }
    }
  }
  yard.flush(g);
  // Two gantry cranes: four legs on rails, a girder across the top, a boom reaching out over the ship, a trolley with a
  // container hanging from it.
  for (const x of [60, 120]) {
    for (const lz of [quay.z2 - 28, quay.z2 - 3]) {
      block(g, 'ink', [x - 1, QUAY_TOP, lz - 0.3, x + 14, QUAY_TOP + 0.15, lz + 0.3]); // rail
      for (const lx of [x, x + 11.8]) block(g, 'mustard', [lx, QUAY_TOP + 0.15, lz - 0.5, lx + 1, QUAY_TOP + 38, lz + 0.5]);
    }
    block(g, 'mustard', [x - 0.1, QUAY_TOP + 36, quay.z2 - 28.7, x + 12.9, QUAY_TOP + 38.1, quay.z2 - 2.3]); // portal girder
    block(g, 'mustardDark', [x + 5, QUAY_TOP + 36.4, quay.z2 - 34, x + 8, QUAY_TOP + 37.6, quay.z2 + 24]); // the boom, over the ship
    block(g, 'mustardDark', [x + 0.9, QUAY_TOP + 18, quay.z2 - 28.1, x + 11.9, QUAY_TOP + 19, quay.z2 - 26.9]); // cross brace
    block(g, 'white', [x + 4.6, QUAY_TOP + 33, quay.z2 + 3, x + 8.4, QUAY_TOP + 36.3, quay.z2 + 8]); // the trolley's cab
    block(g, 'ink', [x + 6.4, QUAY_TOP + 23, quay.z2 + 5, x + 6.6, QUAY_TOP + 33, quay.z2 + 5.2]); // hoist rope
    block(g, containerInks[(x / 60) % containerInks.length | 0], [x + 5.3, QUAY_TOP + 20.4, quay.z2 + 3.8, x + 11.4, QUAY_TOP + 23, quay.z2 + 6.24]); // the box it carries
  }
  // The ship: a dark hull with a red waterline, a bow, a white bridge and funnel at the stern, containers stacked on deck.
  const ship = new THREE.Group();
  const SHIP = { len: 130, half: 14, deck: 9 };
  block(ship, 'ink', [0, -8, -SHIP.half, SHIP.len, SHIP.deck, SHIP.half]);
  block(ship, 'red', [-0.02, -8, -SHIP.half - 0.02, SHIP.len + 0.02, -1.5, SHIP.half + 0.02]);
  const prow = new THREE.Mesh(new THREE.CylinderGeometry(SHIP.half, SHIP.half, 17, 3, 1, false, 0, Math.PI), mat('ink'));
  prow.rotation.y = Math.PI / 2;
  prow.position.set(SHIP.len, 0.5, 0);
  prow.scale.set(1, 1, 0.8);
  ship.add(prow);
  block(ship, 'white', [3, SHIP.deck, -12, 21, SHIP.deck + 21, 12]); // the bridge block
  for (let f = 0; f < 5; f++) block(ship, 'tealLight', [21.02, SHIP.deck + 3 + f * 3.6, -11, 21.05, SHIP.deck + 5.2 + f * 3.6, 11]);
  block(ship, 'white', [18, SHIP.deck + 21, -13, 22, SHIP.deck + 24, 13]); // the bridge wings
  block(ship, 'red', [7, SHIP.deck + 21, -3, 13, SHIP.deck + 29, 3]); // funnel
  block(ship, 'ink', [6.98, SHIP.deck + 27, -3.02, 13.02, SHIP.deck + 29.05, 3.02]);
  const deckBoxes = new Batch();
  for (let col = 0; col < 16; col++) {
    for (let row = 0; row < 10; row++) {
      const stack = 1 + Math.floor(rand() * 5);
      const ink = containerInks[Math.floor(rand() * containerInks.length)];
      for (let level = 0; level < stack; level++) {
        deckBoxes.box(level % 2 ? containerInks[(col + row + level) % containerInks.length] : ink, 26 + col * 6.25, SHIP.deck + level * 2.62, -12.4 + row * 2.5, 26 + col * 6.25 + 6.1, SHIP.deck + level * 2.62 + 2.6, -12.4 + row * 2.5 + 2.44);
      }
    }
  }
  deckBoxes.flush(ship);
  ship.position.set(quay.x1 + 30, SEA, quay.z2 + 14.5);
  g.add(ship);
  animations.push((time) => {
    ship.position.y = SEA + Math.sin(time * 0.5) * 0.06;
  });
  // On the pier, left: a harbour warehouse with a big door, a life ring post and a coil of rope.
  block(g, 'tealDark', [-29, GROUND_Y, -8, -17, GROUND_Y + 5, 3]);
  block(g, 'white', [-29.3, GROUND_Y + 5, -8.3, -16.7, GROUND_Y + 5.4, 3.3]);
  block(g, 'inkSoft', [-17.01, GROUND_Y, -6, -16.98, GROUND_Y + 3.8, -1]);
  for (let y = 0.4; y < 3.8; y += 0.5) block(g, 'ink', [-16.99, GROUND_Y + y, -5.95, -16.97, GROUND_Y + y + 0.05, -1.05]);
  block(g, 'white', [-17.01, GROUND_Y + 4.1, 0, -16.98, GROUND_Y + 4.7, 2.5]);
  block(g, 'woodDark', [-14, GROUND_Y, -10.5, -13.85, GROUND_Y + 1.6, -10.35]);
  const ring = shape(g, new THREE.TorusGeometry(0.32, 0.09, 6, 14), 'red', -13.92, GROUND_Y + 1.2, -10.25);
  void ring;
  shape(g, new THREE.TorusGeometry(0.4, 0.12, 6, 14), 'wood', -15.5, GROUND_Y + 0.12, -2).rotation.x = Math.PI / 2;
  // Right: a fish stall under an awning, crates of fish, and a small harbour office.
  const fishStall = new THREE.Group();
  fishStall.position.set(16, GROUND_Y, -3);
  fishStall.rotation.y = -0.4;
  stall(fishStall, 'teal', rand);
  g.add(fishStall);
  block(g, 'white', [20, GROUND_Y, -10, 26, GROUND_Y + 3.4, -5]);
  block(g, 'red', [19.8, GROUND_Y + 3.4, -10.2, 26.2, GROUND_Y + 3.8, -4.8]);
  block(g, 'tealLight', [21, GROUND_Y + 1.4, -5.01, 23, GROUND_Y + 2.6, -4.98]);
  block(g, 'woodDark', [23.8, GROUND_Y, -5.01, 25, GROUND_Y + 2.3, -4.98]);
  for (const [x, z] of [
    [13.5, -7.5],
    [14.6, -8.3],
    [18.6, 1.5],
  ] as const) {
    const c = new THREE.Group();
    c.position.set(x, GROUND_Y, z);
    c.rotation.y = rand();
    crates(c);
    g.add(c);
  }
  // Pier edge furniture, richest next to the truck: iron bollards with a rope coil, tyre fenders hung on the edge,
  // a ladder down to the water, lobster pots, a bin and a bench facing the sea.
  for (let x = -33; x < 36; x += 6) {
    const bx = x + 1.5;
    shape(g, new THREE.CylinderGeometry(0.17, 0.22, 0.55, 8), 'inkSoft', bx, GROUND_Y + 0.275, -13.7);
    shape(g, new THREE.CylinderGeometry(0.24, 0.24, 0.1, 8), 'inkSoft', bx, GROUND_Y + 0.6, -13.7);
    if (Math.abs(bx) < 14) shape(g, new THREE.TorusGeometry(0.3, 0.06, 5, 12), 'wood', bx, GROUND_Y + 0.07, -13.7).rotation.x = Math.PI / 2;
  }
  for (let x = -33; x < 36; x += 4.5) {
    const tyre = shape(g, new THREE.TorusGeometry(0.28, 0.1, 6, 12), 'ink', x, GROUND_Y - 0.45, -14.6);
    tyre.rotation.y = 0;
  }
  for (const dx of [-0.25, 0.25]) block(g, 'inkSoft', [3 + dx - 0.03, SEA_Y - 0.2, -14.58, 3 + dx + 0.03, GROUND_Y + 0.35, -14.5]);
  for (let k = 0; k < 8; k++) block(g, 'inkSoft', [2.75, SEA_Y + 0.1 + k * 0.22, -14.58, 3.25, SEA_Y + 0.14 + k * 0.22, -14.5]);
  for (const [px, pz] of [
    [-6, -11.2],
    [-5.1, -11.6],
    [-5.5, -10.4],
  ] as const) {
    const pot = new THREE.Group();
    block(pot, 'woodDark', [-0.35, 0, -0.25, 0.35, 0.5, 0.25]);
    block(pot, 'wood', [-0.3, 0.5, -0.2, 0.3, 0.54, 0.2]);
    pot.position.set(px, GROUND_Y, pz);
    pot.rotation.y = px * 0.7;
    g.add(pot);
  }
  const bin = new THREE.Group();
  shape(bin, new THREE.CylinderGeometry(0.32, 0.27, 0.9, 10), 'tealDark', 0, 0.45, 0);
  shape(bin, new THREE.CylinderGeometry(0.34, 0.34, 0.06, 10), 'inkSoft', 0, 0.93, 0);
  bin.position.set(8.5, GROUND_Y, -12.4);
  g.add(bin);
  const bench = new THREE.Group();
  block(bench, 'wood', [-0.9, 0.42, -0.25, 0.9, 0.48, 0.25]);
  block(bench, 'wood', [-0.9, 0.7, -0.27, 0.9, 0.95, -0.22]);
  for (const x of [-0.8, 0.8]) block(bench, 'inkSoft', [x - 0.04, 0, -0.22, x + 0.04, 0.42, 0.22]);
  bench.position.set(-9, GROUND_Y, -12.6);
  bench.rotation.y = Math.PI;
  g.add(bench);
  // A row of lamps along the pier's edge, on both sides.
  for (const x of [-26, -20, 16, 22, 28]) {
    const l = new THREE.Group();
    l.position.set(x, GROUND_Y, -13.6);
    lamp(l);
    g.add(l);
  }


  // ── A working harbour (O12): jetties with moored boats, nets and rods, a forklift, pallets, a jib crane, a far-shore village ──
  const hb = new Batch();
  const deckY = GROUND_Y;
  // A safety line along the pier edge.
  hb.box('mustard', -PIER_X, deckY + 0.014, -13.55, PIER_X, deckY + 0.02, -13.35);
  // Two jetties running out into the water, each on piles, with cleats, a lamp at the end and a lifebuoy.
  const jetty = (x1: number, x2: number, zEnd: number) => {
    hb.box('wood', x1, deckY - 0.3, zEnd, x2, deckY - 0.04, -14.0); // runs into the pier's body, so no face shares the fascia's plane
    dirtyBlock(g, 'planks', [x1, deckY - 0.05, zEnd, x2, deckY - 0.03, -14.0], 1.8, 0xb98456);
    for (let z = zEnd + 0.5; z < -15; z += 3) for (const x of [x1 + 0.05, x2 - 0.35]) hb.box('woodDark', x, SEA - 0.5, z, x + 0.3, deckY + 0.3, z + 0.3);
    for (let z = zEnd + 1.5; z < -15; z += 5) for (const x of [x1 + 0.1, x2 - 0.2]) {
      hb.box('inkSoft', x, deckY - 0.04, z, x + 0.1, deckY + 0.14, z + 0.3);
      hb.box('inkSoft', x - 0.08, deckY + 0.1, z + 0.05, x + 0.18, deckY + 0.16, z + 0.25);
    }
    const cx = (x1 + x2) / 2;
    hb.box('ink', cx - 0.05, deckY - 0.04, zEnd + 0.4, cx + 0.05, deckY + 3.1, zEnd + 0.5);
    hb.box('mustard', cx - 0.14, deckY + 2.9, zEnd + 0.3, cx + 0.14, deckY + 3.2, zEnd + 0.6);
    hb.box('red', x2 - 0.18, deckY + 0.6, zEnd + 1.2, x2 - 0.08, deckY + 1.2, zEnd + 1.7); // lifebuoy post
  };
  jetty(-26, -23.5, -36);
  jetty(23.5, 26, -32);
  // Left of the truck: a net drying on a frame, a rod rack, fish boxes on ice, coiled rope, a lobster-pot stack.
  hb.box('woodDark', -22, deckY, -11, -21.9, deckY + 2.2, -10.9);
  hb.box('woodDark', -17, deckY, -11, -16.9, deckY + 2.2, -10.9);
  hb.box('woodDark', -22, deckY + 2.1, -11, -16.9, deckY + 2.2, -10.9);
  hb.box('tealLight', -21.9, deckY + 0.9, -10.97, -17, deckY + 2.1, -10.93); // net
  for (let k = 0; k < 6; k++) hb.box('inkSoft', -21.9 + k * 0.85, deckY + 0.9, -10.98, -21.88 + k * 0.85, deckY + 2.1, -10.92); // net lines
  for (let k = 0; k < 5; k++) hb.box('wood', -25 + k * 0.28, deckY, -12.3, -24.96 + k * 0.28, deckY + 2.6 - (k % 2) * 0.3, -12.26); // rods leaning on a rack
  hb.box('woodDark', -25.1, deckY + 1.2, -12.4, -23.6, deckY + 1.3, -12.2);
  for (const [x, z] of [[-20, -8.4], [-18.7, -8.6], [-19.4, -9.6]] as const) {
    hb.box('white', x - 0.45, deckY, z - 0.3, x + 0.45, deckY + 0.4, z + 0.3); // foam fish box
    hb.box('tealLight', x - 0.4, deckY + 0.36, z - 0.25, x + 0.4, deckY + 0.42, z + 0.25); // ice
    hb.box('pink', x - 0.2, deckY + 0.4, z - 0.1, x + 0.1, deckY + 0.48, z + 0.1); // a fish
  }
  // Right of the truck: pallets of sacks, drums, a forklift, and a small jib crane at the end of the pier.
  for (const [x, z] of [[18, -12], [19.4, -12.2], [18.7, -10.9]] as const) {
    hb.box('woodDark', x - 0.6, deckY, z - 0.5, x + 0.6, deckY + 0.14, z + 0.5);
    hb.box('peach', x - 0.55, deckY + 0.14, z - 0.45, x + 0.55, deckY + 0.75, z + 0.45);
    hb.box('wood', x - 0.5, deckY + 0.75, z - 0.4, x + 0.5, deckY + 1.05, z + 0.4);
  }
  for (const [x, z] of [[13.4, -12], [14.2, -12.3], [13.8, -11.2]] as const) {
    hb.box('red', x - 0.28, deckY, z - 0.28, x + 0.28, deckY + 0.85, z + 0.28);
    hb.box('inkSoft', x - 0.3, deckY + 0.2, z - 0.3, x + 0.3, deckY + 0.26, z + 0.3);
    hb.box('inkSoft', x - 0.3, deckY + 0.6, z - 0.3, x + 0.3, deckY + 0.66, z + 0.3);
  }
  const fx = 22;
  const fz = 0.5;
  hb.box('mustard', fx - 0.55, deckY + 0.3, fz - 0.9, fx + 0.55, deckY + 1.0, fz + 0.6); // forklift body
  hb.box('mustardDark', fx - 0.55, deckY + 1.0, fz + 0.1, fx + 0.55, deckY + 1.15, fz + 0.6); // counterweight
  for (const sx of [-0.5, 0.5]) {
    hb.box('ink', fx + sx - 0.05, deckY + 1.0, fz - 0.6, fx + sx + 0.05, deckY + 2.1, fz - 0.5); // cab posts
    hb.box('ink', fx + sx - 0.12, deckY, fz - 0.8, fx + sx + 0.12, deckY + 0.5, fz - 0.4); // wheels (front)
    hb.box('ink', fx + sx - 0.12, deckY, fz + 0.2, fx + sx + 0.12, deckY + 0.45, fz + 0.5);
  }
  hb.box('ink', fx - 0.55, deckY + 2.05, fz - 0.65, fx + 0.55, deckY + 2.13, fz + 0.1); // cab roof
  hb.box('inkSoft', fx - 0.3, deckY, fz - 1.9, fx - 0.2, deckY + 1.9, fz - 0.9); // mast
  hb.box('inkSoft', fx + 0.2, deckY, fz - 1.9, fx + 0.3, deckY + 1.9, fz - 0.9);
  hb.box('inkSoft', fx - 0.4, deckY + 0.05, fz - 2.0, fx + 0.4, deckY + 0.09, fz - 0.9); // forks
  const jx = 28;
  const jz = -8;
  hb.box('concrete', jx - 0.8, deckY, jz - 0.8, jx + 0.8, deckY + 0.5, jz + 0.8);
  hb.box('mustard', jx - 0.25, deckY + 0.5, jz - 0.25, jx + 0.25, deckY + 7, jz + 0.25); // jib crane mast
  hb.box('mustard', jx - 0.2, deckY + 6.6, jz - 0.2, jx + 0.2, deckY + 7, jz - 6.2); // jib
  hb.box('inkSoft', jx - 0.05, deckY + 6.9, jz - 6, jx + 0.05, deckY + 7.9, jz - 5.9); // stay
  hb.box('ink', jx - 0.02, deckY + 4.4, jz - 6.1, jx + 0.02, deckY + 6.6, jz - 6.06); // rope
  hb.box('red', jx - 0.2, deckY + 4.2, jz - 6.2, jx + 0.2, deckY + 4.45, jz - 5.95); // hook block
  hb.flush(g);
  // Tidy rope coils and floating buoys.
  for (const [x, z] of [[-19, -13], [-3, -13.2], [12, -13.1], [24.7, -20]] as const) shape(g, new THREE.TorusGeometry(0.3, 0.07, 5, 12), 'wood', x, (z < -14.5 ? deckY - 0.04 : deckY) + 0.07, z).rotation.x = Math.PI / 2;
  const buoys: THREE.Mesh[] = [];
  for (const [x, z, ink] of [[-16, -34, 'red'], [0, -38, 'mustard'], [14, -33, 'red'], [-2, -20, 'mustard'], [12, -20, 'red']] as const) {
    const m = shape(g, new THREE.SphereGeometry(0.35, 8, 6), ink, x, SEA + 0.1, z);
    buoys.push(m);
    block(g, 'ink', [x - 0.03, SEA + 0.4, z - 0.03, x + 0.03, SEA + 1.1, z + 0.03]);
  }
  // A far-shore fishing village on a low quay, to the left of the lighthouse.
  block(g, 'concrete', [-100, SEA - 0.5, -67, -14, GROUND_Y + 0.4, -57]);
  const village = new Batch();
  const vr = seeded(211);
  const vBodies: Ink[] = ['peach', 'mustard', 'pink', 'lilac', 'tealLight', 'white'];
  for (let x = -98; x < -22; ) {
    const w = 6 + Math.floor(vr() * 3);
    shophouse(village, x, -58, w, 2 + Math.floor(vr() * 2), vBodies[Math.floor(vr() * vBodies.length)], 'white', vr() < 0.5 ? 'red' : 'teal', Math.floor(vr() * 1e6), false);
    x += w;
  }
  village.flush(g);

  // Green hills on the horizon.
  for (const [x, r, h] of [
    [-70, 26, 14],
    [-20, 20, 10],
    [110, 30, 16],
  ] as const) {
    shape(g, new THREE.ConeGeometry(r, h, 7), 'grassDark', x, GROUND_Y + h / 2, -165);
    shape(g, new THREE.ConeGeometry(r * 0.7, h * 0.8, 6), 'grass', x + r * 0.6, GROUND_Y + h * 0.4, -157);
  }
  // Gulls circling.
  const gulls: ReturnType<typeof gullModel>[] = [];
  for (let i = 0; i < 5; i++) {
    const gull = gullModel();
    g.add(gull.root);
    gulls.push(gull);
  }
  animations.push((time) => {
    buoys.forEach((m, i) => (m.position.y = SEA + 0.1 + Math.sin(time * 1.4 + i * 1.7) * 0.08));
    for (const b of boats) {
      b.root.position.y = SEA + Math.sin(time * 1.2 + b.phase) * 0.12;
      b.root.rotation.z = Math.sin(time * 0.9 + b.phase) * 0.04;
    }
    waves.forEach((w, i) => {
      w.position.x += Math.sin(time * 0.4 + i) * 0.004;
    });
    gulls.forEach((gull, i) => {
      // Gulls cross the harbour in straight lines (owner, 9 Dec 2026: they circled and turned), each at its own height, speed and
      // depth, half going each way, and start over beyond the far edge of the view.
      const dir = i % 2 ? -1 : 1;
      const speed = 3.2 + i * 0.5;
      const span = 140;
      const travelled = (((time * speed + i * 31) % span) + span) % span;
      const x = dir * (travelled - span / 2);
      gull.root.position.set(x, GROUND_Y + 8 + i * 1.1 + Math.sin(time * 1.3 + i) * 0.25, -26 + i * 3.2);
      gull.root.rotation.y = dir > 0 ? 0 : Math.PI; // the model looks along +x
      gull.root.rotation.x = 0;
      // Beat for a while, then glide with the wings level.
      const gliding = Math.sin(time * 0.4 + i * 2.1) > 0.35;
      gull.flap(gliding ? 0.6 : time * 7 + i);
    });
  });
}


// ── Town square: merged batches ───────────────────────────────────────────────────────

/** Boxes collected per colour and merged into one mesh each, so a whole street of detail costs a handful of draw calls. */
class Batch {
  private parts = new Map<Ink, THREE.BufferGeometry[]>();
  box(ink: Ink, x1: number, y1: number, z1: number, x2: number, y2: number, z2: number): void {
    const geo = new THREE.BoxGeometry(Math.abs(x2 - x1), Math.abs(y2 - y1), Math.abs(z2 - z1));
    geo.translate((x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2);
    const list = this.parts.get(ink) ?? [];
    list.push(geo);
    this.parts.set(ink, list);
  }
  /** A four-sided roof: a pyramid or a ridge, base w x d, `h` high. */
  prism(ink: Ink, cx: number, y: number, cz: number, w: number, d: number, h: number): void {
    const geo = new THREE.ConeGeometry(1, h, 4, 1);
    geo.rotateY(Math.PI / 4);
    geo.scale((w / 2) * Math.SQRT2, 1, (d / 2) * Math.SQRT2);
    geo.translate(cx, y + h / 2, cz);
    const list = this.parts.get(ink) ?? [];
    list.push(geo);
    this.parts.set(ink, list);
  }
  flush(g: THREE.Group): void {
    for (const [ink, list] of this.parts) {
      const merged = mergeGeometries(list, false);
      for (const x of list) x.dispose();
      if (merged) g.add(new THREE.Mesh(merged, mat(ink)));
    }
    this.parts.clear();
  }
}

/**
 * One shophouse facing +z (front face at z = 0, body running back to -depth), its left edge at x:
 * plaster walls with a plinth and cornice, a shopfront below (glass, door, striped awning, sign board), framed
 * windows with sills, shutters and flower boxes above, a balcony on one floor, and a roof with a chimney, aircon units
 * and a water tank. Everything goes into `b`, so it merges with the rest of the street.
 */
function shophouse(b: Batch, x: number, z: number, w: number, floors: number, body: Ink, trim: Ink, awning: Ink, seed: number, shop = true): void {
  const r = seeded(seed);
  const depth = 7;
  const fh = 3.2;
  const top = floors * fh + 0.5;
  const y0 = GROUND_Y;
  b.box(body, x, y0, z - depth, x + w, y0 + top, z);
  b.box('inkSoft', x - 0.05, y0, z - 0.05, x + w + 0.05, y0 + 0.45, z + 0.12); // stone plinth
  b.box(trim, x - 0.15, y0 + top, z - depth - 0.1, x + w + 0.15, y0 + top + 0.35, z + 0.25); // cornice
  b.box(trim, x - 0.15, y0 + top + 0.35, z - depth - 0.1, x + w + 0.15, y0 + top + 0.55, z + 0.1); // parapet lip
  // Floor bands.
  for (let f = 1; f < floors; f++) b.box(trim, x - 0.04, y0 + f * fh + 0.1, z, x + w + 0.04, y0 + f * fh + 0.3, z + 0.1);
  const doorLeft = r() < 0.5;
  const dw = 1.1;
  const dx = doorLeft ? x + 0.5 : x + w - 0.5 - dw;
  const gx1 = doorLeft ? dx + dw + 0.3 : x + 0.4;
  const gx2 = doorLeft ? x + w - 0.4 : dx - 0.3;
  if (shop) {
    // Shopfront: a big glass window, a door, an awning and a sign above.
    b.box('woodDark', dx, y0 + 0.45, z, dx + dw, y0 + 2.4, z + 0.1);
    b.box('tealLight', dx + 0.18, y0 + 1.1, z + 0.1, dx + dw - 0.18, y0 + 2.25, z + 0.13);
    b.box('ink', gx1, y0 + 0.7, z, gx2, y0 + 2.4, z + 0.08);
    b.box('tealLight', gx1 + 0.08, y0 + 0.8, z + 0.08, gx2 - 0.08, y0 + 2.3, z + 0.1);
    b.box('inkSoft', (gx1 + gx2) / 2 - 0.03, y0 + 0.8, z + 0.1, (gx1 + gx2) / 2 + 0.03, y0 + 2.3, z + 0.12); // mullion
    for (let k = 0; k < 6; k++) b.box(k % 2 ? 'white' : awning, x + 0.1 + (k * (w - 0.2)) / 6, y0 + 2.45, z, x + 0.1 + ((k + 1) * (w - 0.2)) / 6, y0 + 2.75, z + 1.1); // striped awning
    b.box(awning, x + 0.1, y0 + 2.42, z + 1.0, x + w - 0.1, y0 + 2.6, z + 1.15); // awning valance
    b.box('woodDark', x + 0.3, y0 + 2.85, z, x + w - 0.3, y0 + 3.3, z + 0.12); // shop sign board
    b.box('mustard', x + 0.6, y0 + 3.0, z + 0.12, x + w - 0.6, y0 + 3.15, z + 0.14);
  } else {
    // A house: front steps, a door with a small porch roof, a framed window and a low front wall.
    b.box('concrete', dx - 0.2, y0, z, dx + dw + 0.2, y0 + 0.2, z + 0.9);
    b.box('concrete', dx - 0.1, y0 + 0.2, z, dx + dw + 0.1, y0 + 0.4, z + 0.5);
    b.box(awning, dx, y0 + 0.4, z, dx + dw, y0 + 2.5, z + 0.08);
    b.box('white', dx + 0.2, y0 + 1.2, z + 0.08, dx + dw - 0.2, y0 + 2.2, z + 0.1);
    b.box('mustard', dx + dw - 0.22, y0 + 1.3, z + 0.1, dx + dw - 0.14, y0 + 1.4, z + 0.16); // door handle
    b.box(trim, dx - 0.25, y0 + 2.5, z, dx + dw + 0.25, y0 + 2.62, z + 0.9); // porch roof
    b.box(trim, gx1 - 0.12, y0 + 0.88, z, gx2 + 0.12, y0 + 2.28, z + 0.08);
    b.box('tealLight', gx1, y0 + 1.0, z + 0.08, gx2, y0 + 2.16, z + 0.1);
    b.box('inkSoft', (gx1 + gx2) / 2 - 0.02, y0 + 1.0, z + 0.1, (gx1 + gx2) / 2 + 0.02, y0 + 2.16, z + 0.12);
    b.box('concrete', gx1 - 0.2, y0 + 0.78, z, gx2 + 0.2, y0 + 0.88, z + 0.3);
    b.box('concrete', x, y0, z + 2.4, x + w, y0 + 0.7, z + 2.55); // low front wall with a gap for the path
  }
  // Upper floors.
  const bays = Math.max(2, Math.floor((w - 0.8) / 1.6));
  const step = (w - 0.8) / bays;
  const balconyFloor = floors > 2 ? 1 + Math.floor(r() * (floors - 1)) : 1;
  for (let f = 1; f < floors; f++) {
    for (let i = 0; i < bays; i++) {
      const wx = x + 0.4 + i * step + step * 0.2;
      const ww = step * 0.6;
      const wy = y0 + f * fh + 0.7;
      b.box(trim, wx - 0.12, wy - 0.12, z, wx + ww + 0.12, wy + 1.7, z + 0.08); // frame
      b.box(f % 2 ? 'tealLight' : 'lilac', wx, wy, z + 0.08, wx + ww, wy + 1.55, z + 0.1); // glass
      b.box('inkSoft', wx + ww / 2 - 0.02, wy, z + 0.1, wx + ww / 2 + 0.02, wy + 1.55, z + 0.12); // sash bar
      b.box('concrete', wx - 0.18, wy - 0.22, z, wx + ww + 0.18, wy - 0.12, z + 0.3); // sill
      if (r() < 0.5) {
        b.box('tealDark', wx - 0.42, wy, z, wx - 0.14, wy + 1.55, z + 0.08); // shutters
        b.box('tealDark', wx + ww + 0.14, wy, z, wx + ww + 0.42, wy + 1.55, z + 0.08);
      }
      if (f === balconyFloor) {
        b.box('ink', wx - 0.2, wy - 0.12, z + 0.1, wx + ww + 0.2, wy - 0.04, z + 0.8); // balcony slab
        b.box('ink', wx - 0.2, wy + 0.4, z + 0.76, wx + ww + 0.2, wy + 0.44, z + 0.8); // handrail
        for (let k = 0; k <= 4; k++) b.box('ink', wx - 0.2 + (k * (ww + 0.4)) / 4 - 0.015, wy - 0.04, z + 0.76, wx - 0.2 + (k * (ww + 0.4)) / 4 + 0.015, wy + 0.44, z + 0.8);
      } else if (r() < 0.55) {
        b.box('woodDark', wx, wy - 0.4, z + 0.1, wx + ww, wy - 0.12, z + 0.36); // flower box
        b.box(r() < 0.5 ? 'red' : 'pink', wx + 0.05, wy - 0.12, z + 0.14, wx + ww - 0.05, wy - 0.02, z + 0.32);
      }
    }
  }
  // Roof: a low ridge on some houses, a flat roof with clutter on others; every roof has a chimney or plant on it.
  if (r() < 0.55) {
    b.prism('redDark', x + w / 2, y0 + top + 0.55, z - depth / 2 + 0.2, w + 0.8, depth + 1, 1.6);
  } else {
    b.box('inkSoft', x + w * 0.15, y0 + top + 0.55, z - depth + 0.8, x + w * 0.45, y0 + top + 1.35, z - depth + 2.2); // aircon
    b.box('ink', x + w * 0.15 + 0.1, y0 + top + 1.35, z - depth + 0.9, x + w * 0.45 - 0.1, y0 + top + 1.42, z - depth + 2.1);
    b.box('woodDark', x + w * 0.62, y0 + top + 0.55, z - depth + 1.0, x + w * 0.78, y0 + top + 1.9, z - depth + 2.0); // water tank
    b.box('inkSoft', x + w * 0.58, y0 + top + 0.55, z - depth + 1.2, x + w * 0.6, y0 + top + 1.3, z - depth + 1.28);
  }
  b.box('redDark', x + w * 0.7, y0 + top + 0.55, z - depth + 0.4, x + w * 0.7 + 0.5, y0 + top + 2.2, z - depth + 0.9); // chimney
  b.box('ink', x + w * 0.7 - 0.06, y0 + top + 2.2, z - depth + 0.34, x + w * 0.7 + 0.56, y0 + top + 2.32, z - depth + 0.96);
  // Aircon units hanging off the front of the upper floors.
  if (floors > 2 && r() < 0.7) b.box('white', x + w - 0.7, y0 + 2 * fh - 0.4, z + 0.1, x + w - 0.1, y0 + 2 * fh + 0.1, z + 0.5);
}



/** A school playground: swings, a slide, a see-saw, a roundabout and a sandpit on rubber matting, with a low fence. */
function playground(b: Batch, cx: number, cz: number): void {
  const y0 = GROUND_Y + 0.02;
  b.box('mustardDark', cx - 4, y0, cz - 3, cx + 4, y0 + 0.03, cz + 3); // rubber matting
  b.box('woodDark', cx - 4.1, y0, cz - 3.1, cx + 4.1, y0 + 0.35, cz - 3); // sleeper edging
  b.box('woodDark', cx - 4.1, y0, cz + 3, cx + 4.1, y0 + 0.35, cz + 3.1);
  b.box('woodDark', cx - 4.1, y0, cz - 3, cx - 4, y0 + 0.35, cz + 3);
  b.box('woodDark', cx + 4, y0, cz - 3, cx + 4.1, y0 + 0.35, cz + 3);
  // Swing frame: two A-legs, a top bar, two swings on chains.
  for (const sx of [-3.4, -0.6]) for (const sz of [-1.6, -0.5]) b.box('red', cx + sx - 0.05, y0, cz + sz - 0.05, cx + sx + 0.05, y0 + 2.4, cz + sz + 0.05);
  b.box('red', cx - 3.5, y0 + 2.4, cz - 1.1 - 0.05, cx - 0.5, y0 + 2.48, cz - 1.1 + 0.05);
  for (const sx of [-2.8, -1.2]) {
    b.box('ink', cx + sx - 0.01, y0 + 0.45, cz - 1.1 - 0.01, cx + sx + 0.01, y0 + 2.4, cz - 1.1 + 0.01);
    b.box('ink', cx + sx + 0.28, y0 + 0.45, cz - 1.1 - 0.01, cx + sx + 0.3, y0 + 2.4, cz - 1.1 + 0.01);
    b.box('woodDark', cx + sx - 0.05, y0 + 0.4, cz - 1.25, cx + sx + 0.35, y0 + 0.46, cz - 0.95); // seat
  }
  // Slide: a ladder tower and a sloping chute.
  b.box('tealDark', cx + 1.4, y0 + 1.5, cz - 2.4, cx + 2.4, y0 + 1.58, cz - 1.5);
  for (const [px, pz] of [[1.4, -2.4], [2.4, -2.4], [1.4, -1.5], [2.4, -1.5]] as const) b.box('teal', cx + px - 0.04, y0, cz + pz - 0.04, cx + px + 0.04, y0 + 2.1, cz + pz + 0.04);
  b.box('teal', cx + 1.4, y0 + 1.5, cz - 2.4, cx + 2.4, y0 + 2.1, cz - 2.36);
  for (let k = 0; k < 6; k++) b.box('mustard', cx + 1.5 + k * 0, y0 + 0.25 + k * 0.22, cz - 1.5 + 0.0, cx + 2.3, y0 + 0.29 + k * 0.22, cz - 1.46 + 0.0 + 0.02); // ladder rungs
  for (let k = 0; k < 8; k++) b.box('tealLight', cx + 1.5, y0 + 1.5 - k * 0.16, cz - 1.5 + k * 0.3, cx + 2.3, y0 + 1.56 - k * 0.16, cz - 1.2 + k * 0.3); // stepped chute
  // See-saw and a roundabout.
  b.box('inkSoft', cx - 3.5, y0, cz + 1.4, cx - 3.4, y0 + 0.5, cz + 1.6);
  b.box('inkSoft', cx - 2.0, y0, cz + 1.4, cx - 1.9, y0 + 0.5, cz + 1.6);
  b.box('woodDark', cx - 3.6, y0 + 0.5, cz + 1.35, cx - 1.8, y0 + 0.58, cz + 1.65);
  b.box('inkSoft', cx + 1.55, y0, cz + 1.45, cx + 1.65, y0 + 0.3, cz + 1.55);
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI;
    b.box(k % 2 ? 'red' : 'mustard', cx + 1.6 - Math.cos(a) * 0.9, y0 + 0.3, cz + 1.5 - Math.sin(a) * 0.9, cx + 1.6 + Math.cos(a) * 0.9, y0 + 0.36, cz + 1.5 + Math.sin(a) * 0.9);
  }
  // Sandpit.
  b.box('woodDark', cx + 0.5, y0, cz + 2.0, cx + 3.5, y0 + 0.2, cz + 2.9);
  b.box('peach', cx + 0.6, y0, cz + 2.1, cx + 3.4, y0 + 0.16, cz + 2.8);
}

/** A football pitch edge: a mown strip with white lines and a goal. */
function goal(b: Batch, x: number, z: number, yaw: 'x' | 'z'): void {
  const y0 = GROUND_Y + 0.02;
  const w = 3.6;
  const h = 2.1;
  const sx = yaw === 'x' ? 0 : 1;
  const sz = yaw === 'x' ? 1 : 0;
  for (const side of [-1, 1]) b.box('white', x + side * (w / 2) * sx - 0.05, y0, z + side * (w / 2) * sz - 0.05, x + side * (w / 2) * sx + 0.05, y0 + h, z + side * (w / 2) * sz + 0.05);
  b.box('white', x - (w / 2) * sx - 0.05, y0 + h - 0.05, z - (w / 2) * sz - 0.05, x + (w / 2) * sx + 0.05, y0 + h + 0.05, z + (w / 2) * sz + 0.05);
  b.box('inkSoft', x - (w / 2) * sx - 0.02 + (yaw === 'x' ? 0 : 1.0), y0, z - (w / 2) * sz - 0.02 + (yaw === 'x' ? 1.0 : 0), x + (w / 2) * sx + 0.02 + (yaw === 'x' ? 0 : 1.0) + 0.0, y0 + 0.02, z + (w / 2) * sz + 0.02 + (yaw === 'x' ? 1.0 : 0)); // goal-area line on the grass
}

/** Chain-link fence along a line with posts every 3 m (x or z run), 2.4 m high, with a top rail. */
function fenceRun(b: Batch, x1: number, z1: number, x2: number, z2: number): void {
  const y0 = GROUND_Y;
  const n = Math.max(1, Math.round(Math.hypot(x2 - x1, z2 - z1) / 3));
  for (let i = 0; i <= n; i++) {
    const x = x1 + ((x2 - x1) * i) / n;
    const z = z1 + ((z2 - z1) * i) / n;
    b.box('ink', x - 0.05, y0, z - 0.05, x + 0.05, y0 + 2.4, z + 0.05);
  }
  b.box('inkSoft', Math.min(x1, x2) - 0.03, y0 + 2.38, Math.min(z1, z2) - 0.03, Math.max(x1, x2) + 0.03, y0 + 2.46, Math.max(z1, z2) + 0.03);
  b.box('tealLight', Math.min(x1, x2) - 0.01, y0 + 0.3, Math.min(z1, z2) - 0.01, Math.max(x1, x2) + 0.01, y0 + 2.3, Math.max(z1, z2) + 0.01); // the mesh, a thin pale sheet
}

/** A warehouse facing +z (front at z): corrugated walls, roller doors with hazard stripes, a loading dock, a sawtooth roof, vents, pipes. */
function warehouse(b: Batch, x: number, z: number, w: number, h: number, body: Ink, door: Ink, seed: number): void {
  const r = seeded(seed);
  const y0 = GROUND_Y;
  const depth = 9;
  b.box(body, x, y0, z - depth, x + w, y0 + h, z);
  for (let rx = x + 0.6; rx < x + w - 0.3; rx += 0.9) b.box('inkSoft', rx, y0 + 0.4, z, rx + 0.08, y0 + h - 0.2, z + 0.06); // corrugation ribs
  b.box('concrete', x - 0.05, y0, z - 0.05, x + w + 0.05, y0 + 0.5, z + 0.2); // plinth
  b.box('inkSoft', x - 0.1, y0 + h, z - depth - 0.1, x + w + 0.1, y0 + h + 0.3, z + 0.25); // eaves
  const doors = Math.max(1, Math.floor(w / 5));
  const dw = 3.2;
  const gap = (w - doors * dw) / (doors + 1);
  for (let i = 0; i < doors; i++) {
    const dx = x + gap + i * (dw + gap);
    b.box('ink', dx - 0.15, y0 + 0.5, z, dx + dw + 0.15, y0 + 3.9, z + 0.14);
    b.box(door, dx, y0 + 0.5, z + 0.14, dx + dw, y0 + 3.75, z + 0.2);
    for (let k = 0; k < 6; k++) b.box('inkSoft', dx, y0 + 0.5 + k * 0.54, z + 0.2, dx + dw, y0 + 0.55 + k * 0.54, z + 0.23); // roller slats
    for (let k = 0; k < 4; k++) b.box(k % 2 ? 'ink' : 'mustard', dx - 0.5 + (k % 2) * 0, y0 + 0.5 + k * 0.5, z + 0.1, dx - 0.15, y0 + 1.0 + k * 0.5 - 0.05, z + 0.16); // hazard post stripes
    b.box('ink', dx, y0 + 4.0, z + 0.15, dx + dw, y0 + 4.12, z + 0.45); // lamp bracket
    b.box('mustard', dx + dw / 2 - 0.2, y0 + 3.95, z + 0.35, dx + dw / 2 + 0.2, y0 + 4.0, z + 0.55);
    b.box('concrete', dx - 0.4, y0, z, dx + dw + 0.4, y0 + 0.9, z + 1.6); // loading dock
    b.box('ink', dx - 0.4, y0 + 0.9, z + 1.58, dx + dw + 0.4, y0 + 0.95, z + 1.62);
  }
  b.box('white', x + 0.5, y0 + h - 1.6, z, x + w - 0.5, y0 + h - 0.5, z + 0.1); // sign band
  b.box(door, x + 0.8, y0 + h - 1.3, z + 0.1, x + w * 0.5, y0 + h - 0.8, z + 0.12);
  // Sawtooth roof: a row of slanted skylights, vents and a pipe down the side.
  for (let k = 0; k < 3; k++) {
    const rz = z - 1.6 - k * 2.8;
    b.box('inkSoft', x + 0.3, y0 + h + 0.3, rz - 1.2, x + w - 0.3, y0 + h + 1.5, rz);
    b.box('tealLight', x + 0.4, y0 + h + 1.5, rz - 1.2, x + w - 0.4, y0 + h + 1.56, rz);
  }
  for (let k = 0; k < 3; k++) if (r() < 0.8) b.box('ink', x + 1 + r() * (w - 2), y0 + h + 0.3, z - depth + 0.8, x + 1.7 + r() * (w - 2), y0 + h + 1.0, z - depth + 1.5);
  b.box('inkSoft', x + w - 0.3, y0 + 0.5, z + 0.05, x + w - 0.18, y0 + h, z + 0.17); // downpipe
  b.box('woodDark', x + 0.5, y0, z + 0.3, x + 1.9, y0 + 0.14, z + 1.5); // pallets
  b.box('woodDark', x + 0.6, y0 + 0.14, z + 0.4, x + 1.8, y0 + 0.9, z + 1.4);
}

/** The school: a long brick-and-plaster block with a pitched roof, a projecting entrance with columns and steps, a gym wing, and a clock gable. Front at z = -24, door at the middle. */
function schoolBuilding(b: Batch): void {
  const y0 = GROUND_Y;
  const z = -24;
  const depth = 9;
  b.box('peach', -26, y0, z - depth, 26, y0 + 8, z); // main block
  b.box('redDark', -26.05, y0, z - 0.05, 26.05, y0 + 1.1, z + 0.1); // brick plinth
  for (let k = 0; k < 4; k++) b.box('mustardDark', -26.06, y0 + 0.2 + k * 0.25, z - 0.06, 26.06, y0 + 0.24 + k * 0.25, z + 0.12); // brick courses
  b.box('white', -26.1, y0 + 3.9, z - 0.1, 26.1, y0 + 4.2, z + 0.2); // floor band
  b.box('white', -26.2, y0 + 8, z - depth - 0.2, 26.2, y0 + 8.4, z + 0.5); // eaves
  b.prism('red', 0, y0 + 8.4, z - depth / 2, 53.4, depth + 1.8, 2.6); // pitched roof
  for (const rx of [-18, -9, 9, 18]) b.box('redDark', rx - 0.4, y0 + 10.4, z - 6, rx + 0.4, y0 + 12, z - 5.2); // chimneys
  for (let f = 0; f < 2; f++) {
    for (let x = -24.5; x < 24.5; x += 3) {
      if (Math.abs(x + 0.9) < 3.2) continue;
      const wy = y0 + 1.4 + f * 4;
      b.box('white', x - 0.15, wy - 0.15, z, x + 2.05, wy + 2.15, z + 0.08); // frame
      b.box('tealLight', x, wy, z + 0.08, x + 1.9, wy + 1.9, z + 0.1);
      b.box('white', x + 0.93, wy, z + 0.1, x + 0.97, wy + 1.9, z + 0.12); // mullion
      b.box('white', x, wy + 0.93, z + 0.1, x + 1.9, wy + 0.97, z + 0.12);
      b.box('concrete', x - 0.25, wy - 0.28, z, x + 2.15, wy - 0.15, z + 0.3); // sill
      if (f === 1 && Math.floor((x + 24.5) / 3) % 3 === 0) b.box('mustard', x + 0.1, wy + 0.1, z + 0.12, x + 1.8, wy + 0.5, z + 0.14); // a poster behind glass
    }
  }
  // Entrance: a projecting porch with a pediment, two columns, steps, double doors and a name board.
  b.box('peach', -3.2, y0, z, 3.2, y0 + 8.6, z + 1.4);
  b.box('woodDark', -1.5, y0 + 0.6, z + 1.4, 1.5, y0 + 3.2, z + 1.5); // doors
  b.box('white', -0.04, y0 + 0.6, z + 1.5, 0.04, y0 + 3.2, z + 1.52);
  b.box('tealLight', -1.3, y0 + 2.2, z + 1.5, -0.1, y0 + 3.0, z + 1.52);
  b.box('tealLight', 0.1, y0 + 2.2, z + 1.5, 1.3, y0 + 3.0, z + 1.52);
  b.box('white', -2.6, y0 + 3.4, z + 1.4, 2.6, y0 + 4.0, z + 1.6); // name board
  b.box('red', -2.3, y0 + 3.55, z + 1.6, 2.3, y0 + 3.85, z + 1.62);
  for (const cx of [-2.5, 2.5]) b.box('white', cx - 0.3, y0 + 0.4, z + 1.4, cx + 0.3, y0 + 4.2, z + 2.2); // porch columns
  b.box('white', -3.2, y0 + 4.2, z + 1.4, 3.2, y0 + 4.7, z + 2.4);
  b.prism('red', 0, y0 + 4.7, z + 1.9, 6.6, 1.2, 1.1);
  for (let k = 0; k < 3; k++) b.box('concrete', -2.6 - k * 0.2, y0 + k * 0.14, z + 1.4 + (2 - k) * 0.0 + 0.8 + k * 0.1, 2.6 + k * 0.2, y0 + (k + 1) * 0.14, z + 2.4 + k * 0.3); // steps
  // Clock gable above the entrance.
  b.box('peach', -3.2, y0 + 8.4, z - 1.2, 3.2, y0 + 11, z + 0.3);
  b.box('white', -3.4, y0 + 11, z - 1.4, 3.4, y0 + 11.3, z + 0.5);
  b.prism('red', 0, y0 + 11.3, z - 0.5, 7, 2.4, 1.8);
  b.box('white', -1.1, y0 + 8.9, z + 0.3, 1.1, y0 + 10.7, z + 0.36); // clock face
  b.box('ink', -0.04, y0 + 9.8, z + 0.36, 0.04, y0 + 10.5, z + 0.4);
  b.box('ink', -0.04, y0 + 9.76, z + 0.36, 0.5, y0 + 9.84, z + 0.4);
  // Flagpole bracket on the gable, and a gym wing on the right: a taller flat block with big high windows.
  b.box('inkSoft', 0.0, y0 + 13, z - 0.5, 0.06, y0 + 15.4, z - 0.44);
  b.box('red', 0.06, y0 + 14.6, z - 0.5, 1.0, y0 + 15.2, z - 0.46);
  b.box('white', 0.06, y0 + 14.0, z - 0.5, 1.0, y0 + 14.6, z - 0.46);
  b.box('concrete', 27, y0, z - 12, 38, y0 + 7, z + 3);
  b.box('inkSoft', 26.9, y0 + 7, z - 12.1, 38.1, y0 + 7.4, z + 3.1);
  for (let wx = 28; wx < 37; wx += 2.4) {
    b.box('white', wx - 0.1, y0 + 4.4, z + 3, wx + 1.7, y0 + 6.5, z + 3.08);
    b.box('tealLight', wx, y0 + 4.5, z + 3.08, wx + 1.5, y0 + 6.4, z + 3.1);
  }
  b.box('redDark', 29, y0, z + 3, 31.4, y0 + 3.2, z + 3.08); // big gym door
  b.box('mustard', 29.1, y0 + 0.1, z + 3.08, 31.3, y0 + 3.1, z + 3.1);
  // A covered bike shed on the left with its roof on posts.
  b.box('tealDark', -36, y0 + 2.6, z + 2, -27.5, y0 + 2.8, z + 6);
  for (const px of [-35.8, -31.8, -27.7]) for (const pz of [z + 2.2, z + 5.8]) b.box('ink', px - 0.06, y0, pz - 0.06, px + 0.06, y0 + 2.6, pz + 0.06);
  b.box('concrete', -36, y0, z + 2, -27.5, y0 + 0.04, z + 6);
}

/** A skatepark wall: board-formed concrete panels with pilasters, a coping, and murals of stacked blocks, stripes and stars. */
/**
 * A long wall in bays (owner, 8 Dec 2026: one repeated wall was boring, and the paintings overlapped each other). Pilasters divide it
 * into bays of five metres; each bay is one thing of its own: a mural, a plain panel with a stencil, vents and a door, a row of
 * windows, or a painted band. Nothing overlaps: every piece sits in its own bay, on its own plane in front of the wall.
 */
function muralWall(b: Batch, z: number, from: number, to: number, seed: number, calm?: [number, number]): void {
  const r = seeded(seed);
  const y0 = GROUND_Y;
  const BAY = 5;
  // The wall's face is the plane z − 0.14; everything is built OUT from it (towards −z), layer on layer, so no piece floats
  // (owner, 9 Dec 2026: doors and louvres hung in front of the wall with a gap behind them).
  const face = z - 0.14;
  b.box('concrete', from, y0, face, to, y0 + 4.6, z + 0.3);
  for (let y = 0.9; y < 4.4; y += 0.9) b.box('inkSoft', from, y0 + y, face - 0.01, to, y0 + y + 0.03, face); // board-formed panel joints
  b.box('inkSoft', from, y0 + 4.6, face - 0.1, to, y0 + 4.9, z + 0.4); // coping
  b.box('ink', from, y0, face - 0.08, to, y0 + 0.5, face); // the dark plinth, proud of the wall
  const paints: Ink[] = ['teal', 'pink', 'mustard', 'red', 'lilac', 'white', 'tealLight'];
  const pick = () => paints[Math.floor(r() * paints.length)];
  let bay = 0;
  for (let x = from; x + BAY <= to + 0.01; x += BAY, bay++) {
    b.box('inkSoft', x - 0.15, y0, face - 0.12, x + 0.15, y0 + 4.9, z + 0.34); // pilaster, proud of the wall
    b.box('inkSoft', x - 0.2, y0 + 4.6, face - 0.18, x + 0.2, y0 + 4.9, z + 0.4);
    const x1 = x + 0.5;
    const x2 = x + BAY - 0.5;
    // Where the sliding gate stands in front of the wall, the bay is a flat mural: no door or shutter behind a gate leaf.
    const behindGate = !!calm && x < calm[1] && x + BAY > calm[0];
    const kind = behindGate ? 0 : (bay * 7 + Math.floor(r() * 5)) % 5;
    // A frame round an opening, then its infill: every layer starts where the last one ends.
    const framed = (a: number, ya: number, c: number, yb: number, ink: Ink, depth = 0.1) => b.box(ink, a, y0 + ya, face - depth, c, y0 + yb, face);
    if (kind === 0) {
      // A mural: a painted panel in a frame, with block letters (each letter its own slot, none overlapping).
      const y = 0.8 + r() * 0.5;
      const h = 2.2 + r() * 1.2;
      framed(x1 - 0.08, y - 0.08, x2 + 0.08, y + h + 0.08, 'ink', 0.04);
      b.box(pick(), x1, y0 + y, face - 0.08, x2, y0 + y + h, face - 0.04);
      const letters = 3;
      for (let k = 0; k < letters; k++) {
        const lx = x1 + 0.3 + (k * (x2 - x1 - 0.6)) / letters;
        b.box(paints[(bay + k + 2) % paints.length], lx, y0 + y + 0.4, face - 0.12, lx + (x2 - x1 - 0.6) / letters - 0.25, y0 + y + h - 0.4, face - 0.08);
      }
    } else if (kind === 1) {
      // A notice panel in a frame with a wall lamp above it: what a yard's boundary wall really carries (no doors or shutters in it).
      framed(x1 + 0.6, 1.3, x2 - 0.6, 2.7, 'ink', 0.04);
      b.box('paperShade', x1 + 0.7, y0 + 1.38, face - 0.08, x2 - 0.7, y0 + 2.62, face - 0.04);
      for (let k = 0; k < 3; k++) b.box('inkSoft', x1 + 0.95, y0 + 1.7 + k * 0.3, face - 0.1, x2 - 0.95, y0 + 1.76 + k * 0.3, face - 0.08); // lines of text
      b.box('red', x1 + 0.95, y0 + 2.3, face - 0.1, x1 + 1.5, y0 + 2.5, face - 0.08); // a heading
      b.box('inkSoft', (x1 + x2) / 2 - 0.2, y0 + 3.0, face - 0.26, (x1 + x2) / 2 + 0.2, y0 + 3.14, face); // wall lamp bracket and shade
      b.box('mustard', (x1 + x2) / 2 - 0.15, y0 + 2.95, face - 0.22, (x1 + x2) / 2 + 0.15, y0 + 3.0, face - 0.06);
    } else if (kind === 2) {
      // A louvred vent in a frame, high on the wall, with a duct dropping to a small utility box.
      const lx = x1 + 0.5;
      framed(lx - 0.08, 2.9, x2 - 0.5 + 0.08, 4.1, 'ink', 0.1);
      b.box('inkSoft', lx, y0 + 2.98, face - 0.08, x2 - 0.5, y0 + 4.02, face - 0.06);
      for (let k = 0; k < 5; k++) b.box('ink', lx, y0 + 3.05 + k * 0.19, face - 0.14, x2 - 0.5, y0 + 3.12 + k * 0.19, face - 0.08);
      b.box('inkSoft', (lx + x2 - 0.5) / 2 - 0.1, y0 + 1.2, face - 0.1, (lx + x2 - 0.5) / 2 + 0.1, y0 + 2.9, face); // the duct
      b.box('concrete', (lx + x2 - 0.5) / 2 - 0.35, y0 + 0.5, face - 0.22, (lx + x2 - 0.5) / 2 + 0.35, y0 + 1.2, face); // a utility box
    } else if (kind === 3) {
      // A second mural in its frame (no windows or doors: nothing opens in this wall).
      const y = 0.7 + r() * 0.3;
      framed(x1 - 0.08, y - 0.08, x2 + 0.08, y + 2.9, 'ink', 0.04);
      b.box(pick(), x1, y0 + y, face - 0.08, x2, y0 + y + 2.82, face - 0.04);
      b.box('white', x1 + 0.6, y0 + y + 0.6, face - 0.12, x2 - 0.6, y0 + y + 0.9, face - 0.08);
      b.box(pick(), x1 + 0.6, y0 + y + 1.3, face - 0.12, x2 - 1.2, y0 + y + 2.1, face - 0.08);
    } else {
      // A painted band in a frame, with a downpipe at its side and a tag.
      framed(x1 - 0.48, 1.12, x2 + 0.48, 2.08, 'ink', 0.04);
      b.box(pick(), x1 - 0.4, y0 + 1.2, face - 0.08, x2 + 0.4, y0 + 2.0, face - 0.04);
      b.box('white', x1 + 1.0, y0 + 2.3, face - 0.06, x1 + 1.6, y0 + 2.9, face);
      b.box('inkSoft', x2 + 0.5, y0, face - 0.1, x2 + 0.62, y0 + 4.5, face); // a downpipe
    }
  }
  b.box('inkSoft', to - 0.15, y0, face - 0.12, to + 0.15, y0 + 4.9, z + 0.34);
}

/** The clock tower: stone base with courses and an arched door, a shaft with clock faces on all four sides, a belfry and a spire. */
function clockTower(b: Batch, cx: number, z: number): void {
  const y0 = GROUND_Y;
  b.box('inkSoft', cx - 4.6, y0, z - 8.6, cx + 4.6, y0 + 0.7, z + 0.6); // plinth steps
  b.box('inkSoft', cx - 4.2, y0 + 0.7, z - 8.2, cx + 4.2, y0 + 1.1, z + 0.2);
  b.box('wood', cx - 3.8, y0 + 1.1, z - 7.8, cx + 3.8, y0 + 7, z - 0.2); // base block
  for (let k = 0; k < 5; k++) b.box('woodDark', cx - 3.84, y0 + 1.1 + k * 1.2, z - 7.84, cx + 3.84, y0 + 1.16 + k * 1.2, z - 0.16); // stone courses
  b.box('woodDark', cx - 1.1, y0 + 1.1, z - 0.22, cx + 1.1, y0 + 4.0, z - 0.1); // arched door frame
  b.box('ink', cx - 0.85, y0 + 1.1, z - 0.12, cx + 0.85, y0 + 3.6, z - 0.06);
  b.box('ink', cx - 0.6, y0 + 3.6, z - 0.12, cx + 0.6, y0 + 3.9, z - 0.06);
  b.box('mustard', cx - 0.06, y0 + 1.1, z - 0.06, cx + 0.06, y0 + 3.7, z); // door lamp bracket seam
  b.box('inkSoft', cx - 4.0, y0 + 7, z - 8.0, cx + 4.0, y0 + 7.35, z - 0.0); // string course
  b.box('wood', cx - 3.2, y0 + 7.35, z - 7.2, cx + 3.2, y0 + 13.5, z - 0.8); // clock shaft
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++) b.box('woodDark', cx + s * 3.2 - 0.04, y0 + 8.2 + k * 1.8, z - 7.2, cx + s * 3.2 + 0.04, y0 + 8.6 + k * 1.8, z - 0.8);
  // Clock faces on the four sides (white disc blocks and ink hands).
  for (const [fx, fz, w, d] of [
    [0, -0.78, 3.2, 0.1],
    [0, -7.22, 3.2, 0.1],
    [-3.22, -4, 0.1, 3.2],
    [3.22, -4, 0.1, 3.2],
  ] as const) {
    const px = cx + fx;
    const pz = z + fz + (d > w ? 4 + fz : 0);
    b.box('white', px - (w > d ? 1.5 : 0.04), y0 + 10.4, pz - (w > d ? 0.04 : 1.5), px + (w > d ? 1.5 : 0.04), y0 + 13.0, pz + (w > d ? 0.04 : 1.5));
    b.box('ink', px - (w > d ? 0.05 : 0.07), y0 + 11.7, pz - (w > d ? 0.07 : 0.05), px + (w > d ? 0.05 : 0.09), y0 + 12.8, pz + (w > d ? 0.09 : 0.05));
    b.box('ink', px - (w > d ? 0.7 : 0.07), y0 + 11.65, pz - (w > d ? 0.07 : 0.7), px + (w > d ? 0.05 : 0.09), y0 + 11.75, pz + (w > d ? 0.09 : 0.05));
  }
  b.box('inkSoft', cx - 3.6, y0 + 13.5, z - 7.6, cx + 3.6, y0 + 14.0, z - 0.4); // cornice
  // Belfry: four pillars with dark arched openings between them.
  b.box('ink', cx - 2.2, y0 + 14.0, z - 6.2, cx + 2.2, y0 + 16.4, z - 1.8);
  for (const sx of [-2.4, 2.4]) for (const sz of [-6.4, -1.6]) b.box('wood', cx + sx - 0.3, y0 + 14.0, z + sz - 0.3, cx + sx + 0.3, y0 + 16.4, z + sz + 0.3);
  b.box('woodDark', cx - 2.9, y0 + 16.4, z - 6.9, cx + 2.9, y0 + 16.8, z - 1.1);
  b.box('mustard', cx - 0.35, y0 + 14.4, z - 4.35, cx + 0.35, y0 + 15.4, z - 3.65); // the bell
  b.prism('red', cx, y0 + 16.8, z - 4, 6.2, 6.2, 4.2);
  b.box('ink', cx - 0.05, y0 + 21, z - 4.05, cx + 0.05, y0 + 22.4, z - 3.95); // weathervane
  b.box('mustard', cx - 0.25, y0 + 22.2, z - 4.05, cx + 0.25, y0 + 22.5, z - 3.95);
}

/** Everything on the square that is not a building: statue, benches, bins, lamps, cafe umbrellas, kiosk, bike rack, pigeons. */
function squareFurniture(g: THREE.Group, b: Batch, rand: () => number): void {
  const y0 = GROUND_Y + 0.024;
  // A statue on a stepped plinth on the left lawn: a figure with a cloak and a raised hand.
  const sx = -16;
  const sz = -12.5;
  const lawnY = GROUND_Y + 0.075;
  b.box('inkSoft', sx - 1, lawnY, sz - 1, sx + 1, lawnY + 0.35, sz + 1);
  b.box('concrete', sx - 0.75, lawnY + 0.35, sz - 0.75, sx + 0.75, lawnY + 1.6, sz + 0.75);
  b.box('inkSoft', sx - 0.85, lawnY + 1.6, sz - 0.85, sx + 0.85, lawnY + 1.75, sz + 0.85);
  b.box('mustard', sx - 0.3, lawnY + 1.75, sz - 0.2, sx + 0.3, lawnY + 3.0, sz + 0.2); // body
  b.box('mustard', sx - 0.18, lawnY + 3.0, sz - 0.18, sx + 0.18, lawnY + 3.4, sz + 0.18); // head
  b.box('mustard', sx + 0.3, lawnY + 2.6, sz - 0.08, sx + 0.52, lawnY + 3.7, sz + 0.08); // raised arm
  // Benches ringed round the fountain and along the paving, bins and lamps beside them.
  const seats: [number, number, number][] = [
    [-0.5, -7.6, 0],
    [13, -9.5, 0],
    [17, -11.5, Math.PI],
    [-12, -6.5, 0],
    [-18, -8.5, 0],
    [23, -17, -Math.PI / 2],
    [-23.5, -16, Math.PI / 2],
  ];
  for (const [x, z, yaw] of seats) {
    const s = new THREE.Group();
    bench(s);
    s.position.set(x, y0, z);
    s.rotation.y = yaw;
    g.add(s);
  }
  for (const [x, z] of [
    [-1.8, -7.6],
    [14.5, -9.5],
    [-10.5, -6.8],
    [22, -9],
  ] as const) {
    const o = new THREE.Group();
    bin(o);
    o.position.set(x, y0, z);
    g.add(o);
  }
  // Extra lamp posts with a base, an arm and a lantern (the existing ones are props; these frame the tower and the lawns).
  for (const [x, z] of [
    [-6, -21.5],
    [6, -21.5],
    [-24.5, -10],
    [24.5, -10],
    [-13, -9.2],
    [13, -12.2],
  ] as const) {
    b.box('ink', x - 0.14, y0, z - 0.14, x + 0.14, y0 + 0.35, z + 0.14);
    b.box('ink', x - 0.05, y0 + 0.35, z - 0.05, x + 0.05, y0 + 3.4, z + 0.05);
    b.box('ink', x - 0.05, y0 + 3.4, z - 0.4, x + 0.05, y0 + 3.46, z + 0.05);
    b.box('mustard', x - 0.12, y0 + 3.1, z - 0.52, x + 0.12, y0 + 3.4, z - 0.28);
  }
  // Cafe terraces on the paving strips each side: tables, chairs and big umbrellas.
  const umbrellas: [number, number, Ink][] = [
    [24, -13, 'red'],
    [24, -19, 'teal'],
    [-24, -13, 'mustard'],
    [-24, -19, 'pink'],
    [19.5, -9.4, 'tealLight'],
  ];
  for (const [x, z, ink] of umbrellas) {
    b.box('ink', x - 0.03, y0, z - 0.03, x + 0.03, y0 + 2.4, z + 0.03);
    b.box('white', x - 0.45, y0 + 0.72, z - 0.45, x + 0.45, y0 + 0.78, z + 0.45); // table
    b.box('ink', x - 0.04, y0, z - 0.04, x + 0.04, y0 + 0.72, z + 0.04); // table foot (the pole is the table leg here)
    for (const [cx, cz] of [[-0.8, 0], [0.8, 0], [0, -0.8], [0, 0.8]] as const) {
      b.box('woodDark', x + cx - 0.2, y0 + 0.42, z + cz - 0.2, x + cx + 0.2, y0 + 0.47, z + cz + 0.2); // chair seats
      b.box('ink', x + cx - 0.03, y0, z + cz - 0.03, x + cx + 0.03, y0 + 0.42, z + cz + 0.03);
    }
    b.prism(ink, x, y0 + 2.4, z, 2.6, 2.6, 0.5);
  }
  // A newspaper kiosk by the right-hand lawn.
  const kx = 18.5;
  const kz = -8.4;
  b.box('tealDark', kx - 0.9, y0, kz - 0.7, kx + 0.9, y0 + 2.3, kz + 0.7);
  b.box('tealLight', kx - 0.7, y0 + 1.1, kz + 0.7, kx + 0.7, y0 + 1.9, kz + 0.74); // serving window
  b.box('white', kx - 0.7, y0 + 1.0, kz + 0.7, kx + 0.7, y0 + 1.1, kz + 0.95); // counter ledge
  b.box('red', kx - 1.05, y0 + 2.3, kz - 0.85, kx + 1.05, y0 + 2.5, kz + 0.95);
  for (let i = 0; i < 4; i++) b.box(i % 2 ? 'mustard' : 'pink', kx - 0.7 + i * 0.35, y0 + 0.5, kz + 0.74, kx - 0.4 + i * 0.35, y0 + 0.9, kz + 0.78); // magazines
  // A bike rack with two bikes at the left lawn's edge.
  const rack = new THREE.Group();
  bikeRack(rack);
  rack.position.set(-20.5, y0, -7.2);
  g.add(rack);
  // Pigeons round the fountain: body, head, tail, each facing its own way.
  for (let i = 0; i < 9; i++) {
    const a = rand() * Math.PI * 2;
    const rr = 3.6 + rand() * 2.2;
    const px = 4.5 + Math.cos(a) * rr;
    const pz = -11 + Math.sin(a) * rr;
    if (Math.abs(px - 4.5) < 0.1 && Math.abs(pz + 11) < 0.1) continue;
    const bird = pigeonModel(i % 3 === 0);
    bird.position.set(px, y0, pz);
    bird.rotation.y = rand() * Math.PI * 2;
    g.add(bird);
  }
}

/** A row of warehouses across the road, facing the truck (-z), starting at `at` and running toward -x. */
function warehouseRow(g: THREE.Group, at: THREE.Vector3, widths: number[], bodies: Ink[], doors: Ink[], seed: number, rotation = Math.PI): void {
  const row = new THREE.Group();
  const b = new Batch();
  const r = seeded(seed);
  let x = 0;
  for (const w of widths) {
    warehouse(b, x, 0, w, 6 + Math.floor(r() * 3), bodies[Math.floor(r() * bodies.length)], doors[Math.floor(r() * doors.length)], Math.floor(r() * 1e6));
    x += w + 0.6;
  }
  b.flush(row);
  row.rotation.y = rotation;
  row.position.copy(at);
  g.add(row);
}

/** A flanking row of shophouses facing the square from the side (+x or -x), built as a facade facing +z then turned. */
function shophouseRow(g: THREE.Group, rotation: number, at: THREE.Vector3, widths: number[], seed: number, shop = true): void {
  const row = new THREE.Group();
  const b = new Batch();
  const bodies: Ink[] = ['peach', 'mustard', 'pink', 'lilac', 'tealLight'];
  const trims: Ink[] = ['white', 'paperShade', 'white'];
  const awnings: Ink[] = ['red', 'teal', 'mustard', 'pink'];
  const r = seeded(seed);
  let x = 0;
  for (const w of widths) {
    const floors = 2 + Math.floor(r() * 3);
    shophouse(b, x, 0, w, floors, bodies[Math.floor(r() * bodies.length)], trims[Math.floor(r() * trims.length)], awnings[Math.floor(r() * awnings.length)], Math.floor(r() * 1e6), shop);
    x += w;
  }
  b.flush(row);
  row.rotation.y = rotation;
  row.position.copy(at);
  g.add(row);
}

/** The square's street: from z 6.08 to 6.08 + this. */
const STREET_WIDTH = 7.4;
/** How far a street runs each way (m): past the far plane (120 m), so a road never seems to stop (owner, 11 Dec 2026). */
const ROAD_REACH = 135;

function square(g: THREE.Group, animations: Animate[], rand: () => number): void {
  animations.push(driveAlong(g, [{ z: 8.0, dir: 1 }, { z: 11.6, dir: -1 }], seeded(5304))); // the street behind the square
  void animations;
  // Grass beyond the square; the road the truck parks on (asphalt with a kerb and white edge);
  // the square itself in grey paving stones with lighter bands; and lawns with hedges, trees
  // and flower beds (owner's feedback: the cream tiles were dull, a town square needs green).
  ground(g, 'grass', -40, 160, 'lawn');
  // The truck parks in a paved lay-by beside the square; the street proper is a one-lane asphalt road behind it, so nothing the
  // truck's neighbours need (benches, planters, lamps) ever stands in the road (owner, 9 Dec 2026).
  slab(g, 'paving', -45, -2.1, 45, 6, 0.012, 2.4, 0xa9a69e);
  block(g, 'concrete', [-44.97, GROUND_Y + 0.001, 5.9, 44.97, GROUND_Y + 0.12, 6.08]); // the kerb between lay-by and street
  // A proper two-lane street (owner, 9 Dec 2026: it was a lane and a half): 7.4 m of asphalt, edge lines and a dashed centre line.
  slab(g, 'asphalt', -ROAD_REACH, 6.08, ROAD_REACH, 6.08 + STREET_WIDTH, 0.012, 4, 0x45474b);
  patch(g, 'white', -ROAD_REACH, 6.4, ROAD_REACH, 6.48, 0.02);
  patch(g, 'white', -ROAD_REACH, 6.08 + STREET_WIDTH - 0.4, ROAD_REACH, 6.08 + STREET_WIDTH - 0.32, 0.02);
  for (let x = -ROAD_REACH + 2; x < ROAD_REACH - 2; x += 4) patch(g, 'white', x, 6.08 + STREET_WIDTH / 2 - 0.04, x + 2, 6.08 + STREET_WIDTH / 2 + 0.04, 0.02);
  patch(g, 'paperShade', -45, -2.35, 45, -2.1, 0.03);
  // The square itself: granite setts in staggered rows (O8: it was a plain pale plate with a grid of lines).
  slab(g, 'cobble', -26, -23.9, 26, -2.35, 0.024, 3.2, 0x9c9c9c); // setts twice the size: the small pattern was dizzying
  // Lawns, each with a low kerb.
  const lawn = (x1: number, z1: number, x2: number, z2: number) => {
    patch(g, 'paperShade', x1 - 0.15, z1 - 0.15, x2 + 0.15, z2 + 0.15, 0.06);
    patch(g, 'grass', x1, z1, x2, z2, 0.075);
  };
  lawn(-22, -22, -8.5, -9.5);
  lawn(8.5, -22, 22, -13.5);
  lawn(-2.5, -22, 2.5, -19);
  // A ring of grass round the fountain.
  const ring = new THREE.Mesh(new THREE.RingGeometry(2.3, 3.4, 28), mat('grass'));
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(4.5, GROUND_Y + 0.05, -11);
  g.add(ring);
  // Hedges along the lawns, trees on them, and flower beds.
  const greenery = seeded(55);
  for (const [x1, x2, z] of [
    [-21.5, -9, -9.9],
    [9, 21.5, -13.9],
  ] as const) {
    for (let x = x1; x <= x2; x += 1.3) {
      const h = new THREE.Group();
      h.position.set(x, GROUND_Y + 0.07, z);
      bush(h, 0.75 + greenery() * 0.2);
      g.add(h);
    }
  }
  for (const [x, z] of [
    [-19, -17],
    [-14, -20],
    [-11, -14],
    [12, -18],
    [17, -20.5],
    [20, -16],
  ] as const) {
    const t = new THREE.Group();
    t.position.set(x, GROUND_Y + 0.07, z);
    tree(t, 0.9 + greenery() * 0.6, x * 5 + z);
    g.add(t);
  }
  const flowers: Ink[] = ['red', 'mustard', 'pink', 'white', 'lilac'];
  for (let i = 0; i < 70; i++) {
    const inLeft = i % 2 === 0;
    const x = inLeft ? -21 + greenery() * 11 : 9.5 + greenery() * 11.5;
    const z = inLeft ? -21.5 + greenery() * 3.5 : -21.5 + greenery() * 3;
    shape(g, new THREE.IcosahedronGeometry(0.1 + greenery() * 0.06, 0), flowers[i % flowers.length], x, GROUND_Y + 0.17, z);
  }
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    shape(g, new THREE.IcosahedronGeometry(0.11, 0), flowers[i % flowers.length], 4.5 + Math.cos(a) * 2.85, GROUND_Y + 0.15, -11 + Math.sin(a) * 2.85);
  }
  // Bunting between the lamps.
  const lamps = PLACE_PROPS.square.filter((p) => p.kind === 'lamp').map((l) => new THREE.Vector3(l.x, GROUND_Y + 3.2, l.z));
  const flags: Ink[] = ['red', 'mustard', 'teal', 'pink', 'white'];
  // Each line hangs from a lamp to the next, and from the lamps to the shophouses' roofs.
  const tops = [new THREE.Vector3(-14, GROUND_Y + 6.2, -24), ...lamps, new THREE.Vector3(14, GROUND_Y + 6.2, -24)];
  const lines: [THREE.Vector3, THREE.Vector3][] = [];
  for (let i = 1; i < tops.length; i++) lines.push([tops[i - 1], tops[i]]);
  lines.push([lamps[0], new THREE.Vector3(-4, GROUND_Y + 8, -24)], [lamps[lamps.length - 1], new THREE.Vector3(4, GROUND_Y + 8, -24)]);
  for (const [a, b] of lines) {
    const depth = 0.4 + a.distanceTo(b) * 0.05;
    rope(g, sag(a, b, depth, 16));
    const n = Math.max(6, Math.round(a.distanceTo(b) / 0.7));
    for (let k = 1; k < n; k++) {
      const t = k / n;
      const flag = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.3, 3), mat(flags[k % flags.length]));
      flag.position.lerpVectors(a, b, t);
      flag.position.y -= Math.sin(t * Math.PI) * depth + 0.15;
      flag.rotation.x = Math.PI;
      flag.rotation.y = Math.atan2(b.x - a.x, b.z - a.z);
      g.add(flag);
    }
  }
  // Shophouses round the square on three sides (front row, a taller row behind, and a row each side), then the clock tower.
  const main = new Batch();
  const bodies: Ink[] = ['peach', 'mustard', 'pink', 'lilac', 'tealLight'];
  const trims: Ink[] = ['white', 'paperShade'];
  const awnings: Ink[] = ['red', 'teal', 'mustard', 'pink'];
  const row = (from: number, widths: number[], z: number, seed: number, minFloors = 2) => {
    const r = seeded(seed);
    let x = from;
    for (const w of widths) {
      const floors = minFloors + Math.floor(r() * 3);
      shophouse(main, x, z, w, floors, bodies[Math.floor(r() * bodies.length)], trims[Math.floor(r() * trims.length)], awnings[Math.floor(r() * awnings.length)], Math.floor(r() * 1e6));
      x += w;
    }
  };
  row(-40, [7, 6, 8, 6, 7], -24, 11); // left of the tower: -40 .. -6
  row(6, [8, 6, 7, 8, 6, 7], -24, 23); // right of the tower: 6 .. 48
  row(-36, [8, 9, 7, 8, 9, 8, 7, 9, 8, 7, 9], -34, 37, 3); // taller second row behind, fills the gaps
  clockTower(main, 0, -24);
  squareFurniture(g, main, rand);
  main.flush(g);
  shophouseRow(g, Math.PI / 2, new THREE.Vector3(-27, 0, -4), [6, 6, 6], 71); // left side: facade faces +x, runs toward -z
  shophouseRow(g, -Math.PI / 2, new THREE.Vector3(27, 0, -22), [6, 6, 6], 83); // right side: facade faces -x, runs toward +z
  skyline(g, -64);
}

/**
 * The place around the truck. Returns a group with `setSky(sky)` (the sun or moon, and the
 * lamps) and `update(time, rain)` (the place's moving things) in its userData.
 */
/**
 * Life on the lawns (owner, 9 Dec 2026: a flat green plate looked empty): tufts of grass in two sizes, wild flowers in drifts and
 * a few low shrubs, planted wherever the ground is really lawn: never on paving, under a building or a prop, or in the way
 * of the queue and the truck.
 */
function lawnLife(g: THREE.Group, id: PlaceId): void {
  const rand = seeded(hashId(id) * 31 + 5);
  const covered = coveredCells(g);
  const free = (x: number, z: number) => !isCovered(covered, x, z) && distanceToQueuePath(x, z, id) > 1.4 && !(x > -9 && x < 4 && z > -3.2 && z < 3.2);
  const blade = (tiltX: number, tiltZ: number, h: number) => new THREE.ConeGeometry(0.045, h, 4).translate(0, h / 2, 0).rotateX(tiltX).rotateZ(tiltZ);
  const tuft = mergeGeometries([blade(0, 0, 0.42), blade(0.35, 0.2, 0.3), blade(-0.3, -0.35, 0.32), blade(0.25, -0.5, 0.26)].map((x) => x.toNonIndexed()));
  const count = 6500;
  const tufts = new THREE.InstancedMesh(tuft, new THREE.MeshLambertMaterial(), count);
  const m = new THREE.Matrix4();
  const colour = new THREE.Color();
  let placed = 0;
  for (let tries = 0; tries < 40000 && placed < count; tries++) {
    const x = (rand() - 0.5) * 90;
    const z = (rand() - 0.5) * 90 - 6;
    if (!free(x, z)) continue;
    m.compose(new THREE.Vector3(x, groundAt(x, z), z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rand() * 6.3, 0)), new THREE.Vector3().setScalar(0.7 + rand() * 0.9));
    tufts.setMatrixAt(placed, m);
    tufts.setColorAt(placed, colour.set(rand() < 0.5 ? RISO.grassDark : RISO.grass).multiplyScalar(0.9 + rand() * 0.3));
    placed++;
  }
  tufts.count = placed;
  tufts.frustumCulled = false;
  tufts.userData.noShadow = true;
  g.add(tufts);
  // Wild flowers in drifts of seven or so.
  const stem = new THREE.ConeGeometry(0.012, 0.3, 4).translate(0, 0.15, 0).toNonIndexed();
  const head = new THREE.IcosahedronGeometry(0.06, 0).scale(1, 0.7, 1).translate(0, 0.32, 0);
  const flower = mergeGeometries([stem, head]);
  const tones = [RISO.mustard, RISO.white, RISO.pink, RISO.lilac].map((hex) => new THREE.Color(hex));
  const flowerCount = 500;
  const flowers = new THREE.InstancedMesh(flower, new THREE.MeshLambertMaterial(), flowerCount);
  let bloom = 0;
  for (let k = 0; k < 120 && bloom < flowerCount; k++) {
    const cx = (rand() - 0.5) * 80;
    const cz = (rand() - 0.5) * 80 - 6;
    if (!free(cx, cz)) continue;
    const tone = tones[Math.floor(rand() * tones.length)];
    for (let j = 0; j < 7 && bloom < flowerCount; j++) {
      const x = cx + (rand() - 0.5) * 2.2;
      const z = cz + (rand() - 0.5) * 2.2;
      if (!free(x, z)) continue;
      m.compose(new THREE.Vector3(x, groundAt(x, z), z), new THREE.Quaternion(), new THREE.Vector3().setScalar(0.8 + rand() * 0.5));
      flowers.setMatrixAt(bloom, m);
      flowers.setColorAt(bloom, tone);
      bloom++;
    }
  }
  flowers.count = bloom;
  flowers.frustumCulled = false;
  flowers.userData.noShadow = true;
  g.add(flowers);
  // A few low shrubs and clumps, each its own size, standing apart.
  const spots: [number, number][] = [];
  for (let tries = 0; tries < 400 && spots.length < 26; tries++) {
    const x = (rand() - 0.5) * 80;
    const z = (rand() - 0.5) * 80 - 6;
    if (!free(x, z) || !free(x + 1, z) || !free(x - 1, z) || !free(x, z + 1) || !free(x, z - 1) || spots.some(([sx, sz]) => Math.hypot(sx - x, sz - z) < 4)) continue;
    spots.push([x, z]);
    const b = new THREE.Group();
    b.position.set(x, groundAt(x, z), z);
    bush(b, 0.6 + rand() * 0.6);
    b.userData.noShadow = false;
    g.add(b);
  }
}

export function buildPlace(id: PlaceId): THREE.Group {
  building = id;
  spots = [];
  const g = new THREE.Group();
  const rand = seeded(id.length * 7919 + id.charCodeAt(0));
  const animations: Animate[] = [];
  if (id === 'park') park(g, animations);
  else if (id === 'skatepark') skatepark(g, animations, rand);
  else if (id === 'school') school(g, animations, rand);
  else if (id === 'harbour') harbour(g, animations, rand);
  else square(g, animations, rand);
  behindTheTruck(g, id, seeded(hashId(id) * 104729 + 17));
  for (const p of [...PLACE_PROPS[id], ...BACK_PROPS[id]]) {
    const animate = buildProp(g, p, rand);
    if (animate) animations.push(animate);
    const foot = FOOTPRINT[p.kind];
    if (foot) stand(p.x, p.z, foot[0] * (p.size ?? 1), foot[1] * (p.size ?? 1), p.yaw ?? 0);
  }
  if (id === 'skatepark' || id === 'school' || id === 'square') lawnLife(g, id);
  g.userData.solids = solidsOf(g, groundAt); // what people must not walk into (solids.ts), measured before the models are merged
  g.userData.tidied = tidyTrees(g); // no tree on a road or growing through a building (tidy.ts)
  // String lights between neighbouring lamps, everywhere a place has lamps (owner, 8 Dec 2026: one lone run near the truck looked
  // like a mistake; every group of lamps in a place is strung the same way).
  const lamps: { x: number; z: number }[] = [...PLACE_PROPS[id], ...BACK_PROPS[id]].filter((p) => p.kind === 'lamp');
  if (id === 'park') for (let x = -24; x <= 24; x += 8) lamps.push({ x, z: 9 }); // the footpath's lamps (behindTheTruck)
  for (const run of lampRuns(lamps, 12, crossesTruck)) stringLights(g, run.map((l) => new THREE.Vector3(l.x, groundAt(l.x, l.z) + 3.3, l.z)));
  if (spots.length) g.add(contactShadows(spots));

  // The sun, which crosses the sky over the day, and the moon at night.
  const sunMaterial = new THREE.MeshBasicMaterial({ color: inkColour('mustard'), fog: false });
  const sun = new THREE.Mesh(new THREE.CircleGeometry(6, 24), sunMaterial);
  sun.userData.noShadow = true; // it hangs between the light and the ground: it would cast a big round shadow
  g.add(sun);
  g.userData.setSky = (sky: Sky) => {
    const distance = 90;
    const up = (sky.elevation * Math.PI) / 180;
    sun.position.set(sky.across * 70, GROUND_Y + Math.sin(up) * distance, -distance * Math.cos(up));
    sun.lookAt(0, GROUND_Y + 1, 0);
    sun.visible = sky.elevation > -6 || sky.lamps > 0.95;
    if (sky.lamps > 0.95) sun.position.set(-30, GROUND_Y + 35, -80); // the moon
    sunMaterial.color.set(sky.disc);
    lampMaterials.mustard.color.copy(LAMP_OFF).lerp(LAMP_ON.mustard, sky.lamps);
    lampMaterials.red.color.copy(LAMP_OFF).lerp(LAMP_ON.red, sky.lamps);
  };
  g.userData.update = (time: number, rain: number) => {
    for (const a of animations) a(time, rain);
  };
  return g;
}
