/**
 * Low-poly models for the food truck, built from boxes, cylinders and spheres in the palette
 * (art/riso.ts), flat-shaded. ⚠ PLACEHOLDER models (docs/ASSETS.md): to be replaced by CC0 3D
 * packs later.
 */
import * as THREE from 'three';
import { RISO, type Ink } from '../art/riso';
import { hexColour } from './colour';
import { inkColour } from './colour';
import { FURNITURE_DARK, WALL_BAND, truckLook } from './look';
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
    // The knob sits at the lever's tip (the lever is 0.3 long, tilted 0.5 rad from its foot).
    const tipX = c.max.x - 0.14 + Math.sin(0.5) * 0.3;
    const tipY = c.min.y + 0.4 + Math.cos(0.5) * 0.3;
    block(g, 'ink', [tipX - 0.035, tipY - 0.02, c.min.z + 0.1, tipX + 0.035, tipY + 0.03, c.min.z + 0.14]);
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

/** The furniture's own colour (cabinets, shelves, counter bodies) and its darker partner for doors and trim. */
const furniture = (): Ink => truckLook().furniture;
const furnitureDark = (): Ink => FURNITURE_DARK[truckLook().furniture] ?? 'woodDark';

function cabinetBody(g: THREE.Group, z1: number, z2: number, doorZ: number, top = 0.91): void {
  block(g, furniture(), [KX1, 0, z1, KX2, top, z2]);
  block(g, furnitureDark(), [KX1, 0, z1 < 0 ? z2 - 0.001 : z1 - 0.001, KX2, 0.08, z1 < 0 ? z2 + 0.012 : z1]);
  for (const [a, b] of [[KX1 + 0.06, KX1 + 0.5], [KX1 + 0.56, KX1 + 1.0]]) {
    block(g, furnitureDark(), [a, 0.14, doorZ < 0 ? doorZ : doorZ - 0.012, b, top - 0.07, doorZ < 0 ? doorZ + 0.012 : doorZ]);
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
    block(g, furniture(), [a, 2.1, z1, b, 2.38, HZ - 0.004]);
    const doors = Math.round((b - a) / 0.5);
    const w = (b - a) / doors;
    for (let i = 0; i < doors; i++) {
      const x1 = a + i * w + 0.03;
      const x2 = a + (i + 1) * w - 0.03;
      if (tier === 2) {
        block(g, furnitureDark(), [x1, 2.13, z1 - 0.012, x2, 2.35, z1]);
        block(g, 'tealLight', [x1 + 0.03, 2.16, z1 - 0.016, x2 - 0.03, 2.32, z1 - 0.012]);
        // Rows of tins and jars seen through the glass.
        for (let k = 0; k < 3; k++) block(g, (['red', 'mustard', 'teal'] as const)[(i + k) % 3], [x1 + 0.06 + k * 0.1, 2.17, z1 + 0.02, x1 + 0.12 + k * 0.1, 2.27 + (k % 2) * 0.03, z1 + 0.09]);
      } else {
        block(g, furnitureDark(), [x1, 2.13, z1 - 0.012, x2, 2.35, z1]);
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
  const left = m.min.x + 0.1;
  const right = m.max.x - 0.1;
  /** A bar on the board at (x1..x2, y .. y + h). */
  const bar = (ink: Ink, x1: number, x2: number, y: number, h = 0.028) => block(g, ink, [x1, y, z0, x2, y + h, z1]);
  if (tier === 0) {
    // Faint scribbles on a stained board, and a torn-off corner.
    for (let i = 0; i < 3; i++) bar('inkSoft', left, left + 0.3 + (i % 2) * 0.18, m.max.y - 0.2 - i * 0.14, 0.02);
    bar('wood', m.min.x + 0.5, m.min.x + 0.75, m.min.y + 0.14, 0.14);
    block(g, 'woodDark', [m.max.x - 0.12, m.max.y - 0.12, z0, m.max.x, m.max.y, z1]);
    return;
  }
  // A heading, then four neat rows: the item on the left, its price on the right, all on the same grid.
  bar(tier === 3 ? 'tealLight' : 'mustard', m.min.x + 0.25, m.max.x - 0.25, m.max.y - 0.12, 0.034);
  const lengths = [0.5, 0.38, 0.45, 0.32];
  for (let i = 0; i < 4; i++) {
    const y = m.max.y - 0.23 - i * 0.12;
    bar(tier === 3 ? 'tealLight' : 'paper', left, left + lengths[i], y);
    if (tier >= 2) bar(i % 2 ? 'pink' : tier === 3 ? 'mustard' : 'tealLight', right - 0.1, right, y);
  }
  // A screen has a power light and a slim stand below; a painted board a ledge for chalk and a marker.
  if (tier === 3) {
    block(g, 'tealLight', [m.max.x - 0.14, m.min.y + 0.02, z0, m.max.x - 0.1, m.min.y + 0.04, z1]);
    block(g, 'white', [(m.min.x + m.max.x) / 2 - 0.06, m.min.y - 0.1, m.min.z - 0.005, (m.min.x + m.max.x) / 2 + 0.06, m.min.y - 0.04, m.min.z + 0.02]);
  } else if (tier === 2) {
    block(g, 'woodDark', [m.min.x - 0.04, m.min.y - 0.07, m.min.z - 0.05, m.max.x + 0.04, m.min.y - 0.04, m.min.z]);
  }
}

/**
 * The inside of the truck is earned (9.17, owner's request 29 Nov 2026): the floor, the walls and the lights
 * start grimy and dim, and coins buy cleaner, then nicer ones. Tier 1 of each is the original truck.
 */
const WALL_LO: Record<number, Ink> = { 0: 'tealDark', 1: 'teal', 2: 'white' };

/** A wall piece: plain paint, or on stained walls (walls tier 0) a painted dirt texture. */
function wallPiece(g: THREE.Group, which: 'up' | 'lo', b: [number, number, number, number, number, number]): void {
  const tier = truckLook().walls;
  if (tier === 0) dirtyBlock(g, which === 'up' ? 'wall' : 'wallLow', b, 4.2, which === 'up' ? 0xc9b68a : 0x1c6b63);
  else if (tier === 2 && which === 'lo') dirtyBlock(g, 'subway', b, 1.2, 0xeef2f3);
  else block(g, which === 'up' ? truckLook().wallPaint : WALL_BAND[truckLook().wallPaint] ?? WALL_LO[tier], b);
  if (which === 'up') wallTrim(g, tier, b);
}

/**
 * Trim on the room side at the top of an upper wall piece, so the wall tiers differ in shape (O7):
 * stained walls have a bare plaster edge, painted walls a slim cornice, tiled walls a deep crown
 * moulding (at the ceiling, clear of the counters and cabinets that stand against the walls).
 */
function wallTrim(g: THREE.Group, tier: number, b: [number, number, number, number, number, number]): void {
  if (tier === 0) return;
  const [x1, y1, z1, x2, y2, z2] = b;
  const alongX = x2 - x1 > z2 - z1;
  // Which way is the room? The wall piece lies outside the floor, so the room is toward the centre.
  const dir = alongX ? (z1 > 0 ? -1 : 1) : x1 > 0 ? -1 : 1;
  const face = alongX ? (dir < 0 ? z1 : z2) : dir < 0 ? x1 : x2;
  const strip = (h0: number, h1: number, depth: number, ink: Ink) => {
    const a = face;
    const c = face + dir * depth;
    const lo = Math.min(a, c);
    const hi = Math.max(a, c);
    block(g, ink, alongX ? [x1, y1 + h0, lo, x2, y1 + h1, hi] : [lo, y1 + h0, z1, hi, y1 + h1, z2]);
  };
  const top = y2 - y1;
  if (tier === 1) strip(top - 0.04, top, 0.02, 'paperShade');
  else strip(top - 0.09, top, 0.05, 'white');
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
  if (tier === 2) {
    // A brass threshold strip across the back doorway, where tiles meet the step.
    const dr = LAYOUT.door;
    block(g, 'mustardDark', [HX - 0.16, 0.002, dr.min.z, HX - 0.04, 0.012, dr.max.z]);
  }
  if (tier === 3) {
    block(g, 'mustard', [-HX + 0.05, 0.002, -HZ + 0.07, HX - 0.05, 0.006, -HZ + 0.11]);
    block(g, 'mustard', [-HX + 0.05, 0.002, HZ - 0.06, HX - 0.05, 0.006, HZ - 0.02]);
  }
}

/**
 * The ceiling lights (9.17, redone 2 Dec 2026: the light must come from a bulb or a tube, not from nowhere, and not from
 * too many lamps): tier 0 two bare bulbs, tier 1 two shaded pendant lamps, tier 2 two long LED strips (and nothing else).
 * Each lamp is a real light shining down from where its bulb or tube is; a shade or a ceiling does not light the ceiling.
 */
function ceilingLights(g: THREE.Group): void {
  const tier = truckLook().lights;
  /** A light that shines down from (x, y, z): the light falls off with the square of the distance, so the lamp's own corner is bright and the far end dim. */
  const shine = (x: number, y: number, z: number, colour: number, base: number, distance: number, angle: number) => {
    const light = new THREE.SpotLight(colour, base * 4.2, distance, angle, 1, 2);
    light.userData = { lamp: true, base: base * 4.2 };
    light.position.set(x, y, z);
    light.target.position.set(x, 0, z);
    g.add(light, light.target);
    // No shadow map for the lamps: a spot light this wide on bare walls gives striped shadow acne (owner, 2 Dec 2026). The sun's shadows through the window stay.
  };
  // The glowing parts, listed so the game can dim them when the lights are off (owner, 8 Dec 2026: no lamps lit in the morning).
  const glow = ((g.userData.bulbs as { material: THREE.MeshBasicMaterial; on: number }[] | undefined) ?? (g.userData.bulbs = [])) as { material: THREE.MeshBasicMaterial; on: number }[];
  const bulb = (x: number, y: number, z: number, colour: number, r = 0.06) => {
    const material = new THREE.MeshBasicMaterial({ color: colour });
    glow.push({ material, on: colour });
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), material);
    mesh.position.set(x, y, z);
    g.add(mesh);
  };
  for (const x of [-1.2, 1.2]) {
    if (tier === 0) {
      // A bare bulb on a flex.
      block(g, 'ink', [x - 0.008, H - 0.3, -0.008, x + 0.008, H, 0.008]);
      bulb(x, H - 0.32, 0, 0xfff0c0);
      shine(x, H - 0.34, 0, 0xffe2a8, 0.8, 5, 1.55);
    } else if (tier === 1) {
      // A pendant lamp: a shade over the bulb, which hangs just below its rim.
      block(g, 'inkSoft', [x - 0.02, H - 0.2, -0.02, x + 0.02, H, 0.02]);
      const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.17, 0.12, 10), mat('mustard'));
      shade.position.set(x, H - 0.24, 0);
      g.add(shade);
      bulb(x, H - 0.33, 0, 0xfff0c0, 0.05);
      shine(x, H - 0.34, 0, 0xffe2a8, 0.9, 5.5, 1.5);
    }
  }
  if (tier === 2) {
    // Two long LED strips set into the ceiling, running along the truck; the light comes from the strip itself.
    for (const x of [-1.5, 1.5]) {
      block(g, 'inkSoft', [x - 0.8, H - 0.07, -0.14, x + 0.8, H - 0.04, 0.14]);
      const stripMaterial = new THREE.MeshBasicMaterial({ color: 0xfff6e2 });
      glow.push({ material: stripMaterial, on: 0xfff6e2 });
      const strip = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.012, 0.18), stripMaterial);
      strip.position.set(x, H - 0.08, 0);
      g.add(strip);
      shine(x, H - 0.1, 0, 0xfff1d8, 0.9, 5.5, 1.55);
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

/**
 * Counter tops (9.18, redone 2 Dec 2026: the tiers must differ in what they are made of, not only in colour):
 * 0 worn wood, thin, with coffee rings and a bare edge; 1 a white laminate top with a chrome nosing along the front edge and
 * a low laminate upstand on the wall; 2 a thick marble slab with a veined face, a brass edge strip, a thick overhang with
 * a dark shadow gap under it, and a tall tiled splashback on the back counter. Laminate takes the chosen counter tone;
 * the marble is tinted by it.
 */
function counterTop(g: THREE.Group, b: Box3, frontOverhang: number): void {
  const tier = truckLook().counters;
  const tone = truckLook().counterTone;
  const back = b.min.z >= 0; // the back counter (against the back wall) or the front one (under the window)
  const z0 = back ? b.min.z - 0.03 : b.min.z - frontOverhang; // the edge facing the aisle or the street
  const wallZ = back ? b.max.z : b.min.z;
  if (tier === 0) {
    // Old wood with coffee rings, burns and chips: a thin painted texture, and a bare, chipped edge.
    dirtyBlock(g, 'counter', [b.min.x - 0.02, b.max.y - 0.04, b.min.z - frontOverhang, b.max.x + 0.02, b.max.y, b.max.z + (frontOverhang === 0.05 ? 0.03 : 0)], 1.1);
    return;
  }
  if (tier === 1) {
    const box: [number, number, number, number, number, number] = [b.min.x - 0.02, b.max.y - 0.04, b.min.z - frontOverhang, b.max.x + 0.02, b.max.y, b.max.z + (frontOverhang === 0.05 ? 0.03 : 0)];
    block(g, tone, box);
    // A chrome nosing wrapped round the aisle edge.
    block(g, 'concrete', [b.min.x - 0.022, b.max.y - 0.05, z0 - 0.014, b.max.x + 0.022, b.max.y + 0.004, z0]);
    // A low laminate upstand against the wall (the back counter only: the front one stands under the window).
    if (back) block(g, tone, [b.min.x, b.max.y + 0.004, wallZ - 0.022, b.max.x, b.max.y + 0.1, wallZ - 0.004]);
    return;
  }
  // Tier 2: a thick marble slab (a face with veins), its overhang, a brass edge and a shadow gap under it.
  const slab = dirtyBlock(g, 'marble', [b.min.x - 0.03, b.max.y - 0.075, b.min.z - frontOverhang - 0.02, b.max.x + 0.03, b.max.y, b.max.z + (frontOverhang === 0.05 ? 0.03 : -0.004)], 2.4, 0xf0ede4);
  (slab.material as THREE.MeshLambertMaterial).color.set(inkColour(tone));
  const edge = back ? z0 - 0.02 : b.min.z - frontOverhang - 0.02;
  block(g, 'mustardDark', [b.min.x - 0.032, b.max.y - 0.03, edge - 0.012, b.max.x + 0.032, b.max.y, edge]);
  block(g, 'night', [b.min.x, b.max.y - 0.105, edge + 0.01, b.max.x, b.max.y - 0.075, edge + 0.05]);
  if (back) {
    // A tiled splashback up the wall behind the counter: subway tile with a thin cap.
    dirtyBlock(g, 'subway', [b.min.x, b.max.y + 0.002, wallZ - 0.03, b.max.x, b.max.y + 0.3, wallZ - 0.006], 1.2, 0xeef2f3);
    block(g, 'mustardDark', [b.min.x, b.max.y + 0.3, wallZ - 0.034, b.max.x, b.max.y + 0.318, wallZ - 0.004]);
  }
}

/**
 * The fridge on the left end wall, right next to the stock shelves (owner, 1 Dec 2026: berdempetan, but different, and
 * facing along the aisle like the shelves). Three different fridges, not three colours: 0 an old rust-spotted single
 * door with a bent handle and a grille, 1 a white two-door (freezer on top) on little feet, 2 a stainless upright
 * with two framed glass doors: bottles stand in a dark recess and the glass pane lies flat on the frame's front.
 */
function fridgeUnit(g: THREE.Group): void {
  const tier = truckLook().storage;
  const { min, max } = LAYOUT.fridge;
  const d = max.x; // the door face (x)
  const [z1, z2] = [min.z + 0.04, max.z - 0.04];
  /** A box given as (width along z, height, depth along x): [w1, y1, x1, w2, y2, x2]. */
  const fb = (ink: Ink, [w1, y1, x1, w2, y2, x2]: [number, number, number, number, number, number]) => block(g, ink, [x1, y1, w1, x2, y2, w2]);
  const mid0 = (z1 + z2) / 2;
  const halves = [[z1, mid0 - 0.01], [mid0 + 0.01, z2]] as const;
  if (tier === 0) {
    dirtyBlock(g, 'rust', [min.x, min.y, min.z, max.x, max.y, max.z], 2.2, 0xc8b890);
    // Two tall, yellowed doors with a dent, bent handles by the seam and a dark grille at the foot.
    for (const [a, b] of halves) fb('paperShade', [a, 0.16, d, b, 1.9, d + 0.03]);
    fb('grimeLight', [z1 + 0.12, 1.2, d + 0.03, z1 + 0.36, 1.34, d + 0.036]);
    fb('redDark', [z2 - 0.3, 0.35, d + 0.03, z2 - 0.18, 0.45, d + 0.036]);
    for (const w of [mid0 - 0.09, mid0 + 0.06]) {
      fb('ink', [w, 0.8, d + 0.03, w + 0.03, 1.45, d + 0.07]);
      fb('ink', [w, 1.38, d + 0.05, w + 0.03, 1.45, d + 0.07]);
    }
    fb('inkSoft', [z1 + 0.05, 0.05, d, z2 - 0.05, 0.13, d + 0.02]);
  } else if (tier === 1) {
    block(g, 'white', [min.x, min.y, min.z, max.x, max.y, max.z]);
    // Two doors side by side (the right one has the freezer on top), steel handles by the seam, little feet.
    fb('tealLight', [halves[0][0], 0.2, d, halves[0][1], 1.9, d + 0.03]);
    fb('tealLight', [halves[1][0], 0.2, d, halves[1][1], 1.3, d + 0.03]);
    fb('tealLight', [halves[1][0], 1.36, d, halves[1][1], 1.9, d + 0.03]);
    fb('concrete', [mid0 - 0.08, 0.55, d + 0.03, mid0 - 0.05, 1.3, d + 0.06]);
    fb('concrete', [mid0 + 0.05, 0.55, d + 0.03, mid0 + 0.08, 1.15, d + 0.06]);
    fb('concrete', [mid0 + 0.05, 1.45, d + 0.03, mid0 + 0.08, 1.75, d + 0.06]);
    fb('red', [z1 + 0.08, 1.74, d + 0.03, z1 + 0.24, 1.8, d + 0.036]);
    for (const z of [z1 + 0.06, z2 - 0.18]) fb('inkSoft', [z, 0, d - 0.2, z + 0.12, 0.2, d - 0.04]);
  } else {
    block(g, 'concrete', [min.x, min.y, min.z, max.x, max.y, max.z]);
    const mid = (z1 + z2) / 2;
    const glass = new THREE.MeshLambertMaterial({ color: hexColour(RISO.tealLight), transparent: true, opacity: 0.32, depthWrite: false });
    for (const [a, b] of [[z1, mid - 0.01], [mid + 0.01, z2]] as const) {
      const t = 0.04; // the frame: four bars from the body's face out to d + 0.04
      fb('inkSoft', [a, 0.14, d, a + t, 1.9, d + 0.04]);
      fb('inkSoft', [b - t, 0.14, d, b, 1.9, d + 0.04]);
      fb('inkSoft', [a + t, 1.9 - t, d, b - t, 1.9, d + 0.04]);
      fb('inkSoft', [a + t, 0.14, d, b - t, 0.14 + t, d + 0.04]);
      // Inside the frame: a dark recess, four glass shelves and rows of bottles standing in it.
      fb('night', [a + t, 0.14 + t, d + 0.002, b - t, 1.9 - t, d + 0.006]);
      const colours: Ink[] = ['red', 'mustard', 'teal', 'pink', 'white'];
      for (let shelf = 0; shelf < 4; shelf++) {
        const y = 0.3 + shelf * 0.4;
        fb('ink', [a + t, y - 0.015, d + 0.006, b - t, y, d + 0.036]);
        for (let i = 0; i < 3; i++) {
          const w0 = a + t + 0.04 + i * 0.075;
          if (w0 + 0.05 > b - t) break;
          fb(colours[(i + shelf + (a > mid ? 2 : 0)) % colours.length], [w0, y, d + 0.008, w0 + 0.05, y + 0.26, d + 0.034]);
        }
      }
      // The glass: one pane lying flat on the frame's front face (a hair in front, so the two never fight).
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(b - a - 2 * t, 1.9 - 0.14 - 2 * t), glass);
      pane.rotation.y = Math.PI / 2;
      pane.position.set(d + 0.0405, (1.9 + 0.14) / 2, (a + b) / 2);
      pane.renderOrder = 2;
      g.add(pane);
    }
    // Two long steel handles either side of the seam, a display and a light strip on top.
    fb('white', [mid - 0.05, 0.5, d + 0.04, mid - 0.035, 1.5, d + 0.08]);
    fb('white', [mid + 0.035, 0.5, d + 0.04, mid + 0.05, 1.5, d + 0.08]);
    fb('ink', [z1 + 0.1, 1.93, d, z2 - 0.1, 1.99, d + 0.02]);
    fb('tealLight', [z1 + 0.16, 1.945, d + 0.02, z1 + 0.3, 1.975, d + 0.024]);
  }
}

/**
 * The stock shelves at the back of the left end (owner, 1 Dec 2026: the upgrade must change the furniture, not stick a
 * tag on it): 0 a few crooked planks on iron brackets with crates on the floor, 1 a free-standing steel rack with
 * four wire shelves and bins, 2 a proper pantry unit, with a cupboard below (two doors and a steel top), side panels
 * and three open shelves above holding labelled clear tubs with red lids.
 */
function shelvesUnit(g: THREE.Group): void {
  const tier = truckLook().storage;
  const s = LAYOUT.stockShelves;
  const fx = s.max.x; // the open face
  const z1 = s.min.z;
  const z2 = s.max.z;
  const sack = (x: number, y: number, z: number, ink: Ink = 'wood') => {
    const m = new THREE.Mesh(new THREE.DodecahedronGeometry(0.15, 0), mat(ink));
    m.scale.set(1.1, 1.25, 1);
    m.position.set(x, y + 0.18, z);
    g.add(m);
  };
  if (tier === 0) {
    // Two planks, one a little lower at the far end, on black iron brackets; crates stacked on the floor.
    for (const [y, drop] of [[1.35, 0.03], [0.8, 0.0]] as const) {
      block(g, 'woodDark', [s.min.x, y - drop, z1, fx - 0.04, y - drop + 0.04, z2 - 0.05]);
      for (const z of [z1 + 0.06, (z1 + z2) / 2, z2 - 0.14]) block(g, 'ink', [s.min.x, y - 0.2, z, s.min.x + 0.04, y - 0.04, z + 0.04]);
      for (const z of [z1 + 0.06, (z1 + z2) / 2, z2 - 0.14]) block(g, 'ink', [s.min.x + 0.04, y - 0.06, z, fx - 0.1, y - 0.03, z + 0.04]);
    }
    sack(s.min.x + 0.25, 0.84, z1 + 0.3);
    block(g, 'paperShade', [s.min.x + 0.08, 1.39, z1 + 0.1, s.min.x + 0.38, 1.6, z1 + 0.42]);
    block(g, furniture(), [s.min.x, 0, z1 + 0.05, fx - 0.05, 0.3, z1 + 0.35]);
    block(g, 'woodDark', [s.min.x, 0.3, z1 + 0.12, fx - 0.12, 0.58, z1 + 0.4]);
    block(g, furniture(), [s.min.x, 0, z1 + 0.38, fx - 0.08, 0.28, z1 + 0.78]);
    block(g, 'woodDark', [s.min.x, 0, z1 + 0.82, fx - 0.12, 0.34, z2 - 0.03]);
  } else if (tier === 1) {
    // A steel rack: four posts, four wire shelves and a skirting of bins.
    for (const x of [s.min.x + 0.03, fx - 0.06]) for (const z of [z1 + 0.02, (z1 + z2) / 2 - 0.02, z2 - 0.06]) block(g, 'inkSoft', [x, 0, z, x + 0.04, 1.85, z + 0.04]);
    const colours: Ink[] = ['teal', 'mustard', 'red', 'tealLight'];
    for (let level = 0; level < 4; level++) {
      const y = 0.2 + level * 0.5;
      block(g, 'concrete', [s.min.x + 0.02, y, z1 + 0.04, fx - 0.005, y + 0.03, z2 - 0.04]);
      for (let i = 0; i < 4; i++) {
        const z = z1 + 0.06 + i * 0.28;
        if ((level + i) % 3 === 2) sack(s.min.x + 0.27, y + 0.03, z + 0.14);
        else block(g, colours[(level + i) % colours.length], [s.min.x + 0.08, y + 0.03, z, fx - 0.1, y + 0.3, z + 0.24]);
      }
    }
  } else {
    // A built-in pantry unit.
    const t = 0.03;
    block(g, furniture(), [s.min.x, 0, z1, fx + 0.02, 2.0, z1 + t]);
    block(g, furniture(), [s.min.x, 0, z2 - t, fx + 0.02, 2.0, z2]);
    block(g, 'woodDark', [s.min.x, 0, z1 + t, s.min.x + 0.02, 2.0, z2 - t]);
    // The cupboard: a plinth, a steel top and two doors with handles.
    block(g, furniture(), [s.min.x + 0.02, 0.08, z1 + t, fx - 0.04, 0.9, z2 - t]);
    block(g, 'inkSoft', [s.min.x + 0.02, 0, z1 + t, fx - 0.06, 0.08, z2 - t]);
    block(g, 'concrete', [s.min.x + 0.02, 0.9, z1 + t, fx + 0.03, 0.94, z2 - t]);
    const mid = (z1 + z2) / 2;
    for (const [a, b] of [[z1 + t + 0.02, mid - 0.01], [mid + 0.01, z2 - t - 0.02]] as const) {
      block(g, 'woodDark', [fx - 0.04, 0.12, a, fx - 0.015, 0.86, b]);
      block(g, 'mustard', [fx - 0.015, 0.5, (a + b) / 2 - 0.02, fx, 0.62, (a + b) / 2 + 0.02]);
    }
    // Three open shelves above, with clear tubs (labels on the front) and a row of jars.
    for (let level = 0; level < 3; level++) {
      const y = 1.2 + level * 0.36;
      block(g, furniture(), [s.min.x + 0.02, y, z1 + t, fx, y + 0.03, z2 - t]);
      for (let i = 0; i < 4; i++) {
        const z = z1 + t + 0.03 + i * 0.27;
        block(g, 'tealLight', [s.min.x + 0.1, y + 0.03, z, fx - 0.1, y + 0.3, z + 0.23]);
        block(g, 'red', [s.min.x + 0.09, y + 0.3, z - 0.005, fx - 0.09, y + 0.33, z + 0.235]);
        block(g, 'white', [fx - 0.1, y + 0.1, z + 0.05, fx - 0.092, y + 0.2, z + 0.18]);
      }
    }
    block(g, furniture(), [s.min.x + 0.02, 1.95, z1 + t, fx + 0.02, 2.0, z2 - t]);
  }
}

/**
 * The cup and packaging station (owner, 1 Dec 2026): on the white front counter, at the far end from the till, so
 * everything is at hand for the next customer: stacks of paper cups with a stack of lids, flat takeaway boxes and a
 * napkin holder. Low and tidy; nothing stands in the window's view.
 */
function cupStation(g: THREE.Group): void {
  const top = 1.0; // the counter's surface
  const z = -HZ + 0.2;
  const cyl = (ink: Ink, r1: number, r2: number, h: number, px: number, py: number, pz: number) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r2, r1, h, 12), mat(ink));
    m.position.set(px, py + h / 2, pz);
    g.add(m);
  };
  // Three stacks of paper cups, narrower at the bottom, each with a coloured rim.
  for (let i = 0; i < 3; i++) {
    const x = -1.72 + i * 0.1;
    cyl('white', 0.036, 0.047, 0.24, x, top, z);
    cyl(i === 1 ? 'red' : 'teal', 0.048, 0.048, 0.02, x, top + 0.24, z);
  }
  // A stack of lids.
  cyl('tealLight', 0.05, 0.05, 0.09, -1.4, top, z);
  // Two stacks of flat takeaway boxes, one cream and one pink.
  for (let i = 0; i < 3; i++) block(g, 'paperShade', [-1.3, top + i * 0.05, z - 0.09, -1.12, top + i * 0.05 + 0.045, z + 0.09]);
  for (let i = 0; i < 2; i++) block(g, 'pink', [-1.3, top + 0.15 + i * 0.05, z - 0.08, -1.14, top + 0.195 + i * 0.05, z + 0.08]);
  // A napkin holder at the back, against the wall.
  block(g, 'concrete', [-1.62, top, -HZ + 0.06, -1.5, top + 0.1, -HZ + 0.17]);
  block(g, 'white', [-1.6, top + 0.1, -HZ + 0.075, -1.52, top + 0.15, -HZ + 0.155]);
}

/**
 * The little things that make the truck feel lived in (9.8): a rug at the window, ceiling lamps,
 * a rail of utensils, a fire extinguisher, a mop and bucket and crates under the back counter.
 */
function details(g: THREE.Group): void {
  rug(g);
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
}

/**
 * The counters' cabinets (owner, 3 Dec 2026: a plain slab with crates half sunk in its face looked like random tiles):
 * a real run of kitchen units along the back wall: a dark toe-kick at the foot, six units each with a drawer over a door,
 * every front a slightly raised panel with an even gap round it and a metal handle, the carcass showing between them in the
 * furniture colour. Nothing sticks out more than 3 cm, so the aisle stays clear. The front counter gets the same run.
 */
function cabinetRun(g: THREE.Group, c: Box3, face: 'z-' | 'z+'): void {
  const out = face === 'z-' ? -1 : 1; // which way the aisle lies from the carcass
  const zf = face === 'z-' ? c.min.z : c.max.z; // the aisle face
  const top = c.max.y - 0.04;
  /** A box standing on the face, from d1 to d2 metres out into the aisle. */
  const front = (ink: Ink, x1: number, y1: number, x2: number, y2: number, d1: number, d2: number) =>
    block(g, ink, [x1, y1, out < 0 ? zf - d2 : zf + d1, x2, y2, out < 0 ? zf - d1 : zf + d2]);
  block(g, furniture(), [c.min.x, 0, c.min.z, c.max.x, top, c.max.z]);
  // The toe-kick: a dark plinth, flush with the face, so the units seem to stand on it.
  front('ink', c.min.x, 0, c.max.x, 0.1, -0.004, 0.004);
  const units = Math.round((c.max.x - c.min.x) / 0.57);
  const w = (c.max.x - c.min.x) / units;
  const gap = 0.012;
  for (let i = 0; i < units; i++) {
    const x1 = c.min.x + i * w + gap;
    const x2 = c.min.x + (i + 1) * w - gap;
    const xm = (x1 + x2) / 2;
    // The door below, the drawer above: raised fronts in the darker partner colour.
    front(furnitureDark(), x1, 0.12, x2, 0.66, -0.004, 0.012);
    front(furnitureDark(), x1, 0.69, x2, top - 0.03, -0.004, 0.012);
    // A vertical bar handle on the door (on the side away from the hinge), a horizontal one on the drawer.
    const hx = i % 2 === 0 ? x2 - 0.06 : x1 + 0.06;
    front('concrete', hx - 0.008, 0.46, hx + 0.008, 0.62, 0.012, 0.03);
    const hy = (0.69 + top - 0.03) / 2;
    front('concrete', xm - 0.07, hy - 0.008, xm + 0.07, hy + 0.008, 0.012, 0.03);
  }
}

export function buildTruck(): THREE.Group {
  const g = new THREE.Group();
  const w = LAYOUT.window;

  // Floor and ceiling.
  floor(g);
  block(g, 'paperShade', [-HX, H, -HZ, HX, H + 0.1, HZ]); // a pale ceiling, so it reads as a ceiling and not a black void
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
    [-HX - T, -HZ, -HX, HZ],
    [HX, -HZ, HX + T, dr.min.z],
    [HX, dr.max.z, HX + T, HZ],
  ] as const) {
    wallPiece(g, 'up', [x1, 0.9, z1, x2, H, z2]);
    wallPiece(g, 'lo', [x1, 0, z1, x2, 0.9, z2]);
  }
  wallPiece(g, 'up', [HX, dr.max.y, dr.min.z, HX + T, H, dr.max.z]);
  details(g);
  sink(g);
  fryer(g);
  wallCabinets(g);
  // A metal step outside the door, where the Manager stands.
  block(g, 'inkSoft', [HX + T, -0.08, -0.55, HX + 0.75, 0, 0.55]);

  // Front counter (under the window) with a white top.
  const fc = LAYOUT.frontCounter;
  cabinetRun(g, fc, 'z+');
  counterTop(g, fc, 0.05);

  till(g);

  fridgeUnit(g);
  shelvesUnit(g);
  cupStation(g);

  // Back counter, red espresso machine, menu board, recipe binders.
  const bc = LAYOUT.backCounter;
  cabinetRun(g, bc, 'z-');
  counterTop(g, bc, 0.03);
  const c = LAYOUT.coffeeMachine;
  espressoMachine(g, c);
  grinder(g);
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

  // The serving window's roll-down shutter (owner, 9 Dec 2026): slats that unroll from the top of the opening, a red pull bar at the
  // bottom, side guides, and a lever on the wall beside it. `setShutter(0…1)`: 0 open (rolled up out of sight), 1 closed.
  const win = LAYOUT.window;
  const shutter = new THREE.Group();
  shutter.position.set(0, win.max.y, -HZ + 0.03);
  // Shut tight (owner, 9 Dec 2026: no gaps, it is a truck for the road): the slats touch each other, run a hand into the wall at both
  // sides and sit on a solid backing, so no daylight shows between them; the grooves are lines drawn on the face, not slits.
  block(shutter, truckLook().wallPaint, [-1.62, -1.06, 0.04, 1.62, 0.02, 0.06]); // the solid backing: the colour of the inside walls, so it matches from within
  for (let k = 1; k < 10; k++) block(shutter, 'paperShade', [-1.5, -k * 0.1 - 0.004, 0.06, 1.5, -k * 0.1 + 0.004, 0.063]); // faint seams on the inside face
  for (let k = 0; k < 10; k++) block(shutter, 'concrete', [-1.6, -(k + 1) * 0.1, 0, 1.6, -k * 0.1, 0.04]);
  for (let k = 1; k < 10; k++) block(shutter, 'inkSoft', [-1.6, -k * 0.1 - 0.006, -0.003, 1.6, -k * 0.1 + 0.006, 0]); // the grooves
  block(shutter, 'red', [-1.61, -1.07, -0.02, 1.61, -0.99, 0.075]); // the pull bar, seated on the sill
  block(shutter, 'ink', [-0.1, -1.03, -0.04, 0.1, -0.99, -0.02]); // its handle
  g.add(shutter);
  block(g, 'inkSoft', [-1.5, win.max.y + 0.004, -HZ + 0.008, 1.5, win.max.y + 0.11, -HZ + 0.1]); // the roller box above the opening
  const sl = LAYOUT.shutterLever;
  const lx = (sl.min.x + sl.max.x) / 2;
  block(g, 'inkSoft', [sl.min.x, sl.min.y, -HZ + 0.006, sl.max.x, sl.max.y, -HZ + 0.03]); // a steel plate
  block(g, 'concrete', [sl.min.x + 0.03, sl.min.y + 0.04, -HZ + 0.03, sl.max.x - 0.03, sl.min.y + 0.1, -HZ + 0.05]); // the slot's guide
  block(g, 'concrete', [sl.min.x + 0.12, sl.min.y + 0.1, -HZ + 0.03, sl.min.x + 0.18, sl.max.y - 0.06, -HZ + 0.045]); // the slot
  const lever = new THREE.Group();
  lever.position.set(lx, (sl.min.y + sl.max.y) / 2, -HZ + 0.045);
  block(lever, 'ink', [-0.012, -0.02, 0, 0.012, 0.2, 0.06]); // the arm, hinged at its foot
  block(lever, 'red', [-0.03, 0.18, 0.04, 0.03, 0.26, 0.1]); // the grip
  g.add(lever);
  // The light switches: a white plate with a rocker for each circuit, inside beside the back door, and one outside.
  const rockers: THREE.Group[] = [];
  const plate = (x: number, z1: number, z2: number, face: 1 | -1, count: number) => {
    const y1 = 1.2;
    const px = x + face * 0.004; // a hair off the wall, so the plate's back never shares its plane
    block(g, 'white', [Math.min(px, px + face * 0.03), y1, z1 - 0.02, Math.max(px, px + face * 0.03), y1 + 0.28, z2 + 0.02]);
    for (let k = 0; k < count; k++) {
      const a = z1 + k * ((z2 - z1) / count) + 0.02;
      const b = z1 + (k + 1) * ((z2 - z1) / count) - 0.02;
      const rocker = new THREE.Group();
      rocker.position.set(px + face * 0.03, y1 + 0.14, (a + b) / 2);
      block(rocker, 'paperShade', [0, -0.07, -(b - a) / 2, face * 0.025, 0.07, (b - a) / 2]);
      g.add(rocker);
      rockers.push(rocker);
    }
  };
  plate(HX, 0.62, 1.0, -1, 2); // inside: ceiling lamps, then the outdoor lights
  g.userData.setSwitches = (indoorOn: boolean, outdoorOn: boolean) => {
    const states = [indoorOn, outdoorOn];
    rockers.forEach((r, i) => (r.rotation.z = (states[i] ? 1 : -1) * 0.35));
  };
  g.userData.setSwitches(true, false);
  g.userData.setShutter = (closed: number) => {
    shutter.scale.y = Math.max(0.001, closed);
    shutter.visible = closed > 0.01;
    lever.rotation.z = (closed > 0.5 ? 1 : -1) * 0.7;
  };
  g.userData.setShutter(0);

  // Back door with a little window and a handle. It hangs on a hinge at its −z edge and swings
  // outwards; `setDoor(0…1)` opens it, `setDoor(0, t)` with a time gives the knocking rattle.
  const d = LAYOUT.door;
  // The pin sits on the OUTER face of the wall (owner, 9 Dec 2026: the open leaf cut through the wall and the frame), so the whole
  // leaf swings out clear of it and lies free beside the doorway.
  const hinge = new THREE.Group();
  hinge.userData.outdoorLit = true;
  const pinX = d.max.x + 0.12;
  hinge.position.set(pinX, 0, d.min.z);
  const local = (b: [number, number, number, number, number, number]) =>
    [b[0] - pinX, b[1], b[2] - d.min.z, b[3] - pinX, b[4], b[5] - d.min.z] as [number, number, number, number, number, number];
  block(hinge, truckLook().paint, local([d.min.x - 0.02, d.min.y, d.min.z, d.max.x, d.max.y, d.max.z])); // painted like the body, so the open leaf never looks black
  // The INSIDE face is the outside face seen from behind (owner, 9 Dec 2026: one door, so the same door): the same painted panel with
  // its white border, kick plate, window, lever handle and hinges. Each layer sits a little further in than the one before.
  {
    const xi = d.min.x - 0.02; // the leaf's inner face; the interior lies towards −x
    const z1 = d.min.z + 0.05;
    const z2 = d.max.z - 0.05;
    const at = (depthA: number, depthB: number, y1: number, ya: number, zA: number, zB: number): [number, number, number, number, number, number] => local([xi - depthB, y1, zA, xi - depthA, ya, zB]);
    const paint = truckLook().paint;
    block(hinge, paint, at(0, 0.012, 0.06, 2.06, z1, z2)); // the painted panel
    for (const [ya, yb] of [[0.06, 0.12], [2.0, 2.06]]) block(hinge, 'white', at(0.012, 0.032, ya, yb, z1, z2)); // border: bottom and top
    for (const [za, zb] of [[z1, z1 + 0.06], [z2 - 0.06, z2]]) block(hinge, 'white', at(0.0125, 0.0325, 0.12, 2.0, za, zb)); // border: sides
    block(hinge, 'concrete', at(0.013, 0.036, 0.12, 0.42, z1 + 0.06, z2 - 0.06)); // kick plate
    block(hinge, 'inkSoft', at(0.014, 0.05, 1.15, 1.85, -0.24, 0.24)); // window frame
    block(hinge, 'tealLight', at(0.05, 0.06, 1.2, 1.8, -0.19, 0.19)); // the pane
    block(hinge, 'ink', at(0.06, 0.07, 1.49, 1.51, -0.19, 0.19)); // a bar across it
    block(hinge, 'concrete', at(0.015, 0.074, 0.98, 1.06, z2 - 0.2, z2 - 0.08)); // handle plate
    block(hinge, 'concrete', at(0.074, 0.12, 1.0, 1.04, z2 - 0.19, z2 - 0.09)); // the lever
    for (const y of [0.4, 1.0, 1.7]) block(hinge, 'ink', at(0.016, 0.08, y, y + 0.14, z1 - 0.02, z1 + 0.04)); // hinges
  }
  // The OUTSIDE face (owner, 8 Dec 2026: from outside it was a flat slab): a panel in the truck's own colour with a raised border,
  // a window, a lever handle, hinges, a kick plate and a rubber seal. Every layer sits on its own plane in front of the one before.
  {
    const z1 = d.min.z + 0.05;
    const z2 = d.max.z - 0.05;
    const x0 = d.max.x; // the leaf's outer face
    const paint = truckLook().paint;
    block(hinge, paint, local([x0, 0.06, z1, x0 + 0.02, 2.06, z2])); // the painted panel
    for (const [ya, yb] of [[0.06, 0.12], [2.0, 2.06]]) block(hinge, 'white', local([x0 + 0.02, ya, z1, x0 + 0.04, yb, z2])); // border: bottom and top
    for (const [za, zb] of [[z1, z1 + 0.06], [z2 - 0.06, z2]]) block(hinge, 'white', local([x0 + 0.02, 0.12, za, x0 + 0.04, 2.0, zb])); // border: sides
    block(hinge, 'concrete', local([x0 + 0.02, 0.12, z1 + 0.06, x0 + 0.045, 0.42, z2 - 0.06])); // kick plate
    block(hinge, 'inkSoft', local([x0 + 0.02, 1.15, -0.24, x0 + 0.05, 1.85, 0.24])); // window frame
    block(hinge, 'tealLight', local([x0 + 0.05, 1.2, -0.19, x0 + 0.06, 1.8, 0.19])); // the pane
    block(hinge, 'ink', local([x0 + 0.06, 1.49, -0.19, x0 + 0.07, 1.51, 0.19])); // a bar across it
    block(hinge, 'concrete', local([x0 + 0.03, 0.98, 0.3, x0 + 0.07, 1.06, 0.42])); // handle plate
    block(hinge, 'concrete', local([x0 + 0.07, 1.0, 0.31, x0 + 0.12, 1.04, 0.41])); // the lever
    for (const y of [0.4, 1.0, 1.7]) block(hinge, 'ink', local([x0 + 0.03, y, z1 - 0.02, x0 + 0.08, y + 0.14, z1 + 0.04])); // hinges
  }
  g.add(hinge);
  g.userData.setDoor = (open: number, knockTime?: number) => {
    // Knocking: two quick rattles, then a pause.
    const rattle =
      knockTime === undefined ? 0 : (Math.sin(knockTime * 40) * 0.025 * (knockTime % 1.6 < 0.45 ? 1 : 0));
    // +y rotation swings the free (+z) edge towards +x: outwards, away from the player.
    hinge.rotation.y = open * 2.0 + rattle;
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
  // The screen faces +z, towards whoever serves (the keyboard stands in front of it), turned a little to the left
  // (−x) because the server stands to its left, near the middle of the truck.
  computer.rotation.y = -0.5;
  block(computer, 'ink', [-0.12, 0, -0.06, 0.12, 0.02, 0.06]);
  block(computer, 'inkSoft', [-0.02, 0.02, -0.02, 0.02, 0.1, 0.02]);
  block(computer, 'ink', [-0.19, 0.1, -0.015, 0.19, 0.3, 0.03]);
  block(computer, 'teal', [-0.17, 0.12, 0.03, 0.17, 0.28, 0.034]);
  for (let r = 0; r < 3; r++) block(computer, 'white', [-0.14, 0.15 + r * 0.045, 0.034, 0.1 - r * 0.03, 0.17 + r * 0.045, 0.038]);
  block(computer, 'paper', [-0.16, 0, 0.09, 0.16, 0.012, 0.14]);
  g.add(computer);

  // The wall calendar: a white sheet with a red header and a grid of days.
  const cl = LAYOUT.calendar;
  const calendar = new THREE.Group();
  calendar.position.set((cl.min.x + cl.max.x) / 2, (cl.min.y + cl.max.y) / 2, cl.min.z - 0.01);
  block(calendar, 'white', [-0.26, -0.34, -0.012, 0.26, 0.34, 0.004]);
  block(calendar, 'red', [-0.25, 0.2, -0.016, 0.25, 0.33, 0.002]);
  for (let r = 0; r < 4; r++) for (let c = 0; c < 5; c++) block(calendar, 'inkSoft', [-0.2 + c * 0.082, -0.27 + r * 0.1, -0.016, -0.14 + c * 0.082, -0.2 + r * 0.1, -0.012]);
  calendar.scale.set(1.08, 1.08, 1);
  g.add(calendar);

  // The pinboard: cork with a wooden frame and a few pinned badges.
  const bb = LAYOUT.badgeBoard;
  const board = new THREE.Group();
  board.position.set((bb.min.x + bb.max.x) / 2, (bb.min.y + bb.max.y) / 2, bb.max.z + 0.01);
  block(board, 'woodDark', [-0.45, -0.35, -0.02, 0.45, 0.35, 0.02]);
  block(board, 'wood', [-0.41, -0.31, 0.015, 0.41, 0.31, 0.03]);
  // Neat paper notes with a pin each and a few lines of writing (small tilts, like real notes), and a row of pin holes round the cork.
  const notes: [number, number, number, Ink, number][] = [[-0.24, 0.1, 0.04, 'paper', 3], [0.02, 0.13, -0.03, 'peach', 2], [0.26, 0.08, 0.05, 'pink', 3], [-0.12, -0.14, -0.04, 'tealLight', 2], [0.15, -0.15, 0.03, 'paper', 3]];
  for (const [x, y, tilt, ink, lines] of notes) {
    const note = new THREE.Group();
    note.position.set(x, y, 0.03);
    note.rotation.z = tilt;
    block(note, 'woodDark', [-0.092, -0.102, 0, 0.092, 0.098, 0.004]); // a soft shadow edge
    block(note, ink, [-0.09, -0.1, 0.004, 0.09, 0.1, 0.012]);
    for (let k = 0; k < lines; k++) block(note, 'inkSoft', [-0.07, 0.05 - k * 0.045, 0.012, 0.07 - (k % 2) * 0.03, 0.058 - k * 0.045, 0.015]);
    const pin = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 6), mat('red'));
    pin.position.set(0, 0.085, 0.02);
    note.add(pin);
    board.add(note);
  }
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
  block(sign, 'woodDark', [-0.01, -0.22, -0.01, 0.01, -0.04, 0.01]);
  return sign;
}

// ── People ────────────────────────────────────────────────────────────────────────────
// Customers and the Manager are built in character.ts.
export { buildCustomer, buildManager, type CustomerModel } from './character';

/**
 * Lights the truck's inside like a real room (owner, 2 Dec 2026: the shade was flat): the sky's soft light (ambient and
 * hemisphere) barely reaches it (`indoor.value` is how much does), so the light comes from the ceiling lamps, falling off
 * with distance, and the sun through the window; corners and the undersides of things go properly dark. Done by giving
 * the inside its own copies of the materials with the soft light scaled down (the outside shares the same inks and keeps
 * its full light).
 */
export function lightFromLamps(truck: THREE.Object3D, indoor: { value: number }): void {
  const copies = new Map<THREE.Material, THREE.Material>();
  truck.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || Array.isArray(mesh.material) || !(mesh.material as THREE.MeshLambertMaterial).isMeshLambertMaterial) return;
    // Things that face the open air (the back door's leaf, the switch outside) keep the full sky light (owner, 9 Dec 2026: the door looked black).
    for (let a: THREE.Object3D | null = mesh; a; a = a.parent) if (a.userData.outdoorLit) return;
    let copy = copies.get(mesh.material);
    if (!copy) {
      copy = mesh.material.clone();
      copy.onBeforeCompile = (shader) => {
        shader.uniforms.uIndoor = indoor;
        shader.fragmentShader = 'uniform float uIndoor;\n' + shader.fragmentShader.replace('#include <lights_fragment_maps>', 'irradiance *= uIndoor;\n#include <lights_fragment_maps>');
      };
      copy.customProgramCacheKey = () => 'indoor';
      copies.set(mesh.material, copy);
    }
    mesh.material = copy;
  });
}
