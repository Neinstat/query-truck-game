/**
 * Low-poly models for the food truck, built from boxes, cylinders and spheres in the palette
 * (art/riso.ts), flat-shaded. ⚠ PLACEHOLDER models (docs/ASSETS.md): to be replaced by CC0 3D
 * packs later.
 */
import * as THREE from 'three';
import type { Ink } from '../art/riso';
import { inkColour } from './colour';
import { truckLook } from './look';
import { dirtyBlock } from './textures';
import { CLOCK3D, LAYOUT, TRUCK, type Box3 } from './world';

const materials = new Map<Ink, THREE.MeshLambertMaterial>();
export function mat(ink: Ink): THREE.MeshLambertMaterial {
  let m = materials.get(ink);
  if (!m) materials.set(ink, (m = new THREE.MeshLambertMaterial({ color: inkColour(ink), flatShading: true })));
  return m;
}

/** A box from min/max corners. */
export function block(parent: THREE.Object3D, ink: Ink, b: Box3 | [number, number, number, number, number, number]): THREE.Mesh {
  const [x1, y1, z1, x2, y2, z2] = Array.isArray(b) ? b : [b.min.x, b.min.y, b.min.z, b.max.x, b.max.y, b.max.z];
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(Math.abs(x2 - x1), Math.abs(y2 - y1), Math.abs(z2 - z1)), mat(ink));
  mesh.position.set((x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2);
  parent.add(mesh);
  return mesh;
}

const HX = TRUCK.length / 2;
const HZ = TRUCK.depth / 2;
const H = TRUCK.height;
const T = 0.08; // wall thickness

// ── The truck ─────────────────────────────────────────────────────────────────────────

/**
 * The espresso machine on the back counter, a different machine at every tier (7.2, redrawn in 9.20 so the shape
 * changes, not only the colour): 0 a dented old lever machine with a copper boiler and a leaking tray, 1 a red
 * semi-automatic one with a dome boiler, a gauge and a cup rail, 2 a big chrome two-group machine with a display,
 * a steam wand, a hot-water tap and cups warming on top.
 */
function espressoMachine(g: THREE.Group, c: Box3): void {
  const tier = truckLook().machine;
  const cx = (c.min.x + c.max.x) / 2;
  const cylinder = (ink: Ink, r: number, h: number, x: number, y: number, z: number, axis: 'y' | 'x' | 'z' = 'y', seg = 12) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg), mat(ink));
    if (axis === 'x') m.rotation.z = Math.PI / 2;
    if (axis === 'z') m.rotation.x = Math.PI / 2;
    m.position.set(x, y, z);
    g.add(m);
    return m;
  };
  if (tier === 0) {
    // A squat, dented box, with a copper boiler lying on top, a lever and a drip tray that leaks.
    block(g, 'inkSoft', [c.min.x + 0.04, c.min.y + 0.06, c.min.z + 0.05, c.max.x - 0.1, c.min.y + 0.36, c.max.z - 0.1]);
    block(g, 'redDark', [c.min.x + 0.08, c.min.y + 0.14, c.min.z + 0.03, c.min.x + 0.22, c.min.y + 0.26, c.min.z + 0.05]);
    block(g, 'ink', [c.max.x - 0.24, c.min.y + 0.2, c.min.z + 0.03, c.max.x - 0.12, c.min.y + 0.24, c.min.z + 0.05]);
    cylinder('wood', 0.1, 0.4, cx - 0.03, c.min.y + 0.47, (c.min.z + c.max.z) / 2, 'x');
    cylinder('mustardDark', 0.025, 0.42, cx - 0.03, c.min.y + 0.58, (c.min.z + c.max.z) / 2, 'x', 6);
    const lever = block(g, 'ink', [-0.012, 0, -0.012, 0.012, 0.3, 0.012]);
    lever.position.set(c.max.x - 0.14, c.min.y + 0.4, c.min.z + 0.12);
    lever.rotation.z = -0.5;
    block(g, 'ink', [c.max.x - 0.2, c.min.y + 0.66, c.min.z + 0.1, c.max.x - 0.1, c.min.y + 0.7, c.min.z + 0.14]);
    block(g, 'concrete', [c.min.x + 0.1, c.min.y, c.min.z + 0.01, c.max.x - 0.14, c.min.y + 0.05, c.min.z + 0.16]);
    block(g, 'ink', [c.min.x + 0.26, c.min.y + 0.06, c.min.z + 0.01, c.min.x + 0.32, c.min.y + 0.2, c.min.z + 0.05]);
    block(g, 'wood', [c.min.x + 0.24, c.min.y + 0.05, c.min.z + 0.02, c.min.x + 0.34, c.min.y + 0.056, c.min.z + 0.14]);
  } else if (tier === 1) {
    // A red box with a rounded dome boiler, a pressure gauge, one group head with its handle, and a cup rail.
    block(g, 'red', [c.min.x, c.min.y + 0.04, c.min.z + 0.02, c.max.x, c.min.y + 0.4, c.max.z - 0.02]);
    block(g, 'paperShade', [c.min.x + 0.04, c.min.y, c.min.z + 0.0, c.max.x - 0.04, c.min.y + 0.04, c.min.z + 0.2]);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat('redDark'));
    dome.scale.set(1.35, 1, 0.9);
    dome.position.set(cx, c.min.y + 0.4, (c.min.z + c.max.z) / 2 + 0.02);
    g.add(dome);
    cylinder('white', 0.055, 0.02, cx, c.min.y + 0.31, c.min.z + 0.005, 'z');
    block(g, 'ink', [cx - 0.012, c.min.y + 0.3, c.min.z - 0.008, cx + 0.012, c.min.y + 0.32, c.min.z]);
    cylinder('inkSoft', 0.055, 0.06, cx, c.min.y + 0.17, c.min.z - 0.01, 'y', 10);
    block(g, 'ink', [cx - 0.015, c.min.y + 0.16, c.min.z - 0.17, cx + 0.015, c.min.y + 0.2, c.min.z - 0.03]);
    block(g, 'white', [c.min.x + 0.06, c.min.y + 0.52, c.min.z + 0.06, c.max.x - 0.06, c.min.y + 0.535, c.max.z - 0.1]);
    for (const x of [cx - 0.12, cx + 0.04]) block(g, 'tealLight', [x, c.min.y + 0.535, c.min.z + 0.1, x + 0.07, c.min.y + 0.6, c.min.z + 0.17]);
    block(g, 'ink', [c.max.x - 0.03, c.min.y + 0.1, c.min.z + 0.08, c.max.x + 0.04, c.min.y + 0.14, c.min.z + 0.12]);
  } else {
    // Chrome: a wide body with two group heads, a display, a steam wand, a water tap, and cups warming on top.
    block(g, 'white', [c.min.x - 0.03, c.min.y + 0.04, c.min.z, c.max.x + 0.03, c.min.y + 0.46, c.max.z - 0.01]);
    block(g, 'concrete', [c.min.x - 0.02, c.min.y + 0.4, c.min.z - 0.01, c.max.x + 0.02, c.min.y + 0.45, c.min.z + 0.01]);
    block(g, 'inkSoft', [c.min.x - 0.02, c.min.y, c.min.z - 0.02, c.max.x + 0.02, c.min.y + 0.04, c.min.z + 0.22]);
    block(g, 'ink', [c.min.x + 0.08, c.min.y + 0.3, c.min.z - 0.012, c.max.x - 0.08, c.min.y + 0.37, c.min.z]);
    block(g, 'tealLight', [c.min.x + 0.1, c.min.y + 0.32, c.min.z - 0.018, c.min.x + 0.3, c.min.y + 0.35, c.min.z - 0.012]);
    block(g, 'mustard', [c.max.x - 0.18, c.min.y + 0.32, c.min.z - 0.018, c.max.x - 0.12, c.min.y + 0.35, c.min.z - 0.012]);
    for (const x of [c.min.x + 0.16, c.max.x - 0.16]) {
      cylinder('concrete', 0.05, 0.07, x, c.min.y + 0.2, c.min.z - 0.01, 'y', 10);
      block(g, 'ink', [x - 0.014, c.min.y + 0.18, c.min.z - 0.19, x + 0.014, c.min.y + 0.215, c.min.z - 0.04]);
      block(g, 'white', [x - 0.04, c.min.y + 0.06, c.min.z - 0.1, x + 0.04, c.min.y + 0.12, c.min.z - 0.02]);
    }
    block(g, 'ink', [c.max.x + 0.035, c.min.y + 0.1, c.min.z + 0.1, c.max.x + 0.1, c.min.y + 0.4, c.min.z + 0.13]);
    block(g, 'concrete', [c.max.x + 0.04, c.min.y + 0.08, c.min.z + 0.095, c.max.x + 0.095, c.min.y + 0.12, c.min.z + 0.2]);
    block(g, 'white', [c.min.x - 0.01, c.min.y + 0.46, c.min.z + 0.05, c.max.x + 0.01, c.min.y + 0.48, c.max.z - 0.08]);
    block(g, 'concrete', [c.min.x - 0.012, c.min.y + 0.55, c.min.z + 0.05, c.max.x + 0.01, c.min.y + 0.565, c.min.z + 0.07]);
    for (let i = 0; i < 4; i++) block(g, 'white', [c.min.x + 0.07 + i * 0.14, c.min.y + 0.48, c.min.z + 0.09, c.min.x + 0.14 + i * 0.14, c.min.y + 0.55, c.min.z + 0.16]);
  }
}

/**
 * The kitchen (9.20, owner: it is a food and drink truck, so it needs a sink and a fryer): a sink unit at the front
 * right, a fryer unit at the back right, and wall cabinets hung high on the back wall instead of tall shelves.
 * Every one has three tiers that change the shape, not only the colour.
 */
const KX1 = 1.9;
const KX2 = HX - 0.05;

function cabinetBody(g: THREE.Group, z1: number, z2: number, doorZ: number, top = 0.91): void {
  block(g, 'wood', [KX1, 0, z1, KX2, top, z2]);
  block(g, 'woodDark', [KX1, 0, z1 < 0 ? z2 - 0.001 : z1 - 0.001, KX2, 0.08, z1 < 0 ? z2 + 0.012 : z1]);
  for (const [a, b] of [[KX1 + 0.06, KX1 + 0.5], [KX1 + 0.56, KX1 + 1.0]]) {
    block(g, 'woodDark', [a, 0.14, doorZ < 0 ? doorZ : doorZ - 0.012, b, top - 0.07, doorZ < 0 ? doorZ + 0.012 : doorZ]);
    block(g, 'mustard', [a + 0.36, 0.4, doorZ < 0 ? doorZ + 0.014 : doorZ - 0.026, a + 0.4, 0.54, doorZ < 0 ? doorZ + 0.026 : doorZ - 0.014]);
  }
}

function sink(g: THREE.Group): void {
  const tier = truckLook().sink;
  const z1 = -HZ;
  const z2 = -HZ + 0.5;
  cabinetBody(g, z1, z2, z2, 0.74);
  const top: Ink = tier === 0 ? 'woodDark' : 'white';
  // The top with the basin(s) cut out: pieces round each hole.
  const holes: [number, number][] = tier === 2 ? [[KX1 + 0.1, KX1 + 0.5], [KX1 + 0.56, KX1 + 0.96]] : [[KX1 + 0.15, KX1 + 0.75]];
  const hz1 = z1 + 0.1;
  const hz2 = z2 - 0.12;
  let x = KX1;
  for (const [a, b] of holes) {
    block(g, top, [x, 0.74, z1, a, 0.95, z2]);
    block(g, top, [a, 0.74, z1, b, 0.95, hz1]);
    block(g, top, [a, 0.74, hz2, b, 0.95, z2]);
    // The basin's floor: rusty enamel, or steel, with a plug hole.
    if (tier === 0) dirtyBlock(g, 'rust', [a, 0.7, hz1, b, 0.78, hz2], 0.6, 0x9a6a40);
    else block(g, 'concrete', [a, 0.7, hz1, b, 0.78, hz2]);
    block(g, 'ink', [(a + b) / 2 - 0.03, 0.78, (hz1 + hz2) / 2 - 0.03, (a + b) / 2 + 0.03, 0.785, (hz1 + hz2) / 2 + 0.03]);
    x = b;
  }
  block(g, top, [x, 0.74, z1, KX2, 0.95, z2]);
  const tapX = tier === 2 ? KX1 + 0.53 : KX1 + 0.45;
  const tapZ = z1 + 0.06;
  const pipe = (r: number, h: number, px: number, py: number, pz: number, ink: Ink) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 8), mat(ink));
    m.position.set(px, py, pz);
    g.add(m);
  };
  if (tier === 0) {
    // A bent tap with a drip, and a sponge on the edge.
    pipe(0.022, 0.26, tapX, 1.08, tapZ, 'concrete');
    block(g, 'concrete', [tapX - 0.02, 1.2, tapZ, tapX + 0.02, 1.24, tapZ + 0.18]);
    block(g, 'tealLight', [tapX - 0.006, 1.1, tapZ + 0.17, tapX + 0.006, 1.16, tapZ + 0.18]);
    block(g, 'mustard', [KX1 + 0.85, 0.95, z1 + 0.12, KX1 + 0.97, 0.99, z1 + 0.22]);
    block(g, 'redDark', [tapX - 0.05, 1.12, tapZ - 0.03, tapX + 0.05, 1.15, tapZ + 0.03]);
  } else if (tier === 1) {
    pipe(0.025, 0.2, tapX, 1.05, tapZ, 'white');
    block(g, 'white', [tapX - 0.025, 1.15, tapZ - 0.02, tapX + 0.025, 1.19, tapZ + 0.2]);
    block(g, 'red', [tapX + 0.05, 0.98, tapZ - 0.015, tapX + 0.1, 1.02, tapZ + 0.015]);
    block(g, 'tealLight', [tapX - 0.1, 0.98, tapZ - 0.015, tapX - 0.05, 1.02, tapZ + 0.015]);
    block(g, 'tealLight', [KX1, 0.95, z1 + 0.001, KX2, 1.15, z1 + 0.012]);
  } else {
    // A low gooseneck, a spray hose on its hook, a draining board with grooves and a soap bottle (nothing rises above the pinboard).
    pipe(0.022, 0.22, tapX, 1.06, tapZ, 'white');
    block(g, 'white', [tapX - 0.02, 1.15, tapZ, tapX + 0.02, 1.19, tapZ + 0.22]);
    block(g, 'white', [tapX - 0.02, 1.08, tapZ + 0.2, tapX + 0.02, 1.15, tapZ + 0.24]);
    block(g, 'ink', [tapX + 0.07, 1.0, tapZ - 0.02, tapX + 0.09, 1.12, tapZ]);
    block(g, 'red', [tapX + 0.065, 1.12, tapZ - 0.03, tapX + 0.095, 1.17, tapZ + 0.0]);
    for (let i = 0; i < 6; i++) block(g, 'concrete', [KX1 + 1.0 - 0.0, 0.95, z1 + 0.06 + i * 0.07, KX2 - 0.0, 0.956, z1 + 0.075 + i * 0.07]);
    block(g, 'pink', [KX1 + 0.04, 0.95, z2 - 0.14, KX1 + 0.1, 1.08, z2 - 0.08]);
    block(g, 'tealLight', [KX1, 0.95, z1 + 0.001, KX2, 1.12, z1 + 0.012]);
    block(g, 'tealDark', [KX1, 1.12, z1 + 0.001, KX2, 1.15, z1 + 0.02]);
  }
}

function fryer(g: THREE.Group): void {
  const tier = truckLook().fryer;
  const z1 = HZ - 0.5;
  const z2 = HZ;
  cabinetBody(g, z1, z2, z1);
  block(g, tier === 0 ? 'woodDark' : 'concrete', [KX1, 0.91, z1, KX2, 0.95, z2]);
  const cyl = (ink: Ink, r: number, h: number, px: number, py: number, pz: number, seg = 12) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg), mat(ink));
    m.position.set(px, py, pz);
    g.add(m);
  };
  const cz = (z1 + z2) / 2 + 0.03;
  if (tier === 0) {
    // A camping hob with a blackened pan, a gas bottle and a wooden spoon.
    block(g, 'inkSoft', [KX1 + 0.25, 0.95, cz - 0.17, KX1 + 0.75, 1.0, cz + 0.17]);
    cyl('ink', 0.13, 0.06, KX1 + 0.5, 1.05, cz);
    block(g, 'ink', [KX1 + 0.62, 1.04, cz - 0.015, KX1 + 0.95, 1.07, cz + 0.015]);
    cyl('grime', 0.11, 0.01, KX1 + 0.5, 1.085, cz);
    cyl('red', 0.07, 0.24, KX1 + 0.88, 1.07, z2 - 0.1);
    block(g, 'wood', [KX1 + 0.2, 1.0, cz + 0.12, KX1 + 0.23, 1.2, cz + 0.15]);
  } else {
    const units: [number, number][] = tier === 1 ? [[KX1 + 0.12, KX1 + 0.62]] : [[KX1 + 0.06, KX1 + 0.5], [KX1 + 0.56, KX1 + 1.0]];
    for (const [a, b] of units) {
      block(g, 'concrete', [a, 0.95, z1 + 0.06, b, 1.22, z2 - 0.06]);
      block(g, 'inkSoft', [a - 0.01, 1.22, z1 + 0.05, b + 0.01, 1.26, z2 - 0.05]);
      block(g, 'ink', [a + 0.08, 1.16, z1 + 0.04, b - 0.08, 1.19, z1 + 0.06]);
      block(g, 'ink', [(a + b) / 2 - 0.012, 1.0, z1 - 0.09, (a + b) / 2 + 0.012, 1.04, z1 + 0.06]);
      block(g, 'ink', [(a + b) / 2 - 0.05, 0.98, z1 - 0.13, (a + b) / 2 + 0.05, 1.06, z1 - 0.09]);
      block(g, 'red', [a + 0.03, 1.02, z1 + 0.04, a + 0.07, 1.1, z1 + 0.06]);
      block(g, 'tealLight', [b - 0.07, 1.02, z1 + 0.04, b - 0.03, 1.1, z1 + 0.06]);
    }
    if (tier === 2) {
      // A steel splashback behind the fryers (kept low: the calendar above stays free).
      block(g, 'concrete', [KX1, 0.95, z2 - 0.012, KX2, 1.2, z2 - 0.001]);
    }
  }
}

function wallCabinets(g: THREE.Group): void {
  const tier = truckLook().cabinets;
  if (tier === 0) return;
  const spans: [number, number][] = tier === 1 ? [[-2.3, -0.25]] : [[-2.4, -0.25], [0.25, 1.9]];
  const z1 = HZ - 0.3;
  for (const [a, b] of spans) {
    block(g, 'wood', [a, 2.1, z1, b, 2.38, HZ - 0.004]);
    const doors = Math.round((b - a) / 0.5);
    const w = (b - a) / doors;
    for (let i = 0; i < doors; i++) {
      const x1 = a + i * w + 0.03;
      const x2 = a + (i + 1) * w - 0.03;
      if (tier === 2) {
        block(g, 'woodDark', [x1, 2.13, z1 - 0.012, x2, 2.35, z1]);
        block(g, 'tealLight', [x1 + 0.03, 2.16, z1 - 0.016, x2 - 0.03, 2.32, z1 - 0.012]);
        // Rows of tins and jars seen through the glass.
        for (let k = 0; k < 3; k++) block(g, (['red', 'mustard', 'teal'] as const)[(i + k) % 3], [x1 + 0.06 + k * 0.1, 2.17, z1 + 0.02, x1 + 0.12 + k * 0.1, 2.27 + (k % 2) * 0.03, z1 + 0.09]);
      } else {
        block(g, 'woodDark', [x1, 2.13, z1 - 0.012, x2, 2.35, z1]);
      }
      block(g, 'mustard', [x2 - 0.05, 2.14, z1 - 0.026, x2 - 0.03, 2.22, z1 - 0.014]);
    }
  }
}

/** The coffee grinder beside the machine (9.20): a hand grinder, an electric one, or a pro one. */
function grinder(g: THREE.Group): void {
  const tier = truckLook().grinder;
  const x = -1.43;
  const z = HZ - 0.22;
  const cyl = (ink: Ink, r0: number, r1: number, h: number, y: number, seg = 10) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, h, seg), mat(ink));
    m.position.set(x, y + h / 2, z);
    g.add(m);
  };
  const y0 = 0.95;
  if (tier === 0) {
    block(g, 'wood', [x - 0.1, y0, z - 0.1, x + 0.1, y0 + 0.2, z + 0.1]);
    block(g, 'woodDark', [x - 0.07, y0 + 0.04, z - 0.105, x + 0.07, y0 + 0.1, z - 0.1]);
    block(g, 'ink', [x - 0.08, y0 + 0.2, z - 0.08, x + 0.08, y0 + 0.215, z + 0.08]);
    block(g, 'ink', [x - 0.012, y0 + 0.215, z - 0.012, x + 0.012, y0 + 0.33, z + 0.012]);
    block(g, 'ink', [x - 0.012, y0 + 0.33, z - 0.012, x + 0.13, y0 + 0.345, z + 0.012]);
    block(g, 'red', [x + 0.12, y0 + 0.345, z - 0.02, x + 0.145, y0 + 0.4, z + 0.02]);
  } else if (tier === 1) {
    block(g, 'inkSoft', [x - 0.1, y0, z - 0.1, x + 0.1, y0 + 0.05, z + 0.1]);
    block(g, 'ink', [x - 0.07, y0 + 0.05, z - 0.08, x + 0.07, y0 + 0.3, z + 0.08]);
    cyl('tealLight', 0.05, 0.1, 0.17, y0 + 0.3);
    cyl('woodDark', 0.1, 0.1, 0.02, y0 + 0.47);
    block(g, 'red', [x - 0.02, y0 + 0.18, z - 0.088, x + 0.02, y0 + 0.22, z - 0.08]);
    block(g, 'white', [x - 0.05, y0 + 0.07, z - 0.12, x + 0.05, y0 + 0.1, z - 0.08]);
  } else {
    block(g, 'concrete', [x - 0.11, y0, z - 0.11, x + 0.11, y0 + 0.06, z + 0.11]);
    block(g, 'white', [x - 0.085, y0 + 0.06, z - 0.09, x + 0.085, y0 + 0.34, z + 0.09]);
    block(g, 'ink', [x - 0.06, y0 + 0.24, z - 0.095, x + 0.06, y0 + 0.31, z - 0.09]);
    block(g, 'tealLight', [x - 0.05, y0 + 0.26, z - 0.1, x + 0.01, y0 + 0.29, z - 0.095]);
    cyl('tealLight', 0.07, 0.115, 0.22, y0 + 0.34, 12);
    cyl('woodDark', 0.115, 0.115, 0.03, y0 + 0.56, 12);
    block(g, 'concrete', [x - 0.03, y0 + 0.08, z - 0.14, x + 0.03, y0 + 0.2, z - 0.09]);
  }
}

/** Herb pots on the back counter (7.2b): one at the first tier, two at the second. */
function plants(g: THREE.Group): void {
  const tier = truckLook().plants;
  if (tier === 0) return;
  const pots: [number, number][] = tier === 1 ? [[0.9, HZ - 0.25]] : [[0.9, HZ - 0.25], [1.5, HZ - 0.25]];
  for (const [x, z] of pots) {
    block(g, 'redDark', [x - 0.09, 0.95, z - 0.09, x + 0.09, 1.1, z + 0.09]);
    block(g, 'grass', [x - 0.07, 1.1, z - 0.07, x + 0.07, 1.2, z + 0.07]);
    block(g, 'grassDark', [x - 0.04, 1.2, z - 0.04, x + 0.04, 1.26, z + 0.04]);
    block(g, 'grass', [x - 0.12, 1.12, z - 0.02, x - 0.07, 1.16, z + 0.02]);
    block(g, 'grass', [x + 0.07, 1.12, z - 0.02, x + 0.12, 1.16, z + 0.02]);
  }
}

/**
 * The till on the front counter by upgrade tier (9.7): 0 a pad of paper notes, 1 the tablet on its
 * stand, 2 a computer with a monitor and a keyboard. It is always the "tablet" object.
 */
function till(g: THREE.Group): void {
  const tier = truckLook().till;
  const t = LAYOUT.tablet;
  const cx = (t.min.x + t.max.x) / 2;
  const cz = (t.min.z + t.max.z) / 2;
  if (tier === 0) {
    // A clipboard and a few loose, curling sheets.
    const pad = new THREE.Group();
    block(pad, 'woodDark', [-0.16, -0.12, -0.01, 0.16, 0.12, 0.01]);
    block(pad, 'paper', [-0.14, -0.1, 0.01, 0.14, 0.1, 0.018]);
    for (let i = 0; i < 4; i++) block(pad, 'inkSoft', [-0.11, 0.06 - i * 0.045, 0.018, 0.02 + (i % 2) * 0.07, 0.068 - i * 0.045, 0.021]);
    block(pad, 'red', [0.06, -0.09, 0.018, 0.12, -0.07, 0.021]);
    pad.position.set(cx, t.min.y + 0.1, cz);
    pad.rotation.x = -1.0;
    g.add(pad);
    block(g, 'paperShade', [cx + 0.18, t.min.y, cz - 0.1, cx + 0.3, t.min.y + 0.012, cz + 0.02]);
    return;
  }
  if (tier === 2) {
    // A monitor on a neck, and a keyboard lying in front of it.
    block(g, 'ink', [cx - 0.12, t.min.y, cz - 0.05, cx + 0.12, t.min.y + 0.03, cz + 0.07]);
    block(g, 'inkSoft', [cx - 0.03, t.min.y + 0.03, cz - 0.01, cx + 0.03, t.min.y + 0.2, cz + 0.02]);
    const screen = new THREE.Group();
    block(screen, 'ink', [-0.27, -0.16, -0.015, 0.27, 0.16, 0.015]);
    block(screen, 'tealDark', [-0.25, -0.14, 0.015, 0.25, 0.14, 0.02]);
    block(screen, 'mustard', [-0.22, 0.07, 0.02, -0.04, 0.095, 0.022]);
    for (let i = 0; i < 3; i++) block(screen, 'tealLight', [-0.22, 0.03 - i * 0.045, 0.02, 0.12 - i * 0.05, 0.048 - i * 0.045, 0.022]);
    block(screen, 'pink', [0.14, -0.12, 0.02, 0.22, 0.04, 0.022]);
    screen.position.set(cx, t.min.y + 0.36, cz + 0.02);
    screen.rotation.x = -0.12;
    g.add(screen);
    block(g, 'inkSoft', [cx - 0.2, t.min.y, cz + 0.14, cx + 0.2, t.min.y + 0.025, cz + 0.24]);
    block(g, 'paperShade', [cx - 0.18, t.min.y + 0.025, cz + 0.15, cx + 0.18, t.min.y + 0.03, cz + 0.23]);
    return;
  }
  // Tablet (POS) on a stand, tilted towards the player.
  block(g, 'ink', [t.min.x + 0.15, t.min.y, t.min.z + 0.06, t.max.x - 0.15, t.min.y + 0.08, t.max.z - 0.06]);
  const tablet = new THREE.Group();
  block(tablet, 'ink', [-0.18, -0.12, -0.012, 0.18, 0.12, 0.012]);
  block(tablet, 'tealDark', [-0.16, -0.1, 0.012, 0.16, 0.1, 0.016]);
  block(tablet, 'mustard', [-0.13, 0.05, 0.016, -0.02, 0.065, 0.018]);
  block(tablet, 'tealLight', [-0.13, 0.02, 0.016, 0.1, 0.03, 0.018]);
  block(tablet, 'tealLight', [-0.13, -0.01, 0.016, 0.06, 0.0, 0.018]);
  tablet.position.set(cx, t.min.y + 0.14, cz);
  tablet.rotation.x = -0.5;
  g.add(tablet);
}

/**
 * The menu board by state (9.7): 0 worn (faded, scribbled, a curling corner), 1 clean (black
 * board, plain lines), 2 good (coloured heading and prices), 3 modern (a glowing screen menu).
 */
function menuBoard(g: THREE.Group): void {
  const tier = truckLook().board;
  const m = LAYOUT.menuBoard;
  const frame = tier === 3 ? 'white' : 'woodDark';
  block(g, frame, [m.min.x - 0.04, m.min.y - 0.04, m.min.z - 0.01, m.max.x + 0.04, m.max.y + 0.04, m.max.z]);
  const face = tier === 0 ? 'paperShade' : tier === 3 ? 'inkSoft' : 'ink';
  block(g, face, [m.min.x, m.min.y, m.min.z - 0.02, m.max.x, m.max.y, m.max.z - 0.005]);
  const z0 = m.min.z - 0.03;
  const z1 = m.min.z - 0.02;
  if (tier === 0) {
    // Faint scribbles, a stain and a torn-off corner.
    for (let i = 0; i < 4; i++) block(g, 'inkSoft', [m.min.x + 0.08, m.max.y - 0.2 - i * 0.13, z0, m.min.x + 0.3 + (i % 3) * 0.14, m.max.y - 0.17 - i * 0.13, z1]);
    block(g, 'wood', [m.min.x + 0.45, m.min.y + 0.15, z0, m.min.x + 0.7, m.min.y + 0.3, z1]);
    block(g, 'woodDark', [m.max.x - 0.12, m.max.y - 0.12, z0, m.max.x, m.max.y, z1]);
    return;
  }
  if (tier === 1) {
    for (let i = 0; i < 5; i++) block(g, 'paper', [m.min.x + 0.08, m.max.y - 0.2 - i * 0.12, z0, m.min.x + 0.45 + (i % 3) * 0.12, m.max.y - 0.17 - i * 0.12, z1]);
    return;
  }
  block(g, tier === 3 ? 'tealLight' : 'mustard', [m.min.x + 0.2, m.max.y - 0.14, z0, m.max.x - 0.2, m.max.y - 0.1, z1]);
  for (let i = 0; i < 5; i++) {
    const y = m.max.y - 0.24 - i * 0.1;
    block(g, tier === 3 ? 'tealLight' : 'paper', [m.min.x + 0.08, y, z0, m.min.x + 0.45 + (i % 3) * 0.12, y + 0.03, z1]);
    block(g, i % 2 ? 'pink' : tier === 3 ? 'mustard' : 'tealLight', [m.max.x - 0.22, y, z0, m.max.x - 0.08, y + 0.03, z1]);
  }
  if (tier === 3) block(g, 'tealLight', [m.min.x + 0.02, m.min.y + 0.02, z0, m.max.x - 0.02, m.min.y + 0.05, z1]);
}

/**
 * The driver's cab, seen through the opening in the left end wall (9.8): a dashboard with
 * gauges, a steering wheel, two seats, a gear lever and a hanging air freshener. You can look at
 * it but not walk in. The cab shell and the windscreen are built in exterior.ts.
 */
function cockpit(g: THREE.Group): void {
  const front = -HX - T - 1.15; // the cab's front (exterior.ts)
  // The cab floor and a mat under the pedals.
  block(g, 'woodDark', [front + 0.04, -0.09, -HZ + 0.02, -HX, 0, HZ - 0.02]);
  block(g, 'inkSoft', [front + 0.2, 0, 0.0, front + 0.6, 0.012, 0.6]);
  // The dashboard, low and long, under the windscreen, with a glovebox and gauges.
  block(g, 'inkSoft', [front + 0.04, 0.78, -HZ + 0.04, front + 0.3, 1.02, HZ - 0.04]);
  block(g, 'ink', [front + 0.3, 0.98, -HZ + 0.04, front + 0.34, 1.02, HZ - 0.04]);
  block(g, 'woodDark', [front + 0.3, 0.8, -0.9, front + 0.32, 0.95, -0.2]);
  block(g, 'tealLight', [front + 0.3, 0.88, 0.1, front + 0.32, 0.96, 0.3]);
  for (const z of [0.56, 0.68]) block(g, 'mustard', [front + 0.3, 0.88, z - 0.05, front + 0.32, 0.93, z + 0.05]);
  block(g, 'red', [front + 0.3, 0.86, 0.75, front + 0.32, 0.92, 0.8]);
  // The steering wheel on its column, tilted towards the driver.
  const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.022, 6, 18), mat('ink'));
  wheel.position.set(front + 0.5, 0.98, 0.4);
  wheel.rotation.y = Math.PI / 2;
  wheel.rotation.x = 0.35;
  g.add(wheel);
  block(g, 'inkSoft', [front + 0.34, 0.9, 0.38, front + 0.5, 0.94, 0.42]);
  block(g, 'mustard', [front + 0.495, 0.95, 0.37, front + 0.51, 1.01, 0.43]);
  // Two seats (the driver's and a passenger's), facing the windscreen.
  for (const z of [0.4, -0.4]) {
    block(g, 'redDark', [front + 0.72, 0.38, z - 0.22, front + 1.05, 0.5, z + 0.22]);
    block(g, 'red', [front + 1.02, 0.5, z - 0.22, front + 1.09, 1.2, z + 0.22]);
    block(g, 'redDark', [front + 0.99, 1.0, z - 0.12, front + 1.07, 1.3, z + 0.12]);
    block(g, 'inkSoft', [front + 0.8, 0, z - 0.04, front + 0.95, 0.38, z + 0.04]);
  }
  // A gear lever and the handbrake between the seats.
  block(g, 'ink', [front + 0.55, 0.0, -0.02, front + 0.65, 0.4, 0.02]);
  block(g, 'mustard', [front + 0.54, 0.4, -0.04, front + 0.66, 0.46, 0.04]);
  // The rear-view mirror and a pink air freshener swinging from it (an easter egg: a tiny dice).
  block(g, 'ink', [front + 0.12, 1.88, -0.1, front + 0.16, 1.94, 0.1]);
  block(g, 'pink', [front + 0.12, 1.66, 0.0, front + 0.17, 1.8, 0.06]);
  // A paper cup left on the passenger seat.
  block(g, 'white', [front + 0.85, 0.5, -0.45, front + 0.93, 0.62, -0.37]);
  // A glow from inside the cab, so it never reads as a black hole.
  const lamp = new THREE.PointLight(0xfff0d0, 0.9, 3.2);
  lamp.userData = { lamp: true, base: 0.7 };
  lamp.position.set(front + 0.7, 1.9, 0);
  g.add(lamp);
}


/**
 * The inside of the truck is earned (9.17, owner's request 29 Nov 2026): the floor, the walls and the lights
 * start grimy and dim, and coins buy cleaner, then nicer ones. Tier 1 of each is the original truck.
 */
const WALL_UP: Record<number, Ink> = { 0: 'paperShade', 1: 'paper', 2: 'tealLight' };
const WALL_LO: Record<number, Ink> = { 0: 'tealDark', 1: 'teal', 2: 'white' };

/** A wall piece: plain paint, or on stained walls (walls tier 0) a painted dirt texture. */
function wallPiece(g: THREE.Group, which: 'up' | 'lo', b: [number, number, number, number, number, number]): void {
  const tier = truckLook().walls;
  if (tier === 0) dirtyBlock(g, which === 'up' ? 'wall' : 'wallLow', b, 4.2, which === 'up' ? 0xc9b68a : 0x1c6b63);
  else if (tier === 2 && which === 'lo') dirtyBlock(g, 'subway', b, 1.2, 0xeef2f3);
  else block(g, which === 'up' ? WALL_UP[tier] : WALL_LO[tier], b);
}

function floor(g: THREE.Group): void {
  const tier = truckLook().floor;
  if (tier === 0) {
    // Dark, sticky, stained boards: a painted dirt texture, not shapes (9.20).
    dirtyBlock(g, 'floor', [-HX, -0.1, -HZ, HX, 0, HZ], 6);
    return;
  }
  if (tier === 1) {
    block(g, 'wood', [-HX, -0.1, -HZ, HX, 0, HZ]);
    // Floor boards' gaps, off the counters' edges (shared planes flicker).
    for (let x = -HX + 0.413; x < HX - 0.1; x += 0.4) block(g, 'woodDark', [x, 0, -HZ, x + 0.02, 0.003, HZ]);
    return;
  }
  // Tiles: warm terracotta and cream squares with grout (tier 2), or polished veined marble with a mustard border (tier 3).
  dirtyBlock(g, tier === 2 ? 'tilesTerracotta' : 'marble', [-HX, -0.1, -HZ, HX, 0, HZ], 2.4, tier === 2 ? 0xd8c8a0 : 0xf0ede4);
  if (tier === 3) {
    block(g, 'mustard', [-HX + 0.05, 0.002, -HZ + 0.07, HX - 0.05, 0.006, -HZ + 0.11]);
    block(g, 'mustard', [-HX + 0.05, 0.002, HZ - 0.06, HX - 0.05, 0.006, HZ - 0.02]);
  }
}

/** The ceiling lights (9.17): bare bulbs, shaded lamps, or shaded lamps plus a string of bulbs. */
function ceilingLights(g: THREE.Group): void {
  const tier = truckLook().lights;
  // Every lamp is also a light at the lamp's own place (9.21: the light used to come from the wrong spot).
  const glow = (x: number, y: number, z: number, colour: number, base: number, distance: number) => {
    const light = new THREE.PointLight(colour, base, distance, 1.4);
    light.userData = { lamp: true, base };
    light.position.set(x, y, z);
    g.add(light);
  };
  for (const x of [-1.2, 1.2]) {
    if (tier === 0) {
      block(g, 'ink', [x - 0.008, H - 0.3, -0.008, x + 0.008, H, 0.008]);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), new THREE.MeshBasicMaterial({ color: 0xd9c98e }));
      bulb.position.set(x, H - 0.32, 0);
      g.add(bulb);
      glow(x, H - 0.36, 0, 0xe8d49a, 0.5, 2.6);
      continue;
    }
    block(g, 'inkSoft', [x - 0.02, H - 0.2, -0.02, x + 0.02, H, 0.02]);
    const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.17, 0.12, 10), mat('mustard'));
    shade.position.set(x, H - 0.24, 0);
    g.add(shade);
    block(g, 'paper', [x - 0.07, H - 0.31, -0.07, x + 0.07, H - 0.29, 0.07]);
    glow(x, H - 0.36, 0, 0xffd9a0, tier === 1 ? 0.9 : 1.1, 3.4);
  }
  if (tier === 2) {
    // A string of little bulbs sagging across the ceiling, with a warm light at three of them.
    block(g, 'ink', [-HX + 0.2, H - 0.05, -0.62, HX - 0.2, H - 0.04, -0.6]);
    for (let i = 0; i < 12; i++) {
      const x = -HX + 0.45 + i * 0.46;
      const y = H - 0.1 - Math.sin((i / 11) * Math.PI) * 0.03;
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), new THREE.MeshBasicMaterial({ color: i % 2 ? 0xffe39a : 0xffc27a }));
      bulb.position.set(x, y, -0.61);
      g.add(bulb);
      if (i === 2 || i === 6 || i === 9) glow(x, y - 0.05, -0.55, 0xffcf8a, 0.45, 2.4);
    }
  }
}

/** The rug (9.18): none, the teal mat, a striped runner, or a big patterned rug. Drawn in layers so no faces share a plane. */
function rug(g: THREE.Group): void {
  const tier = truckLook().rug;
  if (tier === 1) {
    block(g, 'teal', [-1.1, 0.002, -0.55, 1.1, 0.008, 0.55]);
    block(g, 'paper', [-1.0, 0.008, -0.45, 1.0, 0.012, 0.45]);
  } else if (tier === 2) {
    block(g, 'red', [-1.9, 0.002, -0.38, 1.9, 0.008, 0.38]);
    block(g, 'paper', [-1.9, 0.008, -0.3, 1.9, 0.0095, -0.22]);
    block(g, 'paper', [-1.9, 0.008, 0.22, 1.9, 0.0095, 0.3]);
    for (let x = -1.7; x < 1.7; x += 0.34) block(g, 'mustard', [x, 0.008, -0.14, x + 0.14, 0.0095, 0.14]);
  } else if (tier === 3) {
    block(g, 'mustard', [-1.45, 0.002, -0.7, 1.45, 0.008, 0.7]);
    block(g, 'teal', [-1.35, 0.008, -0.6, 1.35, 0.011, 0.6]);
    block(g, 'paper', [-1.25, 0.011, -0.5, 1.25, 0.0135, 0.5]);
    for (let i = 0; i < 5; i++) {
      const x = -1.0 + i * 0.5;
      const ink: Ink = i % 2 ? 'red' : 'tealDark';
      const d = block(g, ink, [-0.14, 0, -0.14, 0.14, 0.003, 0.14]);
      d.position.set(x, 0.0135, 0);
      d.rotation.y = Math.PI / 4;
    }
  }
}

/** Wall decor (9.18): framed posters, bunting across the ceiling, and a neon coffee cup. */
function decor(g: THREE.Group): void {
  const tier = truckLook().decor;
  if (tier === 0) return;
  // Two framed posters on the right end wall, either side of the back door (inner face at x = HX).
  const poster = (z1: number, z2: number, y1: number, y2: number, bg: Ink, art: (cx: number, cy: number) => void) => {
    block(g, 'wood', [HX - 0.03, y1 - 0.04, z1 - 0.04, HX, y2 + 0.04, z2 + 0.04]);
    block(g, bg, [HX - 0.04, y1, z1, HX - 0.03, y2, z2]);
    art((z1 + z2) / 2, (y1 + y2) / 2);
  };
  // A coffee cup on red.
  poster(0.58, 1.1, 1.4, 2.2, 'red', (cz, cy) => {
    block(g, 'white', [HX - 0.05, cy - 0.2, cz - 0.12, HX - 0.04, cy + 0.02, cz + 0.1]);
    block(g, 'white', [HX - 0.05, cy - 0.12, cz + 0.1, HX - 0.04, cy - 0.02, cz + 0.16]);
    block(g, 'mustard', [HX - 0.05, cy + 0.1, cz - 0.1, HX - 0.04, cy + 0.14, cz + 0.08]);
  });
  // A sun over the sea on teal.
  poster(-1.1, -0.58, 1.45, 2.15, 'teal', (cz, cy) => {
    block(g, 'mustard', [HX - 0.05, cy - 0.02, cz - 0.1, HX - 0.04, cy + 0.18, cz + 0.1]);
    block(g, 'tealDark', [HX - 0.05, cy - 0.26, cz - 0.22, HX - 0.04, cy - 0.02, cz + 0.22]);
  });
  if (tier >= 2) {
    // Bunting: a string with little coloured flags, sagging a little in the middle.
    const inks: Ink[] = ['red', 'mustard', 'teal', 'pink', 'white'];
    block(g, 'ink', [-HX + 0.15, H - 0.2, 0.6, HX - 0.15, H - 0.19, 0.61]);
    for (let i = 0; i < 14; i++) {
      const x = -HX + 0.35 + i * 0.4;
      const sag = Math.sin((i / 13) * Math.PI) * 0.05;
      const flag = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.16, 3), mat(inks[i % inks.length]));
      flag.rotation.z = Math.PI;
      flag.position.set(x, H - 0.3 - sag, 0.605);
      g.add(flag);
    }
  }
  if (tier >= 3) {
    // A neon cup on the front wall, left of the window: glowing tubes and a soft pink light.
    const neon = (x1: number, y1: number, x2: number, y2: number) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(x2 - x1, y2 - y1, 0.02), new THREE.MeshBasicMaterial({ color: 0xff7fb0 }));
      m.position.set((x1 + x2) / 2, (y1 + y2) / 2, -HZ + 0.015);
      g.add(m);
    };
    block(g, 'inkSoft', [-2.2, 1.4, -HZ, -1.6, 2.1, -HZ + 0.004]);
    neon(-2.08, 1.5, -2.04, 1.82);
    neon(-1.76, 1.5, -1.72, 1.82);
    neon(-2.08, 1.5, -1.72, 1.54);
    neon(-1.72, 1.6, -1.6 + 0.02, 1.64);
    neon(-1.64, 1.6, -1.62, 1.76);
    for (const x of [-2.0, -1.9, -1.8]) neon(x, 1.9, x + 0.03, 2.0);
    const glow = new THREE.PointLight(0xff8fbf, 0.9, 3);
    glow.position.set(-1.9, 1.7, -HZ + 0.4);
    g.add(glow);
  }
}

/** Counter tops (9.18): worn and ringed with old coffee, the original white, or marble-look with a mustard edge. */
function counterTop(g: THREE.Group, b: Box3, frontOverhang: number): void {
  const tier = truckLook().counters;
  const box: [number, number, number, number, number, number] = [b.min.x - 0.02, b.max.y - 0.04, b.min.z - frontOverhang, b.max.x + 0.02, b.max.y, b.max.z + (frontOverhang === 0.05 ? 0.03 : 0)];
  if (tier === 0) {
    // Old wood with coffee rings, burns and chips: a painted texture.
    dirtyBlock(g, 'counter', box, 1.1);
    return;
  }
  block(g, tier === 1 ? 'white' : 'tealLight', box);
  if (tier === 2) {
    // Mint stone with a mustard strip along the edge facing the player.
    const z0 = b.min.z < 0 ? b.min.z - frontOverhang : b.min.z - 0.03;
    block(g, 'mustard', [b.min.x - 0.02, b.max.y - 0.04, z0 - 0.012, b.max.x + 0.02, b.max.y, z0]);
  }
}


/**
 * The little things that make the truck feel lived in (9.8): a rug at the window, ceiling lamps,
 * a rail of utensils, a fire extinguisher, a mop and bucket and crates under the back counter.
 */
function details(g: THREE.Group): void {
  rug(g);
  decor(g);
  ceilingLights(g);
  // A rail of utensils on the back wall, left of the clock.
  block(g, 'inkSoft', [-2.0, 1.72, HZ - 0.05, -1.4, 1.74, HZ - 0.03]);
  const utensils: [number, Ink, number][] = [[-1.92, 'wood', 0.3], [-1.78, 'inkSoft', 0.34], [-1.64, 'redDark', 0.26], [-1.5, 'teal', 0.3]];
  for (const [x, ink, len] of utensils) block(g, ink, [x - 0.02, 1.72 - len, HZ - 0.06, x + 0.02, 1.72, HZ - 0.04]);
  // Fire extinguisher by the door, and a mop and bucket.
  const ext = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.4, 10), mat('red'));
  ext.position.set(HX - 0.12, 0.75, 0.62);
  g.add(ext);
  block(g, 'ink', [HX - 0.16, 0.95, 0.59, HX - 0.08, 1.0, 0.65]);
  block(g, 'tealLight', [HX - 0.3, 0, -0.69, HX - 0.1, 0.25, -0.52]);
  block(g, 'wood', [HX - 0.21, 0.25, -0.62, HX - 0.19, 1.3, -0.6]);
  block(g, 'paperShade', [HX - 0.27, 1.2, -0.67, HX - 0.13, 1.3, -0.55]);
  // Crates under the back counter.
  const bc = LAYOUT.backCounter;
  for (const [x, ink] of [[-0.9, 'wood'], [0.2, 'woodDark'], [1.3, 'wood']] as const) {
    block(g, ink, [x, 0, bc.min.z - 0.02, x + 0.5, 0.32, bc.min.z + 0.38]);
    block(g, 'mustard', [x + 0.05, 0.32, bc.min.z + 0.05, x + 0.45, 0.4, bc.min.z + 0.35]);
  }
}

export function buildTruck(): THREE.Group {
  const g = new THREE.Group();
  const w = LAYOUT.window;

  // Floor and ceiling.
  floor(g);
  block(g, 'inkSoft', [-HX, H, -HZ, HX, H + 0.1, HZ]);
  for (let x = -2; x <= 2; x += 2) block(g, 'mustard', [x - 0.3, H - 0.04, -0.1, x + 0.3, H, 0.1]);

  // Front wall with the serving window cut out.
  wallPiece(g, 'up', [-HX, 0, -HZ - T, w.min.x, H, -HZ]);
  wallPiece(g, 'up', [w.max.x, 0, -HZ - T, HX, H, -HZ]);
  wallPiece(g, 'up', [w.min.x, w.max.y, -HZ - T, w.max.x, H, -HZ]);
  wallPiece(g, 'lo', [w.min.x, 0, -HZ - T, w.max.x, w.min.y, -HZ]);
  // Window frame and rolled-up shutter. Each piece sticks 1 cm out into the opening, so its
  // inner face never lies in the same plane as the wall's cut edge (that flickered: z-fighting).
  block(g, 'ink', [w.min.x - 0.05, w.max.y - 0.01, -HZ - 0.02, w.max.x + 0.05, w.max.y + 0.12, -HZ + 0.02]);
  block(g, 'ink', [w.min.x - 0.05, w.min.y, -HZ - 0.02, w.min.x + 0.01, w.max.y, -HZ + 0.02]);
  block(g, 'ink', [w.max.x - 0.01, w.min.y, -HZ - 0.02, w.max.x + 0.05, w.max.y, -HZ + 0.02]);

  // Back and end walls: paper above, a teal band below. The right end wall has the back door's
  // opening cut out, so the park shows when the door swings open.
  const dr = LAYOUT.door;
  for (const [x1, z1, x2, z2] of [
    [-HX, HZ, HX, HZ + T],
    [-HX - T, -HZ, -HX, LAYOUT.cabOpening.min.z],
    [-HX - T, LAYOUT.cabOpening.max.z, -HX, HZ],
    [HX, -HZ, HX + T, dr.min.z],
    [HX, dr.max.z, HX + T, HZ],
  ] as const) {
    wallPiece(g, 'up', [x1, 0.9, z1, x2, H, z2]);
    wallPiece(g, 'lo', [x1, 0, z1, x2, 0.9, z2]);
  }
  wallPiece(g, 'up', [HX, dr.max.y, dr.min.z, HX + T, H, dr.max.z]);
  // The cab opening on the left end: wall above it, and the cockpit beyond (9.8).
  const co = LAYOUT.cabOpening;
  wallPiece(g, 'up', [-HX - T, co.max.y, co.min.z, -HX, H, co.max.z]);
  block(g, 'woodDark', [-HX - T - 0.02, co.max.y - 0.06, co.min.z - 0.04, -HX + 0.02, co.max.y, co.max.z + 0.04]);
  cockpit(g);
  details(g);
  sink(g);
  fryer(g);
  wallCabinets(g);
  // A metal step outside the door, where the Manager stands.
  block(g, 'inkSoft', [HX + T, -0.08, -0.55, HX + 0.75, 0, 0.55]);

  // Front counter (under the window) with a white top.
  const fc = LAYOUT.frontCounter;
  block(g, 'wood', [fc.min.x, 0, fc.min.z, fc.max.x, fc.max.y - 0.04, fc.max.z]);
  counterTop(g, fc, 0.05);
  for (let x = fc.min.x + 0.1; x < fc.max.x - 0.5; x += 0.6) block(g, 'woodDark', [x, 0.12, fc.max.z, x + 0.5, 0.8, fc.max.z + 0.01]);

  till(g);

  // Tip jar and a potted plant.
  const j = LAYOUT.tipJar;
  const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.2, 10), mat('tealLight'));
  jar.position.set((j.min.x + j.max.x) / 2, 1.1, (j.min.z + j.max.z) / 2);
  g.add(jar);
  block(g, 'mustard', [jar.position.x - 0.06, 1.0, jar.position.z - 0.06, jar.position.x + 0.06, 1.08, jar.position.z + 0.06]);
  block(g, 'red', [-0.55, 1.0, -HZ + 0.15, -0.4, 1.12, -HZ + 0.3]);
  const leaves = new THREE.Mesh(new THREE.IcosahedronGeometry(0.11, 0), mat('grassDark'));
  leaves.position.set(-0.475, 1.2, -HZ + 0.225);
  g.add(leaves);

  // Fridge full of bottles.
  const f = LAYOUT.fridge;
  const storage = truckLook().storage;
  if (storage === 0) dirtyBlock(g, 'rust', [f.min.x, f.min.y, f.min.z, f.max.x, f.max.y, f.max.z], 2.2, 0xc8b890);
  else block(g, storage === 1 ? 'tealLight' : 'white', f);
  if (storage === 0) {
    // (the rust is painted on the fridge's texture)
  } else if (storage === 2) {
    // A light strip along the top of the door.
    block(g, 'tealLight', [f.max.x, 1.9, f.min.z + 0.06, f.max.x + 0.012, 1.96, f.max.z - 0.06]);
  }
  block(g, 'white', [f.max.x, 0.15, f.min.z + 0.05, f.max.x + 0.01, 1.85, f.max.z - 0.05]);
  const inks: Ink[] = ['white', 'mustard', 'pink', 'red', 'teal', 'white'];
  for (let shelf = 0; shelf < 4; shelf++) {
    const y = 0.3 + shelf * 0.4;
    block(g, 'inkSoft', [f.max.x + 0.01, y - 0.02, f.min.z + 0.08, f.max.x + 0.05, y, f.max.z - 0.08]);
    for (let i = 0; i < 3; i++) {
      const z = f.min.z + 0.12 + i * 0.1;
      block(g, inks[(i + shelf) % inks.length], [f.max.x + 0.01, y, z, f.max.x + 0.07, y + 0.22 + (i % 2) * 0.04, z + 0.07]);
    }
  }
  block(g, 'mustard', [f.max.x + 0.01, 1.0, f.max.z - 0.06, f.max.x + 0.05, 1.5, f.max.z - 0.03]);

  // Stock shelves with boxes and coffee sacks.
  const s = LAYOUT.stockShelves;
  for (let shelf = 0; shelf < 3; shelf++) {
    const y = 0.35 + shelf * 0.6;
    block(g, 'woodDark', [s.min.x, y - 0.04, s.min.z, s.max.x, y, s.max.z]);
    if (storage === 2) {
      // A label on the edge of each shelf: a cream tag with a coloured dot.
      block(g, 'white', [s.max.x, y - 0.035, s.min.z + 0.1, s.max.x + 0.008, y - 0.005, s.min.z + 0.3]);
      block(g, 'red', [s.max.x + 0.008, y - 0.03, s.min.z + 0.12, s.max.x + 0.012, y - 0.01, s.min.z + 0.14]);
    }
    for (let i = 0; i < 2; i++) {
      const z = s.min.z + 0.08 + i * 0.36;
      // The rusty stock room is half empty.
      if (storage === 0 && (i + shelf) % 2 === 0) continue;
      if ((i + shelf) % 3 === 2) {
        const sack = new THREE.Mesh(new THREE.DodecahedronGeometry(0.16, 0), mat('wood'));
        sack.scale.set(1.1, 1.3, 1);
        sack.position.set(s.min.x + 0.28, y + 0.18, z + 0.15);
        g.add(sack);
      } else {
        block(g, 'mustard', [s.min.x + 0.08, y, z, s.max.x - 0.04, y + 0.3 + (i % 2) * 0.08, z + 0.3]);
      }
    }
  }

  // Back counter, red espresso machine, menu board, recipe binders.
  const bc = LAYOUT.backCounter;
  block(g, 'wood', [bc.min.x, 0, bc.min.z, bc.max.x, bc.max.y - 0.04, bc.max.z]);
  counterTop(g, bc, 0.03);
  const c = LAYOUT.coffeeMachine;
  espressoMachine(g, c);
  grinder(g);
  plants(g);
  menuBoard(g);
  const r = LAYOUT.recipeShelf;
  block(g, 'woodDark', [r.min.x - 0.05, r.min.y - 0.04, r.min.z, r.max.x + 0.05, r.min.y, r.max.z]);
  const binders: Ink[] = ['red', 'teal', 'mustard', 'red', 'inkSoft', 'teal'];
  for (let i = 0; i < 6; i++) {
    const x = r.min.x + 0.02 + i * 0.095;
    block(g, binders[i], [x, r.min.y, r.min.z + 0.04, x + 0.08, r.max.y - (i % 3) * 0.03, r.max.z - 0.02]);
  }

  // Wall clock.
  const clock = new THREE.Mesh(new THREE.CylinderGeometry(CLOCK3D.r, CLOCK3D.r, 0.03, 16), mat('white'));
  clock.rotation.x = Math.PI / 2;
  clock.position.set(CLOCK3D.x, CLOCK3D.y, CLOCK3D.z - 0.02);
  g.add(clock);
  const hand = (len: number, ink: Ink) => {
    // Pivots at the centre of the clock.
    const geometry = new THREE.BoxGeometry(0.016, len, 0.01).translate(0, len / 2, 0);
    const h = new THREE.Mesh(geometry, mat(ink));
    h.position.set(CLOCK3D.x, CLOCK3D.y, CLOCK3D.z - 0.045);
    g.add(h);
    return h;
  };
  // A dark rim, a dot for every hour (bigger at 12, 3, 6 and 9) and a cap over the hands.
  const rim = new THREE.Mesh(new THREE.TorusGeometry(CLOCK3D.r, 0.014, 4, 24), mat('ink'));
  rim.position.set(CLOCK3D.x, CLOCK3D.y, CLOCK3D.z - 0.036);
  g.add(rim);
  for (let h = 0; h < 12; h++) {
    const a = (h / 12) * Math.PI * 2;
    const big = h % 3 === 0;
    const dot = new THREE.Mesh(new THREE.CylinderGeometry(big ? 0.014 : 0.008, big ? 0.014 : 0.008, 0.006, 8), mat(big ? 'red' : 'ink'));
    dot.rotation.x = Math.PI / 2;
    dot.position.set(CLOCK3D.x - Math.sin(a) * CLOCK3D.r * 0.8, CLOCK3D.y + Math.cos(a) * CLOCK3D.r * 0.8, CLOCK3D.z - 0.038);
    g.add(dot);
  }
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.01, 8), mat('ink'));
  cap.rotation.x = Math.PI / 2;
  cap.position.set(CLOCK3D.x, CLOCK3D.y, CLOCK3D.z - 0.052);
  g.add(cap);
  const hourHand = hand(0.08, 'ink');
  const minuteHand = hand(0.12, 'red');
  // The clock faces −z: seen from the front, +rotation.z turns clockwise.
  g.userData.setClock = (minutes: number) => {
    hourHand.rotation.z = (((minutes / 60) % 12) / 12) * Math.PI * 2;
    minuteHand.rotation.z = ((minutes % 60) / 60) * Math.PI * 2;
  };
  g.userData.setClock(10 * 60);

  // Back door with a little window and a handle. It hangs on a hinge at its −z edge and swings
  // outwards; `setDoor(0…1)` opens it, `setDoor(0, t)` with a time gives the knocking rattle.
  const d = LAYOUT.door;
  const hinge = new THREE.Group();
  hinge.position.set(d.min.x, 0, d.min.z);
  const local = (b: [number, number, number, number, number, number]) =>
    [b[0] - d.min.x, b[1], b[2] - d.min.z, b[3] - d.min.x, b[4], b[5] - d.min.z] as [number, number, number, number, number, number];
  block(hinge, 'inkSoft', local([d.min.x - 0.02, d.min.y, d.min.z, d.max.x, d.max.y, d.max.z]));
  block(hinge, 'peach', local([d.min.x - 0.03, 1.3, -0.25, d.min.x - 0.02, 1.8, 0.25]));
  block(hinge, 'mustard', local([d.min.x - 0.03, 1.05, -0.3, d.min.x - 0.02, 1.15, 0.3]));
  block(hinge, 'mustard', local([d.min.x - 0.08, 0.95, 0.32, d.min.x - 0.02, 1.0, 0.42]));
  g.add(hinge);
  g.userData.setDoor = (open: number, knockTime?: number) => {
    // Knocking: two quick rattles, then a pause.
    const rattle =
      knockTime === undefined ? 0 : (Math.sin(knockTime * 40) * 0.025 * (knockTime % 1.6 < 0.45 ? 1 : 0));
    // +y rotation swings the free (+z) edge towards +x: outwards, away from the player.
    hinge.rotation.y = open * 1.35 + rattle;
  };

  // The how-to-play book, open on the back counter, with a sign so players notice it.
  const gb = LAYOUT.guideBook;
  const bx = (gb.min.x + gb.max.x) / 2;
  const bz = gb.min.z + 0.17;
  const book = new THREE.Group();
  book.position.set(bx, gb.min.y, bz);
  book.rotation.y = 0.15;
  block(book, 'red', [-0.17, 0, -0.12, 0.17, 0.02, 0.12]);
  for (const side of [-1, 1]) {
    const page = block(book, 'white', [-0.15, 0, -0.11, 0, 0.012, 0.11]);
    page.position.set(side * 0.078, 0.026, 0);
    page.rotation.z = side * -0.12;
    for (let k = 0; k < 4; k++) {
      const line = block(book, 'inkSoft', [-0.11, 0, -0.002, -0.03, 0.004, 0.006]);
      line.position.set(side * 0.078, 0.036, -0.07 + k * 0.04);
      line.rotation.z = side * -0.12;
    }
  }
  g.add(book);
  g.add(guideSign(bx, gb.max.y - 0.06, gb.max.z - 0.02));

  // The desk phone: a red body, a handset on top and a keypad.
  const ph = LAYOUT.phone;
  const phone = new THREE.Group();
  phone.position.set((ph.min.x + ph.max.x) / 2, ph.min.y, (ph.min.z + ph.max.z) / 2);
  phone.rotation.y = -0.2;
  block(phone, 'red', [-0.15, 0, -0.11, 0.15, 0.06, 0.11]);
  block(phone, 'ink', [-0.17, 0.06, -0.04, 0.17, 0.095, 0.04]);
  for (const x of [-0.17, 0.17]) block(phone, 'ink', [x - 0.03, 0.06, -0.05, x + 0.03, 0.12, 0.05]);
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) block(phone, 'paper', [-0.07 + c * 0.05, 0.06, -0.09 + r * 0.045, -0.04 + c * 0.05, 0.068, -0.056 + r * 0.045]);
  g.add(phone);

  // The computer (9.14): a small monitor on a stand, a keyboard in front, a screen showing tiny tables.
  const dbx = LAYOUT.database;
  const computer = new THREE.Group();
  computer.position.set((dbx.min.x + dbx.max.x) / 2, dbx.min.y, (dbx.min.z + dbx.max.z) / 2);
  computer.rotation.y = 0.12;
  block(computer, 'ink', [-0.12, 0, -0.06, 0.12, 0.02, 0.06]);
  block(computer, 'inkSoft', [-0.02, 0.02, -0.02, 0.02, 0.1, 0.02]);
  block(computer, 'ink', [-0.19, 0.1, -0.03, 0.19, 0.3, 0.015]);
  block(computer, 'teal', [-0.17, 0.12, -0.034, 0.17, 0.28, -0.03]);
  for (let r = 0; r < 3; r++) block(computer, 'white', [-0.14, 0.15 + r * 0.045, -0.038, 0.1 - r * 0.03, 0.17 + r * 0.045, -0.034]);
  block(computer, 'paper', [-0.16, 0, 0.07, 0.16, 0.012, 0.12]);
  g.add(computer);

  // The wall calendar: a white sheet with a red header and a grid of days.
  const cl = LAYOUT.calendar;
  const calendar = new THREE.Group();
  calendar.position.set((cl.min.x + cl.max.x) / 2, (cl.min.y + cl.max.y) / 2, cl.min.z - 0.01);
  block(calendar, 'white', [-0.26, -0.34, -0.012, 0.26, 0.34, 0.004]);
  block(calendar, 'red', [-0.25, 0.2, -0.016, 0.25, 0.33, 0.002]);
  for (let r = 0; r < 4; r++) for (let c = 0; c < 5; c++) block(calendar, 'inkSoft', [-0.2 + c * 0.082, -0.27 + r * 0.1, -0.016, -0.14 + c * 0.082, -0.2 + r * 0.1, -0.012]);
  calendar.scale.set(1.3, 1.3, 1);
  g.add(calendar);

  // The pinboard: cork with a wooden frame and a few pinned badges.
  const bb = LAYOUT.badgeBoard;
  const board = new THREE.Group();
  board.position.set((bb.min.x + bb.max.x) / 2, (bb.min.y + bb.max.y) / 2, bb.max.z + 0.01);
  block(board, 'woodDark', [-0.45, -0.35, -0.02, 0.45, 0.35, 0.02]);
  block(board, 'wood', [-0.41, -0.31, 0.015, 0.41, 0.31, 0.03]);
  const pins: [number, number, Ink][] = [[-0.25, 0.1, 'red'], [0, 0.12, 'teal'], [0.25, 0.08, 'red'], [-0.12, -0.12, 'teal'], [0.15, -0.14, 'white']];
  for (const [x, y, ink] of pins) block(board, ink, [x - 0.08, y - 0.08, 0.03, x + 0.08, y + 0.08, 0.045]);
  board.scale.set(1.25, 1.25, 1);
  g.add(board);

  // A little retro radio: a teal body, a speaker grille, a tuning dial, a handle and an aerial.
  const rd = LAYOUT.radio;
  const radio = new THREE.Group();
  radio.position.set((rd.min.x + rd.max.x) / 2, rd.min.y, (rd.min.z + rd.max.z) / 2);
  radio.rotation.y = 0.12;
  block(radio, 'teal', [-0.19, 0.025, -0.08, 0.19, 0.2, 0.08]);
  block(radio, 'tealDark', [-0.2, 0, -0.09, 0.2, 0.025, 0.09]);
  const grille = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.01, 10), mat('inkSoft'));
  grille.rotation.x = Math.PI / 2;
  grille.position.set(-0.08, 0.1, -0.082);
  radio.add(grille);
  for (let k = -2; k <= 2; k++) block(radio, 'ink', [-0.13, 0.1 + k * 0.02 - 0.004, -0.09, -0.03, 0.1 + k * 0.02 + 0.004, -0.086]);
  block(radio, 'paper', [0.02, 0.11, -0.085, 0.16, 0.16, -0.08]);
  block(radio, 'red', [0.07, 0.11, -0.087, 0.08, 0.16, -0.084]);
  const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.02, 8), mat('mustard'));
  knob.rotation.x = Math.PI / 2;
  knob.position.set(0.09, 0.06, -0.085);
  radio.add(knob);
  for (const x of [-0.14, 0.14]) block(radio, 'ink', [x - 0.01, 0.2, -0.01, x + 0.01, 0.26, 0.01]);
  block(radio, 'ink', [-0.14, 0.25, -0.01, 0.14, 0.27, 0.01]);
  const aerial = block(radio, 'inkSoft', [-0.004, 0, -0.004, 0.004, 0.32, 0.004]);
  aerial.position.set(0.16, 0.2, 0.04);
  aerial.rotation.z = -0.5;
  g.add(radio);

  // A spare apron on a hook near the door.
  block(g, 'teal', [HX - 0.02, 0.9, -0.95, HX - 0.01, 1.6, -0.65]);
  return g;
}

/** A small standing sign with "GUIDE ?" written on it (text drawn into a canvas once). */
function guideSign(x: number, y: number, z: number): THREE.Group {
  const sign = new THREE.Group();
  sign.position.set(x, y, z);
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#f2b234';
    ctx.fillRect(0, 0, 256, 96);
    ctx.fillStyle = '#25304f';
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('GUIDE ?', 128, 50);
  }
  const texture = new THREE.CanvasTexture(canvas);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.1), new THREE.MeshBasicMaterial({ map: texture }));
  // Faces into the truck (−z), leaning back a little.
  face.rotation.set(-0.25, Math.PI, 0);
  sign.add(face);
  block(sign, 'woodDark', [-0.01, -0.12, 0.01, 0.01, -0.04, 0.03]);
  return sign;
}

// ── People ────────────────────────────────────────────────────────────────────────────
// Customers and the Manager are built in character.ts.
export { buildCustomer, buildManager, type CustomerModel } from './character';
