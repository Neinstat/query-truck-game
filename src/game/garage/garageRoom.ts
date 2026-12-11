import * as THREE from 'three';
import type { Ink } from '../art/riso';
import { inkColour } from '../truck/colour';
import { block } from '../truck/build';
import { dirtyBlock } from '../truck/textures';
import { GROUND_Y } from '../truck/world';
import { DOOR, GARAGE } from './garageRules';

/**
 * Grandpa's garage, the room itself (owner, 3 Dec 2026: the first thing a player sees of the game, so it must look like a real,
 * old, lived-in garage that fits a forty-year-old truck, not a clean empty box). Cracked, oil-stained concrete; yellowed,
 * damp plaster over a scuffed dado with bare brick showing; a plank ceiling with beams, pipes, cables and cobwebs; a rusty,
 * dented roller door with daylight leaking under it; high dirty windows that let the sun in as real light, with motes drifting in
 * them; a workbench under a window, pegboard tools, shelves of cans and jars, drums, tyres, a ladder, a bike, sacks, a
 * tarp over something, framed photos of the truck's early days. Nothing floats: every prop stands on the floor, on a shelf or
 * hangs from a hook (tested in garageRules.test.ts for being inside the room).
 */

const Y = GROUND_Y;
const { minX, maxX, minZ, maxZ, height } = GARAGE;
const TOP = Y + height;

export type GarageRoom = {
  group: THREE.Group;
  /** The side door's swinging leaf (its hinge at the pivot): set `rotation.y`. */
  door: THREE.Group;
  /** The glow that spills in when the door is open. */
  doorLight: THREE.PointLight;
  /** Flickering bulbs and drifting dust: call every frame. */
  update(time: number, doorOpen: number): void;
};

/** A small seeded random, so the mess is the same every time. */
function seeded(seed: number) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}

/** Darken a textured surface (old dirt, dim light): the colour multiplies the texture. */
const tint = (m: THREE.Mesh, hex: number): THREE.Mesh => {
  (m.material as THREE.MeshLambertMaterial).color.setHex(hex);
  return m;
};

const flat = (hex: number, opacity = 1) => new THREE.MeshBasicMaterial({ color: hex, transparent: opacity < 1, opacity, depthWrite: opacity >= 1 });

export function buildGarageRoom(): GarageRoom {
  const g = new THREE.Group();
  const rand = seeded(1986);
  const cyl = (ink: Ink, r: number, h: number, x: number, y: number, z: number, seg = 12, rz = 0) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg), new THREE.MeshLambertMaterial({ color: inkColour(ink) }));
    m.position.set(x, y, z);
    m.rotation.z = rz;
    g.add(m);
    return m;
  };
  /** A flat shape lying on the floor (stain, puddle, light patch): an ellipse of radius rx × rz. */
  const patch = (hex: number, x: number, z: number, rx: number, rz: number, opacity: number, lift = 0.004, additive = false) => {
    const m = new THREE.Mesh(new THREE.CircleGeometry(1, 20), new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending }));
    m.rotation.x = -Math.PI / 2;
    m.rotation.z = rand() * Math.PI;
    m.position.set(x, Y + lift, z);
    m.scale.set(rx, rz, 1);
    g.add(m);
  };

  // ── Floor: cracked slabs with joints, oil, a puddle, sawdust, tyre marks and a drain ──
  tint(dirtyBlock(g, 'paving', [minX, Y - 0.1, minZ, maxX, Y, maxZ], 3.6, 0x77736c), 0x8d877e);
  for (const [x, z, rx, rz, o] of [[-8.0, 0.1, 1.1, 0.7, 0.55], [-6.2, -0.2, 0.5, 0.35, 0.5], [-8.9, 0.9, 0.4, 0.3, 0.45], [1.9, -4.6, 0.9, 0.55, 0.4], [-2.2, -3.0, 0.6, 0.4, 0.35], [3.6, 1.8, 0.7, 0.5, 0.4]] as const) patch(0x14110f, x, z, rx, rz, o, 0.005);
  patch(0x1b2630, -4.6, -4.2, 1.2, 0.75, 0.5, 0.007); // a puddle from the roof: dark water
  patch(0x9db4c4, -4.5, -4.25, 0.5, 0.25, 0.25, 0.008);
  patch(0xc9a56c, 3.9, -6.2, 0.9, 0.5, 0.35, 0.006); // spilt sawdust
  for (const [x, z, w] of [[-9.2, -3.4, 3.6], [-8.4, -4.4, 3.0]] as const) block(g, 'night', [x, Y + 0.003, z, x + w, Y + 0.006, z + 0.12]); // tyre marks from the door
  block(g, 'ink', [-0.9, Y + 0.002, -6.6, 0.1, Y + 0.01, -5.9]); // the floor drain
  for (let x = -0.85; x < 0.05; x += 0.12) block(g, 'inkSoft', [x, Y + 0.01, -6.58, x + 0.05, Y + 0.012, -5.92]);
  // A worn parking line along the truck and the car's tow bar.
  for (let x = -9.8; x < 3.6; x += 1.3) if (rand() > 0.3) block(g, 'mustardDark', [x, Y + 0.003, -2.05, x + 0.8 + rand() * 0.4, Y + 0.005, -1.97]);

  // ── Walls: yellowed plaster over a scuffed dado, bare brick showing where it fell off ──
  const wallBox = (a: [number, number, number, number, number, number], tile = 2.4) => tint(dirtyBlock(g, 'wall', a, tile, 0xd2b98a), 0xa59070);
  const dado = (a: [number, number, number, number, number, number]) => tint(dirtyBlock(g, 'wallLow', a, 1.2, 0x1e6a60), 0x94a49c);
  const doorA = DOOR.z - DOOR.width / 2;
  const doorB = DOOR.z + DOOR.width / 2;
  wallBox([minX, Y, maxZ, maxX, TOP, maxZ + 0.2]); // back
  wallBox([minX, Y, minZ - 0.2, maxX, TOP, minZ]); // front
  wallBox([minX - 0.2, Y, minZ, minX, TOP, maxZ]); // left
  // Right wall in three pieces round the side door.
  wallBox([maxX, Y, minZ, maxX + 0.2, TOP, doorA]);
  wallBox([maxX, Y, doorB, maxX + 0.2, TOP, maxZ]);
  wallBox([maxX, Y + DOOR.height, doorA, maxX + 0.2, TOP, doorB]);
  dado([minX, Y, maxZ - 0.04, maxX, Y + 1.1, maxZ]);
  dado([minX, Y, minZ, maxX, Y + 1.1, minZ + 0.04]);
  dado([maxX - 0.04, Y, minZ, maxX, Y + 1.1, doorA]);
  dado([maxX - 0.04, Y, doorB, maxX, Y + 1.1, maxZ]);
  dado([minX, Y, minZ, minX + 0.04, Y + 1.1, maxZ]);
  for (const z of [maxZ - 0.04, minZ + 0.04 - 0.0]) block(g, 'woodDark', [minX, Y + 1.1, z < 0 ? minZ : maxZ - 0.05, maxX, Y + 1.16, z < 0 ? minZ + 0.05 : maxZ]); // the dado's rail
  // Bare brick where the plaster has fallen: a patch of courses, each brick a little different.
  const bricks = (x0: number, y0: number, z0: number, cols: number, rows: number, face: 'back' | 'front' | 'left') => {
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (rand() < 0.07) continue;
        const off = r % 2 ? 0.12 : 0;
        const ink: Ink = rand() < 0.5 ? 'redDark' : 'red';
        const w = 0.23;
        const h = 0.07;
        const a = x0 + c * (w + 0.012) + off;
        const b = y0 + r * (h + 0.012);
        if (face === 'back') block(g, ink, [a, b, maxZ - 0.025, a + w, b + h, maxZ - 0.005]);
        else if (face === 'front') block(g, ink, [a, b, minZ + 0.005, a + w, b + h, minZ + 0.025]);
        else block(g, ink, [minX + 0.005, b, z0 + c * (w + 0.012) + off, minX + 0.025, b + h, z0 + c * (w + 0.012) + off + w]);
      }
    }
  };
  bricks(0.5, Y + 1.5, 0, 8, 10, 'back');
  bricks(-6.2, Y + 2.2, 0, 6, 8, 'back');
  bricks(-9.8, Y + 1.7, 0, 7, 9, 'front');
  bricks(0, Y + 1.8, -6.9, 4, 9, 'left');
  // Damp streaks and grime on the plaster: dark soft patches, longer going down.
  for (let i = 0; i < 16; i++) {
    const x = minX + 1 + rand() * (maxX - minX - 2);
    block(g, 'grime', [x, Y + 1.4 + rand() * 2.8, maxZ - 0.026 - rand() * 0.002, x + 0.1 + rand() * 0.25, Y + 2.9 + rand() * 1.4, maxZ - 0.024]);
  }

  // ── Ceiling: dark planks, beams, trusses, a pipe run, cables, cobwebs ──
  tint(dirtyBlock(g, 'floor', [minX, TOP, minZ, maxX, TOP + 0.12, maxZ], 2.4, 0x3a281c), 0x6a5a4a);
  for (let x = minX + 1.2; x < maxX; x += 2.4) {
    dirtyBlock(g, 'floor', [x - 0.14, TOP - 0.3, minZ, x + 0.14, TOP, maxZ], 1.2, 0x4a2c22);
    // A truss: two struts down from the beam's ends to a tie-rod.
    block(g, 'woodDark', [x - 0.05, TOP - 0.85, minZ + 0.2, x + 0.05, TOP - 0.78, maxZ - 0.2]);
  }
  for (const z of [minZ + 1.6, maxZ - 1.2]) block(g, 'woodDark', [minX, TOP - 0.34, z, maxX, TOP - 0.18, z + 0.18]);
  cyl('concrete', 0.07, maxX - minX - 0.6, (minX + maxX) / 2, TOP - 0.55, -5.4, 8, Math.PI / 2); // a pipe run along the room
  cyl('grime', 0.05, maxX - minX - 0.6, (minX + maxX) / 2, TOP - 0.55, -4.9, 8, Math.PI / 2);
  for (let x = minX + 2; x < maxX; x += 3.3) block(g, 'ink', [x, TOP - 0.62, -5.6, x + 0.05, TOP - 0.45, -4.8]); // its brackets
  // Cables looped between hooks, sagging.
  for (const [x0, x1, z] of [[-9, -3, -4.4], [-1, 5, -3.1], [-8, -2, 1.6]] as const) {
    for (let i = 0; i < 12; i++) {
      const t = i / 11;
      const x = x0 + (x1 - x0) * t;
      const sag = Math.sin(t * Math.PI) * 0.45;
      block(g, 'ink', [x, TOP - 0.45 - sag, z, x + (x1 - x0) / 11 + 0.01, TOP - 0.42 - sag, z + 0.025]);
    }
  }
  // Cobwebs in the top corners: thin white triangles.
  const web = (x: number, y: number, z: number, ax: [number, number, number], bx: [number, number, number]) => {
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute([x, y, z, x + ax[0], y + ax[1], z + ax[2], x + bx[0], y + bx[1], z + bx[2]], 3));
    const m = new THREE.Mesh(geom, new THREE.MeshBasicMaterial({ color: 0xf4f1ea, transparent: true, opacity: 0.14, side: THREE.DoubleSide, depthWrite: false }));
    g.add(m);
  };
  web(minX + 0.05, TOP - 0.02, minZ + 0.05, [0, -1.0, 0], [0, 0, 1.2]);
  web(maxX - 0.05, TOP - 0.02, maxZ - 0.05, [0, -0.9, 0], [-1.1, 0, 0]);
  web(minX + 0.05, TOP - 0.02, maxZ - 0.05, [0, -0.8, 0], [1.4, 0, 0]);
  web(maxX - 0.05, TOP - 0.02, minZ + 0.05, [0, -1.1, 0], [0, 0, 1.0]);

  // ── The roller door (left wall): rusty, dented slats, a worn hazard stripe, light leaking under and between ──
  const doorZ = 2.7;
  block(g, 'inkSoft', [minX, Y, -doorZ - 0.18, minX + 0.08, Y + 4.55, -doorZ]);
  block(g, 'inkSoft', [minX, Y, doorZ, minX + 0.08, Y + 4.55, doorZ + 0.18]);
  block(g, 'inkSoft', [minX, Y + 4.4, -doorZ, minX + 0.28, Y + 4.7, doorZ]); // the roller box
  for (let y = Y + 0.1, i = 0; y < Y + 4.35; y += 0.26, i++) {
    const dent = rand() < 0.18 ? 0.025 : 0;
    dirtyBlock(g, 'rust', [minX + 0.08 + dent, y, -doorZ, minX + 0.14 + dent, y + 0.22, doorZ], 1.4, 0x9a6a40);
    if (i % 5 === 2) {
      const gap = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.04, doorZ * 2 - 0.6), flat(0xfff0c8));
      gap.position.set(minX + 0.075, y + 0.24, 0); // a thin line of daylight between slats
      g.add(gap);
    }
  }
  block(g, 'ink', [minX + 0.06, Y + 1.0, -0.4, minX + 0.2, Y + 1.12, 0.4]); // the handle
  for (let z = -doorZ; z < doorZ; z += 0.6) if (rand() > 0.25) block(g, 'mustard', [minX + 0.14, Y + 0.0, z, minX + 0.16, Y + 0.14, z + 0.3]);
  const leak = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.1, doorZ * 2 - 0.1), flat(0xfff0c8));
  leak.position.set(minX + 0.12, Y + 0.05, 0);
  g.add(leak);
  patch(0xfff0c8, minX + 1.4, 0, 1.3, 2.4, 0.18, 0.009, true); // daylight on the floor under it

  // ── High, dirty windows in the right wall, each with a shaft of dusty sun ──
  const windows: { z0: number; z1: number }[] = [{ z0: -3.4, z1: -1.7 }, { z0: 0.4, z1: 2.1 }];
  const motes: { x: number; y: number; z: number; sp: number }[] = [];
  for (const w of windows) {
    const y0 = Y + 2.3;
    const y1 = Y + 3.7;
    block(g, 'woodDark', [maxX - 0.06, y0 - 0.06, w.z0 - 0.06, maxX, y1 + 0.06, w.z1 + 0.06]);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(0.02, y1 - y0, w.z1 - w.z0), flat(0xdcecf2));
    glass.position.set(maxX - 0.03, (y0 + y1) / 2, (w.z0 + w.z1) / 2);
    g.add(glass);
    for (const z of [(w.z0 + w.z1) / 2]) block(g, 'woodDark', [maxX - 0.07, y0, z - 0.03, maxX - 0.02, y1, z + 0.03]);
    block(g, 'woodDark', [maxX - 0.07, (y0 + y1) / 2 - 0.03, w.z0, maxX - 0.02, (y0 + y1) / 2 + 0.03, w.z1]);
    block(g, 'grime', [maxX - 0.075, y0, w.z0, maxX - 0.05, y0 + 0.3, w.z1]); // grime along the sill
    // The sun comes through as a real light (below): no flat glowing slabs or floor patches (owner, 8 Dec 2026: a strange light off the wall).
    const run = 4.6;
    const sun = new THREE.SpotLight(0xffe7b8, 22, 12, 0.7, 0.7, 1.2);
    sun.position.set(maxX - 0.3, y1, (w.z0 + w.z1) / 2);
    sun.target.position.set(maxX - run, Y, (w.z0 + w.z1) / 2 + 0.6);
    g.add(sun, sun.target);
    for (let i = 0; i < 26; i++) {
      const t = rand();
      motes.push({ x: maxX - 0.4 - run * t * 0.9, y: y1 - (y1 - Y) * t + (rand() - 0.5) * 0.6, z: w.z0 + 0.6 * t + rand() * (w.z1 - w.z0), sp: 0.2 + rand() * 0.5 });
    }
  }
  const moteGeom = new THREE.BufferGeometry();
  moteGeom.setAttribute('position', new THREE.Float32BufferAttribute(motes.flatMap((m) => [m.x, m.y, m.z]), 3));
  const moteCloud = new THREE.Points(moteGeom, new THREE.PointsMaterial({ color: 0xfff6dc, size: 0.035, transparent: true, opacity: 0.8, depthWrite: false }));
  g.add(moteCloud);

  // ── The side door (right wall): frame, a worn painted leaf on a hinge, daylight and green beyond it ──
  block(g, 'woodDark', [maxX - 0.1, Y, doorA - 0.1, maxX + 0.06, Y + DOOR.height + 0.1, doorA]);
  block(g, 'woodDark', [maxX - 0.1, Y, doorB, maxX + 0.06, Y + DOOR.height + 0.1, doorB + 0.1]);
  block(g, 'woodDark', [maxX - 0.1, Y + DOOR.height, doorA - 0.1, maxX + 0.06, Y + DOOR.height + 0.12, doorB + 0.1]);
  block(g, 'concrete', [maxX - 0.1, Y, doorA, maxX + 0.1, Y + 0.04, doorB]); // the threshold
  // Outside (owner, 11 Dec 2026: the bright background behind The Manager was a mess): a real side lane of the building, seen
  // the way it would be from the street. A paved strip along the wall, a tall brick wall of the neighbouring building 4.5 m
  // away with a window, a drainpipe and a bin, a clipped hedge, a pale sky only above the roofline. Everything is lit
  // (nothing glows), so it is a little dimmer than the sunny side the windows face, and The Manager walks in from the shade.
  const outside = new THREE.Group();
  const laneW = 4.5;
  const lx = maxX + laneW; // the neighbour's wall
  tint(dirtyBlock(outside, 'paving', [maxX, Y - 0.1, DOOR.z - 12, lx, Y, DOOR.z + 12], 3.0, 0x77736c), 0x8a847a); // the lane
  for (let k = 0; k < 5; k++) block(outside, 'concrete', [maxX + 0.2 + k * 0.7, Y, doorA - 0.1, maxX + 0.7 + k * 0.7, Y + 0.012, doorB + 0.1]); // flagstones to the door
  tint(dirtyBlock(outside, 'facade', [lx, Y, DOOR.z - 12, lx + 0.4, Y + 6.5, DOOR.z + 12], 4.0, 0xb98154), 0xa07048); // neighbour's brick wall
  block(outside, 'concrete', [lx - 0.05, Y, DOOR.z - 12, lx + 0.45, Y + 0.25, DOOR.z + 12]); // its plinth
  block(outside, 'concrete', [lx - 0.05, Y + 6.5, DOOR.z - 12, lx + 0.45, Y + 6.62, DOOR.z + 12]); // its coping
  for (const dz of [-3.2, 3.6]) {
    block(outside, 'woodDark', [lx - 0.08, Y + 2.2, DOOR.z + dz - 0.7, lx, Y + 4.0, DOOR.z + dz + 0.7]); // a window frame
    block(outside, 'inkSoft', [lx - 0.09, Y + 2.3, DOOR.z + dz - 0.6, lx - 0.01, Y + 3.9, DOOR.z + dz + 0.6]); // dark glass
    block(outside, 'concrete', [lx - 0.12, Y + 2.15, DOOR.z + dz - 0.8, lx, Y + 2.25, DOOR.z + dz + 0.8]); // sill
  }
  cyl('inkSoft', 0.07, 6.4, lx - 0.1, Y + 3.2, DOOR.z + 1.2, 8); // a drainpipe
  for (const [dz, w] of [[-1.2, 5], [6.2, 3]] as const) {
    const hedge = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.1, w), new THREE.MeshLambertMaterial({ color: 0x3f7440 }));
    hedge.position.set(lx - 0.7, Y + 0.55, DOOR.z + dz);
    outside.add(hedge);
  }
  // A wheelie bin and a stack of crates by the garage wall, so the lane is lived in.
  block(outside, 'inkSoft', [maxX + 0.3, Y, DOOR.z + 2.0, maxX + 0.95, Y + 1.0, DOOR.z + 2.6]);
  block(outside, 'woodDark', [maxX + 0.3, Y + 1.0, DOOR.z + 1.98, maxX + 0.97, Y + 1.08, DOOR.z + 2.62]);
  block(outside, 'wood', [maxX + 0.3, Y, DOOR.z - 3.0, maxX + 0.9, Y + 0.4, DOOR.z - 2.4]);
  block(outside, 'wood', [maxX + 0.35, Y + 0.4, DOOR.z - 2.95, maxX + 0.85, Y + 0.8, DOOR.z - 2.45]);
  // A pale sky above the neighbour's roofline (only seen high up) and a warm daylight fill so the lane is readable.
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(60, 20), flat(0xaec6d8));
  sky.position.set(lx + 8, Y + 14, DOOR.z);
  sky.rotation.y = -Math.PI / 2;
  outside.add(sky);
  const fill = new THREE.PointLight(0xfff0d4, 3.2, 8, 1.4);
  fill.position.set(maxX + 2.2, Y + 3.2, DOOR.z);
  outside.add(fill);
  g.add(outside);
  const door = new THREE.Group();
  door.position.set(maxX - 0.06, Y, doorA);
  // An ordinary wooden door: a plank leaf with a raised panel above and below.
  dirtyBlock(door, 'floor', [-0.03, 0.02, 0.0, 0.03, DOOR.height, DOOR.width], 0.8, 0x8a5a34);
  block(door, 'woodDark', [-0.045, 0.2, 0.14, 0.045, 0.95, DOOR.width - 0.14]);
  block(door, 'woodDark', [-0.045, 1.15, 0.14, 0.045, DOOR.height - 0.2, DOOR.width - 0.14]);
  block(door, 'woodDark', [-0.05, 0.9, DOOR.width - 0.18, 0.05, 1.0, DOOR.width - 0.06]); // handle plate
  block(door, 'mustard', [-0.07, 0.93, DOOR.width - 0.15, 0.07, 0.97, DOOR.width - 0.09]);
  block(door, 'inkSoft', [-0.035, 0.3, 0.0, 0.035, 0.36, DOOR.width]); // kick rail
  g.add(door);
  const doorLight = new THREE.PointLight(0xfff2d8, 0, 9, 1.3);
  doorLight.position.set(maxX - 0.8, Y + 1.8, DOOR.z);
  g.add(doorLight);

  // ── Clutter. Heavy things on the floor, light things on shelves; nothing inside the truck's or the car's footprint ──
  const crate = (x: number, z: number, w = 0.6, h = 0.45, d = 0.5, ink: Ink = 'wood') => {
    dirtyBlock(g, 'floor', [x, Y, z, x + w, Y + h, z + d], 0.8, 0x7a5a3c);
    block(g, 'woodDark', [x - 0.01, Y + h - 0.05, z - 0.01, x + w + 0.01, Y + h, z + d + 0.01]);
    void ink;
  };
  const carton = (x: number, z: number, w: number, h: number, d: number) => {
    block(g, 'peach', [x, Y, z, x + w, Y + h, z + d]);
    block(g, 'paperShade', [x + w * 0.45, Y + h, z, x + w * 0.55, Y + h + 0.004, z + d]);
    block(g, 'mustardDark', [x + w * 0.45, Y, z - 0.002, x + w * 0.55, Y + h, z]);
  };
  const drum = (x: number, z: number, ink: Ink = 'tealDark') => {
    cyl(ink, 0.29, 0.88, x, Y + 0.44, z, 14);
    for (const y of [0.2, 0.44, 0.7]) cyl('ink', 0.3, 0.03, x, Y + y, z, 14);
    cyl('inkSoft', 0.27, 0.02, x, Y + 0.89, z, 14);
  };
  const tyre = (x: number, y: number, z: number) => {
    const t = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.12, 8, 16), new THREE.MeshLambertMaterial({ color: inkColour('ink') }));
    t.rotation.x = Math.PI / 2;
    t.position.set(x, Y + 0.12 + y, z);
    g.add(t);
  };
  const jerrycan = (x: number, z: number, ink: Ink = 'red') => {
    block(g, ink, [x, Y, z, x + 0.34, Y + 0.46, z + 0.16]);
    block(g, 'ink', [x + 0.04, Y + 0.46, z + 0.04, x + 0.14, Y + 0.54, z + 0.12]);
    block(g, 'redDark', [x + 0.02, Y + 0.02, z - 0.004, x + 0.32, Y + 0.05, z]);
  };
  const jar = (x: number, y: number, z: number, hex: number) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.16, 8), new THREE.MeshLambertMaterial({ color: hex }));
    m.position.set(x, y + 0.08, z);
    g.add(m);
    cyl('mustardDark', 0.062, 0.03, x, y + 0.17, z, 8);
  };
  const can = (x: number, y: number, z: number, ink: Ink) => {
    cyl(ink, 0.1, 0.24, x, y + 0.12, z, 10);
    cyl('concrete', 0.103, 0.02, x, y + 0.24, z, 10);
  };

  // Back wall: the old sign (faded), pegboard with tool shapes, shelves of cans and jars, a tool chest and a spare wheel.
  block(g, 'woodDark', [-4.7, Y + 1.2, maxZ - 0.06, -1.7, Y + 2.6, maxZ]);
  const tools: [number, number, number, number, Ink][] = [[-4.5, 2.25, 0.07, 0.4, 'ink'], [-4.25, 2.0, 0.34, 0.06, 'red'], [-3.7, 1.55, 0.07, 0.6, 'inkSoft'], [-3.3, 2.15, 0.24, 0.24, 'teal'], [-2.8, 1.5, 0.07, 0.7, 'ink'], [-2.4, 1.9, 0.3, 0.05, 'mustard'], [-2.2, 2.3, 0.08, 0.2, 'ink']];
  for (const [x, y, w, h, ink] of tools) block(g, ink, [x, Y + y, maxZ - 0.1, x + w, Y + y + h, maxZ - 0.06]);
  for (const y of [0.9, 1.7, 2.5]) block(g, 'wood', [1.6, Y + y, maxZ - 0.5, 5.4, Y + y + 0.06, maxZ]);
  for (const [x, y, ink] of [[1.8, 0.96, 'red'], [2.1, 0.96, 'teal'], [2.4, 0.96, 'mustard'], [4.0, 1.76, 'white'], [4.3, 1.76, 'red'], [4.6, 1.76, 'teal'], [1.9, 2.56, 'mustard'], [2.2, 2.56, 'redDark']] as [number, number, Ink][]) can(x, Y + y, maxZ - 0.25, ink);
  for (const [x, y, hex] of [[2.9, 0.96, 0xb5c97a], [3.15, 0.96, 0xd9a05c], [3.4, 0.96, 0xc97a7a], [2.0, 1.76, 0xe8d28a], [2.3, 1.76, 0x8fb3c4], [3.0, 2.56, 0xd9a05c], [3.3, 2.56, 0xb5c97a]] as [number, number, number][]) jar(x, Y + y, maxZ - 0.22, hex);
  block(g, 'paper', [4.4, Y + 2.56, maxZ - 0.45, 5.2, Y + 2.9, maxZ - 0.05]);
  carton(3.55, maxZ - 0.5, 0.7, 0.4, 0.45);
  block(g, 'red', [-10.4, Y, maxZ - 0.7, -8.6, Y + 1.0, maxZ - 0.05]);
  block(g, 'redDark', [-10.4, Y + 0.9, maxZ - 0.7, -8.6, Y + 1.0, maxZ - 0.05]);
  for (const y of [0.25, 0.5, 0.75]) block(g, 'inkSoft', [-10.38, Y + y, maxZ - 0.72, -8.62, Y + y + 0.03, maxZ - 0.7]);
  const spare = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.12, 8, 16), new THREE.MeshLambertMaterial({ color: inkColour('ink') }));
  spare.position.set(-7.2, Y + 0.46, maxZ - 0.16);
  g.add(spare);
  // Burlap sacks of coffee beans, slumped against the wall, and a stack of old crates.
  for (const [x, y, rot] of [[-5.9, 0, 0.1], [-5.3, 0, -0.05], [-5.6, 0.5, 0.08]] as const) {
    const sack = block(g, 'paperShade', [x, Y + y, maxZ - 0.6, x + 0.55, Y + y + 0.55, maxZ - 0.1]);
    sack.rotation.z = rot;
    block(g, 'mustardDark', [x + 0.1, Y + y + 0.32, maxZ - 0.605, x + 0.45, Y + y + 0.36, maxZ - 0.595]);
  }
  crate(-1.4, maxZ - 0.55);
  crate(-0.8, maxZ - 0.55, 0.6, 0.45, 0.5);
  block(g, 'wood', [-1.35, Y + 0.45, maxZ - 0.5, -0.85, Y + 0.9, maxZ - 0.05]);
  // Framed photos of the truck's early days above the crates.
  for (const [x, y, w, h, tint] of [[-0.9, 2.3, 0.5, 0.38, 0xd9b99a], [-0.3, 2.45, 0.38, 0.5, 0xc9d6c2], [0.2, 2.3, 0.5, 0.38, 0xe3c29b]] as const) {
    block(g, 'woodDark', [x, Y + y, maxZ - 0.04, x + w, Y + y + h, maxZ - 0.01]);
    const inner = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.08, h - 0.08), flat(tint));
    inner.position.set(x + w / 2, Y + y + h / 2, maxZ - 0.045);
    inner.rotation.y = Math.PI;
    g.add(inner);
    const mini = new THREE.Mesh(new THREE.PlaneGeometry((w - 0.08) * 0.5, (h - 0.08) * 0.3), flat(0xf3e9d6));
    mini.position.set(x + w / 2, Y + y + h * 0.42, maxZ - 0.046);
    mini.rotation.y = Math.PI;
    g.add(mini);
    const red = new THREE.Mesh(new THREE.PlaneGeometry((w - 0.08) * 0.5, (h - 0.08) * 0.08), flat(0xb9503a));
    red.position.set(x + w / 2, Y + y + h * 0.62, maxZ - 0.0465);
    red.rotation.y = Math.PI;
    g.add(red);
  }

  // Right wall: a workbench under the windows with a vice, tools, an old radio and a coffee grinder; stool; shelf with drums and crates.
  dirtyBlock(g, 'floor', [maxX - 0.85, Y + 0.86, -3.6, maxX - 0.02, Y + 0.95, -0.4], 1.0, 0x7a5a3c);
  for (const z of [-3.55, -0.5]) block(g, 'woodDark', [maxX - 0.85, Y, z, maxX - 0.75, Y + 0.86, z + 0.1]);
  block(g, 'woodDark', [maxX - 0.85, Y + 0.28, -3.6, maxX - 0.02, Y + 0.34, -0.4]);
  crate(maxX - 0.8, -3.3, 0.5, 0.26, 0.6);
  can(maxX - 0.5, Y, -1.2, 'tealDark');
  block(g, 'inkSoft', [maxX - 0.45, Y + 0.95, -3.4, maxX - 0.2, Y + 1.1, -3.15]); // the vice
  block(g, 'ink', [maxX - 0.38, Y + 1.1, -3.3, maxX - 0.27, Y + 1.15, -3.25]);
  block(g, 'tealDark', [maxX - 0.7, Y + 0.95, -2.8, maxX - 0.3, Y + 1.15, -2.45]); // the radio
  block(g, 'ink', [maxX - 0.62, Y + 1.0, -2.75, maxX - 0.5, Y + 1.1, -2.5]);
  block(g, 'inkSoft', [maxX - 0.52, Y + 1.15, -2.75, maxX - 0.5, Y + 1.4, -2.73]);
  block(g, 'wood', [maxX - 0.6, Y + 0.95, -1.9, maxX - 0.3, Y + 1.2, -1.6]); // a hand coffee grinder
  block(g, 'mustardDark', [maxX - 0.55, Y + 1.2, -1.85, maxX - 0.35, Y + 1.28, -1.65]);
  for (const [z, ink] of [[-1.4, 'red'], [-1.1, 'mustard'], [-0.8, 'inkSoft']] as const) block(g, ink, [maxX - 0.6, Y + 0.95, z, maxX - 0.35, Y + 1.05, z + 0.18]);
  for (let i = 0; i < 6; i++) block(g, 'ink', [maxX - 0.8, Y + 0.95, -3.1 + i * 0.12, maxX - 0.68, Y + 0.97 + (i % 2) * 0.12, -3.05 + i * 0.12]); // spanners lying about
  // A stool.
  cyl('woodDark', 0.19, 0.05, maxX - 1.5, Y + 0.62, -2.3, 10);
  for (const [dx, dz] of [[-0.12, -0.12], [0.12, -0.12], [-0.12, 0.12], [0.12, 0.12]] as const) block(g, 'woodDark', [maxX - 1.5 + dx - 0.02, Y, -2.3 + dz - 0.02, maxX - 1.5 + dx + 0.02, Y + 0.62, -2.3 + dz + 0.02]);
  // Drums, crates and a stack of cartons further along the wall.
  drum(maxX - 0.5, 1.6);
  drum(maxX - 0.6, 2.3, 'redDark');
  drum(maxX - 1.1, 2.0, 'inkSoft');
  carton(maxX - 1.2, 0.6, 0.7, 0.5, 0.55);
  carton(maxX - 1.1, 0.65, 0.55, 0.4, 0.45);
  block(g, 'peach', [maxX - 1.05, Y + 0.5, 0.65, maxX - 0.55, Y + 0.9, 1.1]);
  // Between the door and the front wall: coat hooks with overalls and a coat, boots below, a broom and a mop.
  block(g, 'woodDark', [maxX - 0.08, Y + 1.75, minZ + 0.3, maxX, Y + 1.83, minZ + 1.5]);
  for (const z of [minZ + 0.5, minZ + 0.9, minZ + 1.3]) block(g, 'mustardDark', [maxX - 0.14, Y + 1.78, z, maxX - 0.08, Y + 1.82, z + 0.03]);
  block(g, 'tealDark', [maxX - 0.2, Y + 0.7, minZ + 0.38, maxX - 0.08, Y + 1.75, minZ + 0.68]); // overalls
  block(g, 'inkSoft', [maxX - 0.22, Y + 0.85, minZ + 0.78, maxX - 0.08, Y + 1.75, minZ + 1.08]); // a coat
  block(g, 'ink', [maxX - 0.5, Y, minZ + 0.4, maxX - 0.2, Y + 0.22, minZ + 0.6]);
  block(g, 'ink', [maxX - 0.5, Y, minZ + 0.7, maxX - 0.2, Y + 0.22, minZ + 0.9]);
  cyl('wood', 0.015, 1.6, maxX - 0.12, Y + 0.8, minZ + 1.45, 6);
  block(g, 'mustard', [maxX - 0.2, Y, minZ + 1.38, maxX - 0.03, Y + 0.12, minZ + 1.52]);

  // Left, roller-door wall: stacked tyres, jerrycans, a ladder, a bicycle and a tarp over something.
  tyre(minX + 0.55, 0, minZ + 0.8);
  tyre(minX + 0.55, 0.24, minZ + 0.8);
  tyre(minX + 0.5, 0.48, minZ + 0.82);
  tyre(minX + 1.3, 0, minZ + 0.7);
  jerrycan(minX + 0.2, minZ + 1.6);
  jerrycan(minX + 0.22, minZ + 1.85, 'mustardDark');
  jerrycan(minX + 0.2, minZ + 2.1);
  for (const z of [minZ + 2.8, minZ + 3.1]) block(g, 'wood', [minX + 0.2, Y, z, minX + 0.28, Y + 3.0, z + 0.06]); // a ladder's rails…
  for (let y = 0.3; y < 3.0; y += 0.32) block(g, 'wood', [minX + 0.2, Y + y, minZ + 2.8, minX + 0.28, Y + y + 0.05, minZ + 3.16]); // …and rungs, leaning on the wall
  const bikeX = minX + 0.7;
  const bikeZ = minZ + 4.3;
  for (const dz of [-0.5, 0.5]) {
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.025, 6, 18), new THREE.MeshLambertMaterial({ color: inkColour('ink') }));
    wheel.rotation.y = Math.PI / 2;
    wheel.position.set(bikeX, Y + 0.36, bikeZ + dz);
    g.add(wheel);
  }
  block(g, 'redDark', [bikeX - 0.02, Y + 0.36, bikeZ - 0.5, bikeX + 0.02, Y + 0.66, bikeZ + 0.5]); // the frame
  block(g, 'ink', [bikeX - 0.1, Y + 0.95, bikeZ + 0.35, bikeX + 0.1, Y + 0.99, bikeZ + 0.65]);
  block(g, 'ink', [bikeX - 0.2, Y + 0.64, bikeZ - 0.55, bikeX + 0.2, Y + 0.68, bikeZ - 0.5]);
  // A tarp over something big and squarish, with folds.
  for (const [x, z, w, h, d] of [[minX + 0.4, -3.7, 1.4, 0.9, 1.0], [minX + 0.5, -3.55, 1.1, 1.15, 0.7]] as const) dirtyBlock(g, 'wall', [x, Y, z, x + w, Y + h, z + d], 1.0, 0x6a8a90);
  block(g, 'tealDark', [minX + 0.38, Y, -3.72, minX + 1.82, Y + 0.12, -2.68]);

  // Front wall (behind the player): a calendar, a fire extinguisher, a fuse box with cables, a shelf of paint, a sagging mirror.
  block(g, 'paper', [1.2, Y + 1.5, minZ, 1.85, Y + 2.3, minZ + 0.03]);
  block(g, 'red', [1.2, Y + 2.1, minZ, 1.85, Y + 2.3, minZ + 0.04]);
  block(g, 'ink', [1.3, Y + 1.58, minZ + 0.03, 1.75, Y + 1.62, minZ + 0.035]);
  cyl('red', 0.09, 0.5, 3.3, Y + 1.0, minZ + 0.14, 10);
  block(g, 'ink', [3.25, Y + 1.25, minZ + 0.1, 3.35, Y + 1.32, minZ + 0.2]);
  block(g, 'inkSoft', [3.9, Y + 1.5, minZ, 4.4, Y + 2.1, minZ + 0.12]);
  block(g, 'ink', [4.0, Y + 1.6, minZ + 0.12, 4.3, Y + 1.7, minZ + 0.125]);
  for (let i = 0; i < 6; i++) block(g, 'ink', [4.0 + i * 0.05, Y + 2.1 + i * 0.12, minZ + 0.03, 4.02 + i * 0.05, Y + 2.2 + i * 0.12, minZ + 0.06]);
  block(g, 'wood', [-3.4, Y + 1.6, minZ, -1.7, Y + 1.66, minZ + 0.4]);
  for (const [x, ink] of [[-3.2, 'red'], [-2.8, 'teal'], [-2.4, 'mustard'], [-2.0, 'white']] as [number, Ink][]) can(x, Y + 1.66, minZ + 0.2, ink);
  block(g, 'woodDark', [-6.2, Y + 1.5, minZ, -4.8, Y + 2.5, minZ + 0.05]); // an old pinboard of receipts and notes
  for (const [dx, dy, hex] of [[0.1, 0.1, 0xf3e9d6], [0.5, 0.35, 0xe8d28a], [0.85, 0.15, 0xf3e9d6], [0.3, 0.65, 0xd9a05c], [1.0, 0.55, 0xf3e9d6]] as const) {
    const note = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.28), flat(hex));
    note.position.set(-6.2 + dx + 0.1, Y + 1.5 + dy + 0.14, minZ + 0.055);
    g.add(note);
  }
  crate(-8.8, minZ + 0.1, 0.6, 0.45, 0.5);
  crate(-8.1, minZ + 0.1, 0.6, 0.45, 0.5);
  carton(-9.7, minZ + 0.1, 0.7, 0.5, 0.55);
  drum(-10.5, minZ + 3.5, 'tealDark');
  block(g, 'inkSoft', [-4.0, Y, -7.4, -3.3, Y + 0.05, -6.8]); // a pallet
  block(g, 'inkSoft', [-4.0, Y + 0.12, -7.4, -3.3, Y + 0.17, -6.8]);

  // A trolley jack and an oil-drip tray by the car, so it looks serviced by someone who keeps no order.
  block(g, 'red', [-9.3, Y, -1.9, -8.7, Y + 0.18, -1.65]);
  cyl('inkSoft', 0.04, 0.3, -9.2, Y + 0.3, -1.78, 8);
  block(g, 'inkSoft', [-6.3, Y, -2.55, -5.5, Y + 0.05, -2.1]);
  block(g, 'ink', [-6.25, Y + 0.05, -2.5, -5.55, Y + 0.08, -2.15]);
  block(g, 'red', [-5.2, Y, -2.5, -4.8, Y + 0.25, -2.2]); // a toolbox on the floor
  block(g, 'ink', [-5.15, Y + 0.25, -2.42, -4.85, Y + 0.28, -2.28]);

  // ── Lamps: bare bulbs on cords with dented enamel shades; one of them flickers ──
  const bulbs: { mat: THREE.MeshBasicMaterial; light: THREE.PointLight; base: number }[] = [];
  [[-7.6, -4.3], [-2.4, -3.9], [2.6, -4.2], [-5.2, 0.9]].forEach(([x, z], i) => {
    block(g, 'ink', [x - 0.012, TOP - 1.15, z - 0.012, x + 0.012, TOP, z + 0.012]);
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.24, 12, 1, true), new THREE.MeshLambertMaterial({ color: inkColour(i % 2 ? 'tealDark' : 'mustardDark'), side: THREE.DoubleSide }));
    shade.position.set(x, TOP - 1.22, z);
    g.add(shade);
    const bm = new THREE.MeshBasicMaterial({ color: 0xfff2c4 });
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), bm);
    bulb.position.set(x, TOP - 1.34, z);
    g.add(bulb);
    const light = new THREE.PointLight(0xffc27a, 5.2, 10, 1.2);
    light.position.set(x, TOP - 1.5, z);
    g.add(light);
    bulbs.push({ mat: bm, light, base: 5.2 });
  });

  const update = (time: number, doorOpen: number) => {
    // The first lamp has a tired starter: now and then it stutters.
    const stutter = Math.sin(time * 31) * Math.sin(time * 7.3) > 0.82 && Math.sin(time * 0.9) > 0.3 ? 0.45 : 1;
    bulbs[0].light.intensity = bulbs[0].base * stutter;
    bulbs[0].mat.color.setHex(stutter < 1 ? 0xc9a870 : 0xfff2c4);
    doorLight.intensity = doorOpen * 4;
    const pos = moteGeom.attributes.position as THREE.BufferAttribute;
    motes.forEach((m, i) => {
      pos.setXYZ(i, m.x + Math.sin(time * m.sp + i) * 0.18, m.y + Math.sin(time * 0.3 * m.sp + i * 2) * 0.12 - ((time * 0.02 * m.sp) % 0.4), m.z + Math.cos(time * m.sp * 0.7 + i) * 0.15);
    });
    pos.needsUpdate = true;
  };
  return { group: g, door, doorLight, update };
}

/** A flat sign with words on it (a canvas texture). */
export function sign(text: string, w: number, h: number, bg: string, fg: string): THREE.Mesh {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = Math.round((1024 * h) / w);
  const c = canvas.getContext('2d');
  if (c) {
    c.fillStyle = bg;
    c.fillRect(0, 0, canvas.width, canvas.height);
    c.strokeStyle = fg;
    c.lineWidth = 16;
    c.strokeRect(14, 14, canvas.width - 28, canvas.height - 28);
    c.fillStyle = fg;
    c.font = `800 ${Math.round(canvas.height * 0.4)}px Fredoka, sans-serif`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(text, canvas.width / 2, canvas.height / 2 + 4);
    // Faded and flaking: pale blotches and scratches over the paint.
    c.globalAlpha = 0.25;
    for (let i = 0; i < 40; i++) {
      c.fillStyle = i % 2 ? '#3a2a1c' : '#e8dcc4';
      c.fillRect(((i * 197) % canvas.width), ((i * 61) % canvas.height), 20 + ((i * 13) % 60), 5 + ((i * 7) % 14));
    }
  }
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(canvas) }));
}
