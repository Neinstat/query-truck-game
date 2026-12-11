/**
 * Customers and the Manager (docs/GAME_DESIGN.md §7). Two kinds of figure, all our own designs:
 *
 * - **Low-poly people** (most customers): a big, round, faceted head with no mouth or nose, eyes
 *   or glasses, many hair styles and hats, a jacket, hoodie, tee or sweater, trousers, shorts or a
 *   skirt, chunky hands and shoes, and extras (backpack, scarf, headphones, beard…). Each one is
 *   put together at random from their order (looks.ts), so no two look the same.
 * - **2D cartoons** (now and then): a flat, hand-drawn-style figure with thick outlines on a card
 *   that always turns to face the player, with two walking frames.
 *
 * Figures face −z (towards the truck once they turn round). Arms swing from the shoulders and
 * legs from the hips while walking (TruckGame). ⚠ Placeholder characters (docs/ASSETS.md).
 */
import * as THREE from 'three';
import type { Ink } from '../art/riso';
import type { CustomerLook } from '../../sql-core/truck/orders';
import { block, mat } from './build';
import { kindFor, lookFor, type Look } from './looks';
import { seededRandom } from './weather';
import { GROUND_Y } from './world';

export type CustomerModel = {
  root: THREE.Group;
  legs: [THREE.Object3D, THREE.Object3D];
  arms: [THREE.Object3D, THREE.Object3D];
  /** The knees and elbows (low-poly people only): bent by `articulate` from what the hips and shoulders do. */
  knees?: [THREE.Object3D, THREE.Object3D];
  elbows?: [THREE.Object3D, THREE.Object3D];
  /** 0 walking … 1 running, set each frame by the game (gait.ts): the elbows stay bent and the knees lift higher. */
  run?: number;
  /** The head, turning on the neck (low-poly people only), so a waiting customer can look at the player. */
  head?: THREE.Object3D;
  /** A flat cartoon: the card that turns to face the player, and its two walking frames. */
  card?: { mesh: THREE.Mesh; frames: [THREE.Texture, THREE.Texture]; /** The same cartoon seen from behind (no face), for when it walks away from the player. */ back: [THREE.Texture, THREE.Texture] };
  /** How high the hips are (m, after scaling): figures with real legs can sit down (dineIn.ts).
   * A flat cartoon has none and takes its order away. */
  hipY?: number;
};

/** A mesh at (x, y, z) in a parent. */
function part(parent: THREE.Object3D, geometry: THREE.BufferGeometry, ink: Ink | THREE.Material, x: number, y: number, z: number): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, typeof ink === 'string' ? mat(ink) : ink);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

const pair = (a: THREE.Object3D[]) => a as unknown as [THREE.Object3D, THREE.Object3D];

// ── Low-poly people ─────────────────────────────────────────────────────────────────

const HEAD_Y = 1.6;
/** Where the neck is: the head turns about this height. */
const NECK_Y = 1.4;
const HEAD_R = 0.21;

/**
 * A point on the front of the head (which faces −z): how far forward the head's surface is at
 * (x, y), so eyes, glasses and cheeks sit on the face instead of floating in front of it.
 */
function faceZ(x: number, y: number, lift = 0): number {
  const dy = (y - HEAD_Y) / 1.07;
  return -Math.sqrt(Math.max(0, HEAD_R * HEAD_R - x * x - dy * dy)) * 0.98 - lift;
}

/** Turn something that faces −z so it lies flat on the face at x (follows the head's curve). */
const alongFace = (mesh: THREE.Object3D, x: number, y: number) => {
  mesh.rotation.order = 'YXZ';
  mesh.rotation.y = Math.atan2(-x, -faceZ(x, y));
  return mesh;
};

function head(root: THREE.Group, look: Pick<Look, 'skin' | 'hair' | 'hairStyle' | 'hat' | 'eyes' | 'extras'>): void {
  part(root, new THREE.CylinderGeometry(0.058, 0.066, 0.13, 10), look.skin, 0, 1.4, 0);
  part(root, new THREE.SphereGeometry(HEAD_R, 16, 12), look.skin, 0, HEAD_Y, 0).scale.set(1, 1.07, 0.98);
  const eyeY = HEAD_Y + 0.02;
  const eyeX = 0.072;
  const has = (e: Look['extras'][number]) => look.extras.includes(e);
  const brow = look.hair === 'white' ? 'paperShade' : look.hair;

  for (const side of [-1, 1]) {
    const x = side * eyeX;
    if (look.eyes === 'sunglasses') {
      const lens = part(root, new THREE.CylinderGeometry(0.06, 0.06, 0.016, 8), 'ink', x, eyeY, faceZ(x, eyeY, 0.012));
      alongFace(lens, x, eyeY).rotation.x = Math.PI / 2;
      lens.scale.set(1.15, 1, 0.85);
    } else if (look.eyes === 'sleepy') {
      const lid = part(root, new THREE.BoxGeometry(0.05, 0.01, 0.01), 'ink', x, eyeY, faceZ(x, eyeY, 0.002));
      alongFace(lid, x, eyeY);
    } else {
      const size = look.eyes === 'wide' ? 0.027 : 0.02;
      const eye = part(root, new THREE.SphereGeometry(size, 6, 5), 'ink', x, eyeY, faceZ(x, eyeY, -0.004));
      eye.scale.set(1, 1.35, 0.5);
      if (look.eyes === 'wide') part(root, new THREE.SphereGeometry(0.008, 4, 3), 'white', x + 0.008, eyeY + 0.012, faceZ(x + 0.008, eyeY + 0.012, 0.006));
      if (look.eyes === 'glasses') {
        const frame = part(root, new THREE.TorusGeometry(0.045, 0.007, 4, 10), 'ink', x, eyeY, faceZ(x, eyeY, 0.012));
        alongFace(frame, x, eyeY);
      }
    }
    if (has('brows') && look.eyes !== 'sunglasses') {
      const by = eyeY + 0.055;
      const b = part(root, new THREE.BoxGeometry(0.055, 0.012, 0.012), brow, x, by, faceZ(x, by, 0.001));
      alongFace(b, x, by).rotation.z = side * -0.12;
    }
    if (has('blush')) {
      const cx = side * 0.11;
      const cy = eyeY - 0.055;
      const cheek = part(root, new THREE.CircleGeometry(0.022, 8), 'pink', cx, cy, faceZ(cx, cy, 0.002));
      alongFace(cheek, cx, cy).rotation.y += Math.PI;
    }
  }
  // The bridge between the lenses.
  if (look.eyes === 'sunglasses' || look.eyes === 'glasses') {
    part(root, new THREE.BoxGeometry(0.04, 0.008, 0.008), 'ink', 0, eyeY + 0.01, faceZ(0, eyeY, 0.012));
  }
  if (has('moustache')) {
    const my = HEAD_Y - 0.065;
    part(root, new THREE.BoxGeometry(0.1, 0.022, 0.02), look.hair, 0, my, faceZ(0, my, 0.004));
  }
  if (has('beard')) part(root, new THREE.IcosahedronGeometry(0.13, 0), look.hair, 0, HEAD_Y - 0.12, -0.07).scale.set(1.15, 0.75, 0.85);

  // Hair and hats.
  const dome = (ink: Ink, scale = 1.06, lift = 0.025) => {
    const d = part(root, new THREE.SphereGeometry(HEAD_R, 16, 6, 0, Math.PI * 2, 0, Math.PI / 2), ink, 0, HEAD_Y + lift, 0.012);
    d.scale.set(scale, scale * 1.05, scale);
    return d;
  };
  const fringe = () => part(root, new THREE.IcosahedronGeometry(0.09, 0), look.hair, 0, HEAD_Y + 0.155, -0.12).scale.set(1.75, 0.5, 0.8);
  switch (look.hairStyle) {
    case 'cap': {
      dome(look.hat, 1.1);
      const brim = block(root, look.hat, [-0.14, -0.012, -0.16, 0.14, 0.012, 0]);
      brim.position.set(0, HEAD_Y + 0.07, -HEAD_R - 0.05);
      brim.rotation.x = -0.12;
      part(root, new THREE.SphereGeometry(0.02, 4, 3), look.hat, 0, HEAD_Y + HEAD_R * 1.15, 0.01);
      break;
    }
    case 'beanie':
      dome(look.hat, 1.12, 0.04).scale.y = 1.35;
      part(root, new THREE.CylinderGeometry(0.235, 0.235, 0.07, 9), look.hat, 0, HEAD_Y + 0.07, 0.01);
      part(root, new THREE.IcosahedronGeometry(0.05, 0), 'white', 0, HEAD_Y + 0.33, 0.01);
      break;
    case 'sides':
      for (const side of [-1, 1]) part(root, new THREE.IcosahedronGeometry(0.075, 0), look.hair, side * 0.19, HEAD_Y + 0.01, 0.03).scale.set(0.6, 1, 1.3);
      part(root, new THREE.IcosahedronGeometry(0.09, 0), look.hair, 0, HEAD_Y, 0.17).scale.set(1.8, 0.8, 0.6);
      break;
    case 'bald':
      break;
    case 'spiky':
      dome(look.hair, 1.04);
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2;
        const spike = part(root, new THREE.ConeGeometry(0.05, 0.14, 4), look.hair, Math.sin(a) * 0.1, HEAD_Y + 0.2, Math.cos(a) * 0.1 + 0.02);
        spike.rotation.set(Math.cos(a) * 0.5, 0, -Math.sin(a) * 0.5);
      }
      break;
    case 'curly':
      for (let i = 0; i < 11; i++) {
        const a = (i / 11) * Math.PI * 2;
        part(root, new THREE.IcosahedronGeometry(0.09, 0), look.hair, Math.sin(a) * 0.17, HEAD_Y + 0.1 + (i % 2) * 0.06, Math.cos(a) * 0.15 + 0.03);
      }
      part(root, new THREE.IcosahedronGeometry(0.15, 0), look.hair, 0, HEAD_Y + 0.18, 0.02);
      break;
    case 'ponytail':
      dome(look.hair);
      fringe();
      part(root, new THREE.ConeGeometry(0.07, 0.35, 5), look.hair, 0, HEAD_Y - 0.02, 0.26).rotation.x = -0.5;
      break;
    case 'long':
      dome(look.hair);
      fringe();
      part(root, new THREE.BoxGeometry(0.36, 0.42, 0.12), look.hair, 0, HEAD_Y - 0.12, 0.15);
      break;
    case 'bun':
      dome(look.hair);
      fringe();
      part(root, new THREE.IcosahedronGeometry(0.08, 0), look.hair, 0, HEAD_Y + 0.17, 0.15);
      break;
    default:
      dome(look.hair);
      fringe();
  }
  if (has('headphones')) {
    // Two ear cups on the head's sides (the band over the head was removed: it showed through hats as black spikes).
    for (const side of [-1, 1]) part(root, new THREE.CylinderGeometry(0.06, 0.06, 0.05, 12), 'red', side * 0.215, HEAD_Y, 0.01).rotation.z = Math.PI / 2;
  }
}

/**
 * The torso's outline as (radius, height) points from the hem up to the neck: a soft pear shape with a waist, a
 * chest and rounded shoulders. One lathe (a surface of revolution) so the body is a single smooth piece, not stacked
 * cylinders (owner, 1 Dec 2026: the old people looked piled up and untidy).
 */
const TORSO: readonly (readonly [number, number])[] = [
  [0.19, 0.84], [0.2, 0.9], [0.185, 1.0], [0.195, 1.12], [0.225, 1.24], [0.215, 1.31], [0.16, 1.37], [0.075, 1.4],
];
const TORSO_DEPTH = 0.7;
/** The torso's radius at a height (m, before the person's width and depth), read off its outline. */
function torsoRadius(y: number): number {
  for (let i = 1; i < TORSO.length; i++) {
    const [r0, y0] = TORSO[i - 1];
    const [r1, y1] = TORSO[i];
    if (y <= y1) return r0 + ((r1 - r0) * (Math.max(y, y0) - y0)) / (y1 - y0);
  }
  return TORSO[TORSO.length - 1][0];
}
/**
 * The z of the torso's surface at (x, y), on the front (−z): the torso is an ellipse in plan (x scaled by the person's
 * width, z by TORSO_DEPTH), so a thing laid on the chest follows it exactly. Everything stuck to the front (the shirt
 * V, the tie, strings, cords, cards, spots) is placed with this and lifted a hair, so nothing hangs in the air (owner,
 * 2 Dec 2026).
 */
export function chestZ(x: number, y: number, width: number): number {
  const r = torsoRadius(y);
  const k = Math.min(0.98, Math.abs(x) / (r * width));
  return -TORSO_DEPTH * r * Math.sqrt(1 - k * k);
}
/**
 * A flat shape lying on the chest: the polygon (x, y points) is cut into small cells and every corner is put on the
 * chest's surface (`lift` m out of it), so it curves with the body instead of cutting through it or floating.
 */
function chestPatch(root: THREE.Object3D, ink: Ink, points: [number, number][], width: number, lift = 0.004): THREE.Mesh {
  const inside = (x: number, y: number) => {
    let c = false;
    for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
      const [xi, yi] = points[i];
      const [xj, yj] = points[j];
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
    }
    return c;
  };
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  const step = 0.012;
  const positions: number[] = [];
  const at = (x: number, y: number) => positions.push(x, y, chestZ(x, y, width) - lift);
  for (let x = Math.min(...xs); x < Math.max(...xs); x += step) {
    for (let y = Math.min(...ys); y < Math.max(...ys); y += step) {
      if (!inside(x + step / 2, y + step / 2)) continue;
      at(x, y); at(x + step, y); at(x, y + step);
      at(x + step, y); at(x + step, y + step); at(x, y + step);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  const material = mat(ink).clone();
  material.side = THREE.DoubleSide;
  const mesh = new THREE.Mesh(geometry, material);
  root.add(mesh);
  return mesh;
}

/** A thin line (a string, a cord, a chain) on the chest from (x1, y1) to (x2, y2): a patch the shape of a strip. */
function chestLine(root: THREE.Object3D, ink: Ink, [x1, y1]: [number, number], [x2, y2]: [number, number], width: number, bodyWidth: number, lift = 0.004): THREE.Mesh {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  const nx = (-dy / len) * (width / 2);
  const ny = (dx / len) * (width / 2);
  return chestPatch(root, ink, [[x1 + nx, y1 + ny], [x2 + nx, y2 + ny], [x2 - nx, y2 - ny], [x1 - nx, y1 - ny]], bodyWidth, lift);
}

const lathe = (points: readonly (readonly [number, number])[], segments = 14) =>
  new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), segments);

/** A smooth limb: a tapered tube with rounded ends, hanging down from its top (y = 0 is the top, the end is at −length). */
function limb(top: number, bottom: number, length: number): THREE.BufferGeometry {
  return new THREE.CylinderGeometry(top, bottom, length, 10, 1).translate(0, -length / 2, 0);
}

/** Legs, a torso and arms for a look; returns the hip and shoulder pivots. */
function body(root: THREE.Group, look: Look) {
  const w = look.width;
  const hipY = 0.88;
  // Real joints (owner, 10 Dec 2026: the legs and arms were stiff, with no knees or elbows): every leg is a thigh that hangs from the
  // hip and a shin that hangs from the knee; every arm an upper arm from the shoulder and a forearm from the elbow. A ball in
  // the colour of the limb fills each joint, so it never opens a gap when it bends. `articulate` bends them as the hips and shoulders move.
  const KNEE = 0.43;
  const knees: THREE.Object3D[] = [];
  const legs = pair(
    [-0.1, 0.1].map((x) => {
      const hip = new THREE.Group();
      hip.position.set(x, hipY, 0);
      root.add(hip);
      const knee = new THREE.Group();
      knee.position.y = -KNEE;
      hip.add(knee);
      knees.push(knee);
      if (look.lower === 'shorts') {
        part(hip, limb(0.09, 0.085, 0.34), look.legs, 0, 0, 0);
        part(hip, limb(0.062, 0.056, 0.1), look.skin, 0, -0.33, 0);
        part(knee, new THREE.SphereGeometry(0.056, 10, 8), look.skin, 0, 0, 0);
        part(knee, limb(0.056, 0.05, 0.37), look.skin, 0, 0, 0);
      } else if (look.lower === 'skirt') {
        part(hip, limb(0.062, 0.057, KNEE), look.skin, 0, 0, 0); // up into the hem, so nothing hangs under the skirt
        part(knee, new THREE.SphereGeometry(0.057, 10, 8), look.skin, 0, 0, 0);
        part(knee, limb(0.057, 0.05, 0.37), look.skin, 0, 0, 0);
      } else {
        part(hip, limb(0.086, 0.074, KNEE), look.legs, 0, 0, 0);
        part(knee, new THREE.SphereGeometry(0.074, 10, 8), look.legs, 0, 0, 0);
        part(knee, limb(0.074, 0.066, 0.36), look.legs, 0, 0, 0);
      }
      // A rounded shoe: a short capsule lying along the foot, toe forward (−z), sitting on the ground.
      const shoe = part(knee, new THREE.CapsuleGeometry(0.058, 0.12, 3, 8), look.shoes, 0, -hipY + 0.062 + KNEE, -0.05);
      shoe.rotation.x = Math.PI / 2;
      shoe.scale.set(1, 1, 0.85);
      return hip;
    }),
  );
  if (look.lower === 'skirt') {
    const skirt = part(root, lathe([[0.218, 0.96], [0.228, 0.8], [0.29, 0.5], [0.3, 0.46]], 14), look.legs, 0, 0, 0);
    skirt.scale.set(1, 1, 0.85);
    (skirt.material as THREE.Material).side = THREE.DoubleSide;
  }

  // The torso: one lathe, then a collar or hem that belongs to the top.
  const torso = part(root, lathe(TORSO, 16), look.outer, 0, 0, 0);
  torso.scale.set(w, 1, TORSO_DEPTH);
  // The pelvis closes the bottom of the torso and joins it to the legs (the waistband of the trousers, or under a skirt).
  const pelvis = part(root, lathe([[0, 0.8], [0.178, 0.8], [0.185, 0.9]], 14), look.legs, 0, 0, 0);
  pelvis.scale.set(w, 1, TORSO_DEPTH);
  (pelvis.material as THREE.Material).side = THREE.DoubleSide;
  if (look.top === 'jacket') {
    // An open jacket: a V of shirt down the chest, a collar ring and two buttons, all lying on the chest.
    chestPatch(root, look.inner, [[-0.075, 1.36], [0.075, 1.36], [0.0, 1.02]], w, 0.003);
    part(root, new THREE.TorusGeometry(0.085, 0.03, 6, 14), look.outer, 0, 1.385, 0).rotation.x = Math.PI / 2;
    for (const y of [1.0, 0.92]) part(root, new THREE.SphereGeometry(0.014, 6, 5), 'inkSoft', 0.012, y, chestZ(0.012, y, w) - 0.004);
  } else if (look.top === 'hoodie') {
    // A hood resting behind the neck and two short strings (the pocket and its edge line were dropped: they read as glitches).
    part(root, new THREE.TorusGeometry(0.1, 0.05, 8, 16), look.outer, 0, 1.38, 0.035).rotation.x = Math.PI / 2 - 0.35;
    for (const side of [-1, 1]) chestLine(root, look.inner, [side * 0.045, 1.3], [side * 0.05, 1.14], 0.014, w, 0.004);
  } else if (look.top === 'sweater') {
    // A knitted look: a ribbed hem, a roll neck and a stripe across the chest.
    const hem = part(root, lathe([[0.2, 0.84], [0.205, 0.9]], 16), look.inner, 0, 0, 0);
    hem.scale.set(w * 1.01, 1, TORSO_DEPTH * 1.01);
    (hem.material as THREE.Material).side = THREE.DoubleSide;
    part(root, new THREE.TorusGeometry(0.075, 0.035, 6, 14), look.inner, 0, 1.4, 0).rotation.x = Math.PI / 2;
    const stripe = part(root, lathe([[0.2, 1.17], [0.202, 1.2]], 16), look.inner, 0, 0, 0);
    stripe.scale.set(w * 1.02, 1, TORSO_DEPTH * 1.02);
    (stripe.material as THREE.Material).side = THREE.DoubleSide;
  } else {
    // A tee: a neckband in the second colour.
    part(root, new THREE.TorusGeometry(0.078, 0.014, 5, 14), look.inner, 0, 1.4, 0).rotation.x = Math.PI / 2;
  }

  const short = look.top === 'tee';
  const ELBOW = 0.28;
  const elbows: THREE.Object3D[] = [];
  const arms = pair(
    [-1, 1].map((side) => {
      const shoulder = new THREE.Group();
      shoulder.position.set(side * (0.2 * w + 0.07), 1.31, 0);
      root.add(shoulder);
      const elbow = new THREE.Group();
      elbow.position.y = -ELBOW;
      shoulder.add(elbow);
      elbows.push(elbow);
      // A round shoulder, a sleeve, then (for a tee) bare forearm, and a rounded hand.
      part(shoulder, new THREE.SphereGeometry(0.083, 12, 10), look.outer, 0, 0, 0);
      if (short) {
        part(shoulder, limb(0.082, 0.078, 0.22), look.outer, 0, 0, 0);
        part(shoulder, limb(0.058, 0.054, 0.08), look.skin, 0, -0.21, 0);
        part(elbow, new THREE.SphereGeometry(0.054, 10, 8), look.skin, 0, 0, 0);
        part(elbow, limb(0.054, 0.048, 0.3), look.skin, 0, 0, 0);
      } else {
        part(shoulder, limb(0.082, 0.07, ELBOW), look.outer, 0, 0, 0);
        part(elbow, new THREE.SphereGeometry(0.07, 10, 8), look.outer, 0, 0, 0);
        part(elbow, limb(0.07, 0.062, 0.24), look.outer, 0, 0, 0);
        // A cuff in the second colour where the sleeve ends.
        part(elbow, limb(0.064, 0.064, 0.03), look.inner, 0, -0.22, 0);
      }
      part(elbow, new THREE.SphereGeometry(0.056, 10, 8), look.skin, 0, -0.29, 0).scale.set(0.95, 1.15, 0.9);
      shoulder.rotation.z = side * 0.05; // a little away from the body, like a relaxed arm
      return shoulder;
    }),
  );
  return { legs, arms, knees: pair(knees), elbows: pair(elbows) };
}

function extras(root: THREE.Group, look: Look, arms: [THREE.Object3D, THREE.Object3D]): void {
  for (const extra of look.extras) {
    if (extra === 'lanyard') {
      // A cord from each side of the neck down to a card, all lying on the chest.
      for (const side of [-1, 1]) chestLine(root, 'red', [side * 0.05, 1.36], [side * 0.012, 1.06], 0.012, look.width, 0.004);
      chestPatch(root, 'white', [[-0.04, 1.06], [0.04, 1.06], [0.04, 0.95], [-0.04, 0.95]], look.width, 0.006);
    } else if (extra === 'necklace') {
      // A chain lying on the chest in a V, with a small pendant.
      for (const side of [-1, 1]) chestLine(root, 'white', [side * 0.06, 1.35], [0, 1.26], 0.008, look.width, 0.004);
      part(root, new THREE.OctahedronGeometry(0.02, 0), 'mustard', 0, 1.25, chestZ(0, 1.25, look.width) - 0.012);
    } else if (extra === 'backpack') {
      const colour: Ink = look.outer === 'red' ? 'teal' : 'red';
      const pack = part(root, new THREE.CapsuleGeometry(0.13, 0.2, 4, 10), colour, 0, 1.08, 0.2);
      pack.scale.set(1, 1, 0.62);
      part(root, new THREE.CapsuleGeometry(0.075, 0.07, 3, 8), colour === 'red' ? 'redDark' : 'tealDark', 0, 1.0, 0.3).scale.set(1, 1, 0.5);
      // (The flat straps on the chest were removed: they read as stray plates.)
    } else if (extra === 'scarf') {
      part(root, new THREE.TorusGeometry(0.1, 0.045, 8, 16), 'red', 0, 1.39, 0).rotation.x = Math.PI / 2;
      chestPatch(root, 'red', [[0.035, 1.36], [0.105, 1.36], [0.105, 1.06], [0.035, 1.06]], look.width, 0.012);
    } else if (extra === 'bag') {
      // A small shopping bag with a handle, carried in the hand.
      part(arms[1], new THREE.BoxGeometry(0.2, 0.22, 0.12), 'woodDark', 0, -0.72, 0);
      const handle = part(arms[1], new THREE.TorusGeometry(0.05, 0.007, 4, 10, Math.PI), 'ink', 0, -0.61, 0);
      handle.rotation.y = Math.PI / 2;
    } else if (extra === 'paint') {
      // A few spots of paint on the front, lying on the chest.
      for (const [x, y, ink] of [[0.1, 1.1, 'red'], [-0.1, 0.96, 'mustard'], [0.04, 0.9, 'teal']] as const) {
        chestPatch(root, ink, [[x - 0.025, y], [x - 0.012, y + 0.022], [x + 0.012, y + 0.022], [x + 0.025, y], [x + 0.012, y - 0.022], [x - 0.012, y - 0.022]], look.width, 0.004);
      }
    }
  }
}

function buildPerson(look: Look): CustomerModel {
  const root = new THREE.Group();
  const { legs, arms, knees, elbows } = body(root, look);
  // The head's parts go into one group that pivots at the neck (it turns to look at the player; at rest it changes nothing).
  const before = root.children.length;
  head(root, look);
  const headGroup = new THREE.Group();
  headGroup.position.y = NECK_Y;
  for (const part of root.children.slice(before)) {
    part.position.y -= NECK_Y;
    headGroup.add(part);
  }
  root.add(headGroup);
  extras(root, look, arms);
  root.scale.setScalar(look.height);
  root.position.y = GROUND_Y;
  return { root, legs, arms, knees, elbows, head: headGroup };
}

// ── 2D cartoons ─────────────────────────────────────────────────────────────────────

const OUTLINE = '#1b1f33';

type Cartoon = { draw: (ctx: CanvasRenderingContext2D, step: number) => void; colours: string[] };

/** Round blob with stubby legs, a sprout on top. */
function drawBlob(ctx: CanvasRenderingContext2D, step: number, c: string[]): void {
  const legY = step ? [440, 430] : [430, 440];
  ctx.fillStyle = OUTLINE;
  ctx.fillRect(98, 360, 22, legY[0] - 360);
  ctx.fillRect(140, 360, 22, legY[1] - 360);
  ctx.beginPath();
  ctx.ellipse(130, 270, 95, 110, 0, 0, Math.PI * 2);
  ctx.fillStyle = c[0];
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(130, 162);
  ctx.quadraticCurveTo(150, 110, 185, 115);
  ctx.quadraticCurveTo(160, 150, 130, 162);
  ctx.fillStyle = c[1];
  ctx.fill();
  ctx.stroke();
  face(ctx, 130, 250, 1.1);
}

/** A tall noodle-limbed kid with a big round hat. */
function drawNoodle(ctx: CanvasRenderingContext2D, step: number, c: string[]): void {
  const swing = step ? 18 : -18;
  ctx.lineCap = 'round';
  ctx.lineWidth = 14;
  ctx.strokeStyle = OUTLINE;
  for (const [x, dir] of [
    [112, 1],
    [148, -1],
  ] as const) {
    ctx.beginPath();
    ctx.moveTo(x, 330);
    ctx.quadraticCurveTo(x + swing * dir, 390, x - swing * dir * 0.5, 450);
    ctx.stroke();
  }
  ctx.lineWidth = 12;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(130 + side * 55, 230);
    ctx.quadraticCurveTo(130 + side * 95, 270 + swing * side, 130 + side * 80, 320);
    ctx.stroke();
  }
  ctx.lineWidth = 6;
  roundRect(ctx, 70, 210, 120, 130, 30, c[0]);
  ctx.beginPath();
  ctx.arc(130, 150, 62, 0, Math.PI * 2);
  ctx.fillStyle = c[2];
  ctx.fill();
  ctx.stroke();
  face(ctx, 130, 155, 1);
  // The hat: a wide brim and a round top.
  ctx.beginPath();
  ctx.ellipse(130, 100, 90, 18, 0, 0, Math.PI * 2);
  ctx.fillStyle = c[1];
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(130, 98, 48, Math.PI, 0);
  ctx.fill();
  ctx.stroke();
}

/** A friendly ghost under a sheet, in sneakers. */
function drawGhost(ctx: CanvasRenderingContext2D, step: number, c: string[]): void {
  ctx.beginPath();
  ctx.moveTo(45, 400);
  ctx.lineTo(45, 200);
  ctx.bezierCurveTo(45, 60, 215, 60, 215, 200);
  ctx.lineTo(215, 400);
  for (let i = 0; i < 5; i++) ctx.quadraticCurveTo(215 - i * 34 - 17, 380 + (i % 2 ? 0 : 30), 215 - (i + 1) * 34, 400);
  ctx.closePath();
  ctx.fillStyle = c[2];
  ctx.fill();
  ctx.stroke();
  for (const [x, up] of [
    [90, step],
    [170, 1 - step],
  ] as const) {
    roundRect(ctx, x - 30, 410 - up * 10, 60, 32, 14, c[0]);
  }
  face(ctx, 130, 200, 1.2);
}

/** A boxy cartoon robot with an antenna. */
function drawRobot(ctx: CanvasRenderingContext2D, step: number, c: string[]): void {
  ctx.fillStyle = OUTLINE;
  ctx.fillRect(95, 360, 24, step ? 85 : 75);
  ctx.fillRect(141, 360, 24, step ? 75 : 85);
  roundRect(ctx, 60, 220, 140, 150, 14, c[0]);
  roundRect(ctx, 90, 260, 80, 50, 8, c[1]);
  roundRect(ctx, 70, 100, 120, 110, 20, c[2]);
  ctx.beginPath();
  ctx.moveTo(130, 100);
  ctx.lineTo(130, 60);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(130, 55, 12, 0, Math.PI * 2);
  ctx.fillStyle = c[1];
  ctx.fill();
  ctx.stroke();
  face(ctx, 130, 155, 1);
}

/** A cat in a hoodie, standing on two legs. */
function drawCat(ctx: CanvasRenderingContext2D, step: number, c: string[]): void {
  ctx.fillStyle = OUTLINE;
  ctx.fillRect(100, 350, 22, step ? 95 : 85);
  ctx.fillRect(138, 350, 22, step ? 85 : 95);
  roundRect(ctx, 65, 210, 130, 150, 40, c[0]);
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(130 + side * 30, 110);
    ctx.lineTo(130 + side * 62, 55);
    ctx.lineTo(130 + side * 70, 125);
    ctx.closePath();
    ctx.fillStyle = c[2];
    ctx.fill();
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.ellipse(130, 160, 75, 65, 0, 0, Math.PI * 2);
  ctx.fillStyle = c[2];
  ctx.fill();
  ctx.stroke();
  face(ctx, 130, 160, 1);
  ctx.lineWidth = 3;
  for (const side of [-1, 1]) {
    for (const dy of [-6, 6]) {
      ctx.beginPath();
      ctx.moveTo(130 + side * 30, 180 + dy);
      ctx.lineTo(130 + side * 70, 176 + dy * 2);
      ctx.stroke();
    }
  }
  ctx.lineWidth = 6;
}

/** Two dot eyes with a shine and a wide, happy mouth. */
/** Drawn from behind, a cartoon has no face (the back frames of a card). */
let drawingBack = false;

function face(ctx: CanvasRenderingContext2D, x: number, y: number, s: number): void {
  if (drawingBack) return;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(x + side * 24 * s, y - 8 * s, 9 * s, 12 * s, 0, 0, Math.PI * 2);
    ctx.fillStyle = OUTLINE;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x + side * 24 * s + 3 * s, y - 12 * s, 3 * s, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(x, y + 12 * s, 16 * s, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, fill: string): void {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.stroke();
}

const CARTOONS: ((random: () => number) => Cartoon)[] = [
  (r) => ({ draw: (ctx, s) => drawBlob(ctx, s, cartoonColours(r)), colours: [] }),
  (r) => ({ draw: (ctx, s) => drawNoodle(ctx, s, cartoonColours(r)), colours: [] }),
  (r) => ({ draw: (ctx, s) => drawGhost(ctx, s, cartoonColours(r)), colours: [] }),
  (r) => ({ draw: (ctx, s) => drawRobot(ctx, s, cartoonColours(r)), colours: [] }),
  (r) => ({ draw: (ctx, s) => drawCat(ctx, s, cartoonColours(r)), colours: [] }),
];

/** Three bright colours for a cartoon (fixed per customer: drawn once per frame texture). */
function cartoonColours(random: () => number): string[] {
  const pool = ['#ff8a5b', '#7ed6c4', '#ffd25a', '#f59ac1', '#9fb7ff', '#b4e07a', '#c7a6ff', '#ffffff', '#fbe2c8'];
  const state = random();
  const at = (k: number) => pool[Math.floor(((state * 997 + k * 131) % 1) * pool.length) % pool.length];
  return [at(1), at(2), at(3)];
}

function buildCartoon(seed: number): CustomerModel {
  const random = seededRandom(seed);
  const which = CARTOONS[Math.floor(random() * CARTOONS.length)];
  const colourSeed = random();
  const draw = (step: number, back: boolean) => {
    const canvas = document.createElement('canvas');
    canvas.width = 260;
    canvas.height = 460;
    const ctx = canvas.getContext('2d')!;
    ctx.lineWidth = 6;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = OUTLINE;
    drawingBack = back;
    try {
      // The same colours on every frame.
      which(() => colourSeed).draw(ctx, step);
    } finally {
      drawingBack = false;
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  };
  const frames = [draw(0, false), draw(1, false)] as [THREE.Texture, THREE.Texture];
  const back = [draw(0, true), draw(1, true)] as [THREE.Texture, THREE.Texture];
  // Lit, so a cartoon darkens at dusk and in rain like the people round it (a basic material shone by itself; owner, 8 Dec 2026).
  const material = new THREE.MeshLambertMaterial({ map: frames[0], transparent: true, alphaTest: 0.5, side: THREE.DoubleSide });
  const height = 1.75;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry((height * 260) / 460, height), material);
  mesh.position.y = height / 2 - 0.02;
  const root = new THREE.Group();
  root.add(mesh);
  root.position.y = GROUND_Y;
  const dummy = () => new THREE.Object3D();
  return { root, legs: [dummy(), dummy()], arms: [dummy(), dummy()], card: { mesh, frames, back } };
}

// ── Customers ───────────────────────────────────────────────────────────────────────

/**
 * A customer for an order: the seed (from the order id) decides whether they are a low-poly
 * person or a 2D cartoon, and how they look. The same seed always gives the same one.
 */
export function buildCustomer(kind: CustomerLook, seed = 1): CustomerModel {
  const figure = kindFor(seed);
  if (figure === 'cartoon' && typeof document !== 'undefined') return buildCartoon(seed);
  const model = buildPerson(lookFor(kind, seed));
  model.hipY = model.legs[0].position.y * model.root.scale.y;
  return model;
}

/**
 * Grandpa (9.16): the owner of Query Truck for forty years, who gives it to the player. White hair at the sides,
 * round glasses, a white moustache and a mustard cardigan. Matches his portrait in the story (app/pixel/portraits.ts).
 */
export function buildGrandpa(): THREE.Group {
  const look: Look = {
    height: 0.96,
    width: 1.08,
    skin: 'skin3',
    hair: 'white',
    hairStyle: 'sides',
    hat: 'ink',
    eyes: 'glasses',
    top: 'sweater',
    outer: 'mustard',
    inner: 'white',
    lower: 'trousers',
    legs: 'woodDark',
    shoes: 'ink',
    extras: ['moustache', 'brows'],
  };
  const { root, legs, arms, knees, elbows } = buildPerson(look);
  root.position.y = 0;
  root.userData.rig = { legs, arms, knees, elbows };
  return root;
}

/**
 * The Manager (docs/GAME_DESIGN.md §3): a low-poly person in a dark suit with a white shirt and a red
 * tie, glasses and neat hair, holding a report tablet. Faces −z like the customers.
 */
export function buildManager(): THREE.Group {
  const look: Look = {
    height: 1.02,
    width: 1.05,
    skin: 'skin2',
    hair: 'inkSoft',
    hairStyle: 'short',
    hat: 'ink',
    eyes: 'glasses',
    top: 'jacket',
    outer: 'ink',
    inner: 'white',
    lower: 'trousers',
    legs: 'ink',
    shoes: 'inkSoft',
    extras: ['brows'],
  };
  const { root, legs, arms, knees, elbows, head } = buildPerson(look);
  root.position.y = 0;
  // The tie: a pointed blade and a knot lying on the chest (the blade is cut into small cells that follow the chest's
  // curve, so it can never float; owner, 2 Dec 2026).
  const topY = 1.335;
  const outline: [number, number][] = [[-0.02, 0], [0.02, 0], [0.04, -0.06], [0.047, -0.26], [0, -0.33], [-0.047, -0.26], [-0.04, -0.06]];
  chestPatch(root, 'red', outline.map(([x, y]) => [x, topY + y] as [number, number]), look.width, 0.008);
  const knot = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.05, 0.034), mat('redDark'));
  knot.position.set(0, 1.352, chestZ(0, 1.352, look.width) - 0.012);
  root.add(knot);
  // Both arms hang relaxed, slightly forward, and carry nothing (the report tablet was removed).
  for (const arm of arms) arm.rotation.x = 0.12;
  root.userData.rig = { legs, arms, knees, elbows, head };
  return root;
}

type Rig = { legs: THREE.Object3D[]; arms: THREE.Object3D[]; knees?: THREE.Object3D[]; elbows?: THREE.Object3D[]; run?: number };
const lastHip = new WeakMap<THREE.Object3D, number>();

/**
 * Bend the knees and elbows from what the hips and shoulders do (owner, 10 Dec 2026: people walked on stiff legs). Called once a
 * frame, after the pose is set. Walking: a knee bends while its leg swings forward (the foot lifts and clears the ground) and
 * is nearly straight while it carries the weight; sitting (the thigh forward) the shin hangs down; arms keep a soft bend that
 * grows as the arm lifts. Smoothed, so a pose that changes at once never makes a knee snap.
 */
export function articulate(rig: Rig, seconds: number): void {
  if (seconds <= 0) return;
  const k = Math.min(1, seconds * 18);
  rig.legs.forEach((leg, i) => {
    const knee = rig.knees?.[i];
    if (!knee) return;
    const angle = leg.rotation.x;
    const before = lastHip.get(leg) ?? angle;
    lastHip.set(leg, angle);
    const speed = (angle - before) / seconds; // positive: the leg swings forward
    let flex: number;
    if (angle > 0.75) flex = angle * 0.95; // sitting: the shin hangs straight down
    else flex = 0.08 + Math.min(1.05, Math.max(0, speed) * 0.2) + Math.max(0, -angle) * 0.25 + (rig.run ?? 0) * 0.6;
    knee.rotation.x += (-flex - knee.rotation.x) * k;
  });
  rig.arms.forEach((arm, i) => {
    const elbow = rig.elbows?.[i];
    if (!elbow) return;
    const flex = 0.14 + Math.max(0, arm.rotation.x) * 0.6 + Math.abs(arm.rotation.x) * 0.1 + (rig.run ?? 0) * 0.85;
    elbow.rotation.x += (flex - elbow.rotation.x) * k;
  });
}
