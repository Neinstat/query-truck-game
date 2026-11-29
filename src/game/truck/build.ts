/**
 * Low-poly models for the food truck, built from boxes, cylinders and spheres in the palette
 * (art/riso.ts), flat-shaded. ⚠ PLACEHOLDER models (docs/ASSETS.md): to be replaced by CC0 3D
 * packs later.
 */
import * as THREE from 'three';
import type { Ink } from '../art/riso';
import { inkColour } from './colour';
import { truckLook } from './look';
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
 * The espresso machine on the back counter, by upgrade tier (7.2): 0 an old dented one, 1 the
 * red one with its pressure gauge, 2 a modern chrome one with two group heads and a display.
 */
function espressoMachine(g: THREE.Group, c: Box3): void {
  const tier = truckLook().machine;
  const body = tier === 0 ? 'woodDark' : tier === 1 ? 'red' : 'white';
  block(g, body, [c.min.x, c.min.y, c.min.z, c.max.x, c.max.y - 0.08, c.max.z]);
  block(g, tier === 2 ? 'tealLight' : 'paperShade', [c.min.x + 0.04, c.max.y - 0.08, c.min.z + 0.04, c.max.x - 0.04, c.max.y, c.max.z - 0.04]);
  if (tier === 0) {
    // A dent in the side and a patch of rust-coloured tape.
    block(g, 'redDark', [c.min.x + 0.05, c.min.y + 0.3, c.min.z - 0.012, c.min.x + 0.2, c.min.y + 0.4, c.min.z]);
    block(g, 'inkSoft', [c.max.x - 0.2, c.max.y - 0.3, c.min.z - 0.01, c.max.x - 0.05, c.max.y - 0.2, c.min.z]);
  } else {
    const gauge = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.02, 12), mat(tier === 2 ? 'mustard' : 'white'));
    gauge.rotation.x = Math.PI / 2;
    gauge.position.set((c.min.x + c.max.x) / 2, c.max.y - 0.2, c.min.z - 0.005);
    g.add(gauge);
  }
  if (tier === 2) {
    // A glowing display strip and a steam wand.
    block(g, 'tealLight', [c.min.x + 0.12, c.max.y - 0.3, c.min.z - 0.012, c.max.x - 0.12, c.max.y - 0.26, c.min.z]);
    block(g, 'inkSoft', [c.max.x - 0.03, c.min.y + 0.1, c.min.z + 0.1, c.max.x + 0.02, c.max.y - 0.2, c.min.z + 0.14]);
  }
  for (const x of [c.min.x + 0.15, c.max.x - 0.15]) {
    block(g, 'ink', [x - 0.05, c.min.y + 0.16, c.min.z - 0.06, x + 0.05, c.min.y + 0.22, c.min.z]);
    block(g, 'white', [x - 0.04, c.min.y, c.min.z - 0.05, x + 0.04, c.min.y + 0.08, c.min.z + 0.03]);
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
  lamp.position.set(front + 0.7, 1.9, 0);
  g.add(lamp);
}


/**
 * The inside of the truck is earned (9.17, owner's request 29 Nov 2026): the floor, the walls and the lights
 * start grimy and dim, and coins buy cleaner, then nicer ones. Tier 1 of each is the original truck.
 */
const WALL_UP: Record<number, Ink> = { 0: 'paperShade', 1: 'paper', 2: 'paper' };
const WALL_LO: Record<number, Ink> = { 0: 'tealDark', 1: 'teal', 2: 'white' };

function floor(g: THREE.Group): void {
  const tier = truckLook().floor;
  if (tier === 0) {
    // Dark, sticky boards with stains, a spill and crumbs.
    block(g, 'woodDark', [-HX, -0.1, -HZ, HX, 0, HZ]);
    for (let x = -HX + 0.413; x < HX - 0.1; x += 0.4) block(g, 'grime', [x, 0, -HZ, x + 0.03, 0.003, HZ]);
    const stains: [number, number, number, number, Ink, number][] = [
      [-2.4, -0.7, 0.9, 0.5, 'grime', 0.005], [-0.6, 0.3, 0.6, 0.7, 'grime', 0.0045], [1.4, -0.5, 0.8, 0.45, 'grime', 0.005],
      [2.3, 0.5, 0.5, 0.5, 'grime', 0.0045], [-1.8, 0.6, 0.35, 0.3, 'grimeLight', 0.0055], [0.4, -0.2, 0.3, 0.25, 'grimeLight', 0.0055],
    ];
    for (const [x, z, w, d, ink, y] of stains) block(g, ink, [x, 0.0025, z, x + w, y, z + d]);
    for (const [x, z] of [[-2.9, 0.2], [-1.2, -0.4], [0.9, 0.7], [2.6, -0.8], [1.9, 0.2], [-0.2, 0.85]]) block(g, 'grimeLight', [x, 0.0025, z, x + 0.07, 0.007, z + 0.06]);
    return;
  }
  if (tier === 1) {
    block(g, 'wood', [-HX, -0.1, -HZ, HX, 0, HZ]);
    // Floor boards' gaps, off the counters' edges (shared planes flicker).
    for (let x = -HX + 0.413; x < HX - 0.1; x += 0.4) block(g, 'woodDark', [x, 0, -HZ, x + 0.02, 0.003, HZ]);
    return;
  }
  // Tiles: a checkerboard of cells (tier 2), or shiny teal and white with a mustard border (tier 3).
  const a: Ink = tier === 2 ? 'paper' : 'white';
  const b: Ink = tier === 2 ? 'tealLight' : 'teal';
  block(g, a, [-HX, -0.1, -HZ, HX, 0, HZ]);
  const cell = 0.4;
  for (let i = 0; i < 15; i++) {
    for (let j = 0; j < 6; j++) {
      if ((i + j) % 2) continue;
      block(g, b, [-HX + i * cell + 0.012, 0, -HZ + j * cell + 0.012, -HX + (i + 1) * cell - 0.012, 0.004, -HZ + (j + 1) * cell - 0.012]);
    }
  }
  if (tier === 3) {
    block(g, 'mustard', [-HX + 0.05, 0.004, -HZ + 0.07, HX - 0.05, 0.008, -HZ + 0.11]);
    block(g, 'mustard', [-HX + 0.05, 0.004, HZ - 0.09, HX - 0.05, 0.008, HZ - 0.05]);
  }
}

/** Damp patches and greasy smudges on the stained walls (walls tier 0), set a hair off the plaster. */
function wallGrime(g: THREE.Group): void {
  if (truckLook().walls !== 0) return;
  // Back wall (inner face at z = HZ), front wall right of the window (inner face at z = −HZ), left end wall.
  const patches: [number, number, number, number, number, number, Ink][] = [
    [1.25, 1.9, HZ - 0.006, 1.75, 2.3, HZ, 'grimeLight'],
    [-2.7, 1.9, HZ - 0.006, -2.3, 2.3, HZ, 'grimeLight'],
    [2.0, 1.2, HZ - 0.006, 2.5, 1.5, HZ, 'grime'],
    [1.8, 1.5, -HZ, 2.35, 2.25, -HZ + 0.006, 'grime'],
    [-2.8, 1.3, -HZ, -2.4, 1.7, -HZ + 0.006, 'grime'],
    [-2.0, 2.0, -HZ, -1.6, 2.3, -HZ + 0.006, 'grimeLight'],
  ];
  for (const [x1, y1, z1, x2, y2, z2, ink] of patches) block(g, ink, [x1, y1, z1, x2, y2, z2]);
}

/** The ceiling lights (9.17): bare bulbs, shaded lamps, or shaded lamps plus a string of bulbs. */
function ceilingLights(g: THREE.Group): void {
  const tier = truckLook().lights;
  for (const x of [-1.2, 1.2]) {
    if (tier === 0) {
      block(g, 'ink', [x - 0.008, H - 0.3, -0.008, x + 0.008, H, 0.008]);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), new THREE.MeshBasicMaterial({ color: 0xd9c98e }));
      bulb.position.set(x, H - 0.32, 0);
      g.add(bulb);
      continue;
    }
    block(g, 'inkSoft', [x - 0.02, H - 0.2, -0.02, x + 0.02, H, 0.02]);
    const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.17, 0.12, 10), mat('mustard'));
    shade.position.set(x, H - 0.24, 0);
    g.add(shade);
    block(g, 'paper', [x - 0.07, H - 0.31, -0.07, x + 0.07, H - 0.29, 0.07]);
  }
  if (tier === 2) {
    // A string of little bulbs sagging across the ceiling, and a warm light under it.
    block(g, 'ink', [-HX + 0.2, H - 0.05, -0.62, HX - 0.2, H - 0.04, -0.6]);
    for (let i = 0; i < 12; i++) {
      const x = -HX + 0.45 + i * 0.46;
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), new THREE.MeshBasicMaterial({ color: i % 2 ? 0xffe39a : 0xffc27a }));
      bulb.position.set(x, H - 0.1 - Math.sin((i / 11) * Math.PI) * 0.03, -0.61);
      g.add(bulb);
    }
    const glow = new THREE.PointLight(0xffe2a8, 0.7, 4.5);
    glow.position.set(0, H - 0.3, -0.4);
    g.add(glow);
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
  const ink: Ink = tier === 0 ? 'woodDark' : tier === 1 ? 'white' : 'tealLight';
  block(g, ink, [b.min.x - 0.02, b.max.y - 0.04, b.min.z - frontOverhang, b.max.x + 0.02, b.max.y, b.max.z + (frontOverhang === 0.05 ? 0.03 : 0)]);
  if (tier === 0) {
    // Coffee rings and a chipped corner (stains set on top, clear of what stands there).
    for (const [x, z] of [[-0.45, 0.45], [0.95, 0.4], [-1.0, 0.3]]) {
      const zz = b.min.z < 0 ? b.min.z + 0.12 + (z - 0.3) * 0.1 : b.max.z - 0.3 + (z - 0.3) * 0.2;
      block(g, 'grime', [x, b.max.y, zz, x + 0.12, b.max.y + 0.003, zz + 0.12]);
      block(g, 'woodDark', [x + 0.025, b.max.y + 0.003, zz + 0.025, x + 0.095, b.max.y + 0.005, zz + 0.095]);
    }
  } else if (tier === 2) {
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
  wallGrime(g);
  // A rail of utensils on the back wall, left of the clock.
  block(g, 'inkSoft', [-2.0, 1.72, HZ - 0.05, -1.4, 1.74, HZ - 0.03]);
  const utensils: [number, Ink, number][] = [[-1.92, 'wood', 0.3], [-1.78, 'inkSoft', 0.34], [-1.64, 'redDark', 0.26], [-1.5, 'teal', 0.3]];
  for (const [x, ink, len] of utensils) block(g, ink, [x - 0.02, 1.72 - len, HZ - 0.06, x + 0.02, 1.72, HZ - 0.04]);
  // Fire extinguisher by the door, and a mop and bucket.
  const ext = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.4, 10), mat('red'));
  ext.position.set(HX - 0.12, 0.75, 0.8);
  g.add(ext);
  block(g, 'ink', [HX - 0.16, 0.95, 0.77, HX - 0.08, 1.0, 0.83]);
  block(g, 'tealLight', [HX - 0.3, 0, -0.95, HX - 0.1, 0.25, -0.75]);
  block(g, 'wood', [HX - 0.21, 0.25, -0.86, HX - 0.19, 1.3, -0.84]);
  block(g, 'paperShade', [HX - 0.27, 1.2, -0.9, HX - 0.13, 1.3, -0.8]);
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
  const UP = WALL_UP[truckLook().walls];
  const LO = WALL_LO[truckLook().walls];

  // Floor and ceiling.
  floor(g);
  block(g, 'inkSoft', [-HX, H, -HZ, HX, H + 0.1, HZ]);
  for (let x = -2; x <= 2; x += 2) block(g, 'mustard', [x - 0.3, H - 0.04, -0.1, x + 0.3, H, 0.1]);

  // Front wall with the serving window cut out.
  block(g, UP, [-HX, 0, -HZ - T, w.min.x, H, -HZ]);
  block(g, UP, [w.max.x, 0, -HZ - T, HX, H, -HZ]);
  block(g, UP, [w.min.x, w.max.y, -HZ - T, w.max.x, H, -HZ]);
  block(g, LO, [w.min.x, 0, -HZ - T, w.max.x, w.min.y, -HZ]);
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
    block(g, UP, [x1, 0.9, z1, x2, H, z2]);
    block(g, LO, [x1, 0, z1, x2, 0.9, z2]);
  }
  block(g, UP, [HX, dr.max.y, dr.min.z, HX + T, H, dr.max.z]);
  // The cab opening on the left end: wall above it, and the cockpit beyond (9.8).
  const co = LAYOUT.cabOpening;
  block(g, UP, [-HX - T, co.max.y, co.min.z, -HX, H, co.max.z]);
  block(g, 'woodDark', [-HX - T - 0.02, co.max.y - 0.06, co.min.z - 0.04, -HX + 0.02, co.max.y, co.max.z + 0.04]);
  cockpit(g);
  details(g);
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
  block(g, storage === 0 ? 'paperShade' : storage === 1 ? 'tealLight' : 'white', f);
  if (storage === 0) {
    // Rust spots and a dent on the old fridge.
    for (const [z1, z2, y1, y2] of [[f.min.z + 0.06, f.min.z + 0.2, 1.88, 1.98], [f.max.z - 0.2, f.max.z - 0.08, 0.04, 0.14], [f.min.z + 0.2, f.min.z + 0.32, 0.02, 0.1]] as const) {
      block(g, 'woodDark', [f.max.x, y1, z1, f.max.x + 0.008, y2, z2]);
    }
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
  g.add(calendar);

  // The pinboard: cork with a wooden frame and a few pinned badges.
  const bb = LAYOUT.badgeBoard;
  const board = new THREE.Group();
  board.position.set((bb.min.x + bb.max.x) / 2, (bb.min.y + bb.max.y) / 2, bb.max.z + 0.01);
  block(board, 'woodDark', [-0.45, -0.35, -0.02, 0.45, 0.35, 0.02]);
  block(board, 'wood', [-0.41, -0.31, 0.015, 0.41, 0.31, 0.03]);
  const pins: [number, number, Ink][] = [[-0.25, 0.1, 'red'], [0, 0.12, 'teal'], [0.25, 0.08, 'red'], [-0.12, -0.12, 'teal'], [0.15, -0.14, 'white']];
  for (const [x, y, ink] of pins) block(board, ink, [x - 0.08, y - 0.08, 0.03, x + 0.08, y + 0.08, 0.045]);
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
