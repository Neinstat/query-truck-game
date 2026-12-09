/**
 * The food trailer from the outside (GAME_DESIGN.md §7, owner's redesign 30 Nov 2026: a real-world food trailer
 * pulled by a car, not a step van with a cab). A box body in the **main colour** (the shop's paint) on an aluminium
 * tread-plate skirt, trimmed in the **secondary colour** (the shop's awning/trim colour: the strip over the skirt,
 * the wheel caps and the awning), a stainless serving window with a striped awning and string lights, tandem
 * wheels under fenders, an A-frame tongue with a coupler, a jack and two gas bottles at the front, stabiliser
 * legs at the corners, and the game's logo as a small plaque on the side walls. The tow car (car.ts) stands
 * in front, hitched on. Built around the inside (build.ts) without touching it: everything here is outside
 * the walls. Our own design (inspired by real food trailers; no third-party art). ⚠ Placeholder model (docs/ASSETS.md).
 */
import * as THREE from 'three';
import { block, mat } from './build';
import { buildCar, CAR } from './car';
import { dirtyBlock } from './textures';
import { DOOR_STEP, GROUND_Y, LAYOUT, TRUCK, type Box3 } from './world';
import { setTruckLook, truckLook } from './look';
import { inkColour } from './colour';
import type { Ink } from '../art/riso';
import logoUrl from '../../assets/query-truck-logo.webp';

/** Where the artwork sits in the logo picture (the rest is empty space), in pixels. */
export const LOGO_CROP = { x: 140, y: 51, w: 1492, h: 784 } as const;

/** The trailer's highest point (the roof vent) above its floor (used by the garage's ceiling). */
export const SIGN_TOP = TRUCK.height + 0.5;

/** Where the tow ball of the trailer's coupler is (x), and where the car's rear bumper is (x), in trailer coordinates. */
export const COUPLER_X = -TRUCK.length / 2 - 0.08 - 1.3;
export const CAR_X = COUPLER_X - CAR.towBall;
/** How far the car's nose reaches in front of the trailer (the world's footprint, used by tests and the garage). */
export const FRONT_REACH = -(CAR_X - CAR.length);

const HX = TRUCK.length / 2;
const HZ = TRUCK.depth / 2;
const H = TRUCK.height;
/** The walls' thickness (build.ts) and the paint's thickness over them. */
const T = 0.08;
const P = 0.03;
/** The tread-plate skirt: from just above the chassis to the trim strip; the painted body starts above it. */
const SKIRT = { bottom: GROUND_Y + 0.32, top: 0.58 };
const TRIM = { bottom: 0.58, top: 0.66 };

/** A canvas texture, for the name board, the flowers and the painted side. */
function textTexture(
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  draw(ctx, width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.anisotropy = 4;
  return texture;
}

/**
 * The official logo as a texture (cropped to the artwork). It loads after the truck is built,
 * so the sign stays clear until then; without a browser (tests) it stays empty.
 */
function logoTexture(): THREE.Texture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = Math.round((1024 * LOGO_CROP.h) / LOGO_CROP.w);
  const texture = new THREE.CanvasTexture(canvas);
  texture.anisotropy = 8;
  texture.colorSpace = THREE.SRGBColorSpace;
  if (typeof Image === 'undefined') return texture;
  const image = new Image();
  image.onload = () => {
    canvas.getContext('2d')?.drawImage(image, LOGO_CROP.x, LOGO_CROP.y, LOGO_CROP.w, LOGO_CROP.h, 0, 0, canvas.width, canvas.height);
    texture.needsUpdate = true;
  };
  image.src = logoUrl;
  return texture;
}

function wheel(g: THREE.Group, x: number, z: number): void {
  const r = 0.4;
  const y = GROUND_Y + r;
  const side = Math.sign(z);
  const spin = (geometry: THREE.BufferGeometry, ink: Parameters<typeof mat>[0], dz: number) => {
    const m = new THREE.Mesh(geometry, mat(ink));
    m.rotation.x = Math.PI / 2;
    m.position.set(x, y, z + side * dz);
    g.add(m);
  };
  spin(new THREE.CylinderGeometry(r, r, 0.26, 16), 'ink', 0);
  spin(new THREE.CylinderGeometry(0.24, 0.24, 0.02, 14), 'white', 0.135);
  spin(new THREE.CylinderGeometry(0.17, 0.17, 0.025, 12), truckLook().awning, 0.145);
  spin(new THREE.CylinderGeometry(0.06, 0.06, 0.03, 8), 'white', 0.16);
  // The arch above it, round the wheel: a dark half-ring on the body.
  const arch = new THREE.Mesh(new THREE.TorusGeometry(r + 0.08, 0.05, 4, 12, Math.PI), mat('inkSoft'));
  arch.position.set(x, y, z + side * 0.02);
  g.add(arch);
}

/** A rounded edge: a long, low-poly cylinder along x or z. */
function edge(g: THREE.Group, axis: 'x' | 'z', length: number, r: number, x: number, y: number, z: number): void {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, length, 8), mat('white'));
  if (axis === 'x') m.rotation.z = Math.PI / 2;
  else m.rotation.x = Math.PI / 2;
  m.position.set(x, y, z);
  g.add(m);
}

export function buildExterior(rival = false): THREE.Group {
  const g = new THREE.Group();
  const look = truckLook();
  const main = look.paint;
  const trim = look.awning;
  /** A panel of body paint in the main colour: dusty on a new trailer (a painted dirt texture, tinted by the colour), plain once washed (9.22). */
  const paint = (parent: THREE.Group, b: [number, number, number, number, number, number]) => {
    if (look.bodywork === 0) {
      const mesh = dirtyBlock(parent, 'bodyDirt', b, 2.5, 0xe4dcc4);
      (mesh.material as THREE.MeshLambertMaterial).color.set(inkColour(main));
    } else block(parent, main, b);
  };
  /** A panel of aluminium tread plate (the skirt). */
  const plate = (parent: THREE.Group, b: [number, number, number, number, number, number]) => dirtyBlock(parent, 'diamond', b, 1.1, 0xa9aeb8);
  const w = LAYOUT.window;
  const d = LAYOUT.door;
  const front = -HZ - T; // outside of the front (serving) wall
  const back = HZ + T;
  const end = HX + T; // outside of the back end (with the back door)
  const left = -HX - T; // outside of the front end (the tongue end)
  const top = H + 0.1;
  const body = SKIRT.top; // where the painted body starts

  // ── The body: main-colour paint over the walls, closed all round, the window and the door left open ──
  paint(g, [left - P, body, front - P, w.min.x - 0.05, top, front]);
  paint(g, [w.max.x + 0.05, body, front - P, end + P, top, front]);
  paint(g, [w.min.x - 0.05, w.max.y + 0.12, front - P, w.max.x + 0.05, top, front]);
  paint(g, [w.min.x - 0.05, body, front - P, w.max.x + 0.05, w.min.y - 0.04, front]);
  paint(g, [left - P, body, back, end + P, top, back + P]);
  paint(g, [left - P, body, front - P, left, top, back + P]);
  paint(g, [end, body, front - P, end + P, top, d.min.z]);
  paint(g, [end, body, d.max.z, end + P, top, back + P]);
  paint(g, [end, d.max.y, d.min.z, end + P, top, d.max.z]);

  // The tread-plate skirt under the painted body, all the way round (the door opening stays open).
  plate(g, [left - P, SKIRT.bottom, front - P, end + P, SKIRT.top, front]);
  plate(g, [left - P, SKIRT.bottom, back, end + P, SKIRT.top, back + P]);
  plate(g, [left - P, SKIRT.bottom, front - P, left, SKIRT.top, back + P]);
  plate(g, [end + 0.003, SKIRT.bottom, front - P, end + P, SKIRT.top, d.min.z]);
  plate(g, [end + 0.003, SKIRT.bottom, d.max.z, end + P, SKIRT.top, back + P]);

  // The secondary colour: a trim strip on top of the skirt, all the way round, just proud of the paint.
  const strip = (ink: Ink, y1: number, y2: number, out: number) => {
    block(g, ink, [left - P - out, y1, front - P - out, end + P + out, y2, front - P - out + 0.004]);
    block(g, ink, [left - P - out, y1, back + P + out - 0.004, end + P + out, y2, back + P + out]);
    block(g, ink, [left - P - out, y1, front - P - out + 0.004, left - P - out + 0.004, y2, back + P + out - 0.004]);
    block(g, ink, [end + P + out - 0.004, y1, front - P - out + 0.004, end + P + out, y2, d.min.z]);
    block(g, ink, [end + P + out - 0.004, y1, d.max.z, end + P + out, y2, back + P + out - 0.004]);
  };
  strip(trim, TRIM.bottom, TRIM.top, 0.01);
  if (look.bodywork === 2) strip('white', TRIM.top + 0.03, TRIM.top + 0.05, 0.012);
  // Aluminium corner trims and a dark rubber strip along the bottom of the skirt.
  for (const [x, z] of [[left - P, front - P], [left - P, back + P], [end + P, front - P], [end + P, back + P]] as const) {
    block(g, 'concrete', [x - 0.05, SKIRT.bottom - 0.012, z - 0.05, x + 0.05, top - 0.02, z + 0.05]);
  }
  strip('inkSoft', SKIRT.bottom, SKIRT.bottom + 0.05, 0.012);

  // The chassis under the box: a dark frame, so the box does not float.
  block(g, 'inkSoft', [left - P, -0.14, -HZ + 0.1, end + P, SKIRT.bottom, HZ - 0.1]);
  // Under the truck the ground is in shade: a soft dark patch lies on it, so no sunlit grass shows through the gap under the skirt
  // (owner, 9 Dec 2026: light under the truck). It is only a shadow on the ground; the truck's own design is unchanged.
  const shade = new THREE.Mesh(new THREE.PlaneGeometry(end - left + 2 * P - 0.1, back - front + 2 * P - 0.1), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.62, depthWrite: false }));
  shade.rotation.x = -Math.PI / 2;
  shade.position.set((left + end) / 2, GROUND_Y + 0.012, (front + back) / 2);
  shade.renderOrder = 2;
  shade.userData.noShadow = true;
  g.add(shade);
  // The roof: white aluminium, a little wider than the body, with rounded edges, an air-con box and a kitchen extractor.
  block(g, 'white', [left - P - 0.04, top, front - P - 0.04, end + P + 0.04, H + 0.2, back + P + 0.04]);
  edge(g, 'x', 2 * HX + 2 * T + 2 * P + 0.08, 0.1, 0, H + 0.15, front - P - 0.05);
  edge(g, 'x', 2 * HX + 2 * T + 2 * P + 0.08, 0.1, 0, H + 0.15, back + P + 0.05);
  edge(g, 'z', back - front + 2 * P + 0.1, 0.1, end + P + 0.05, H + 0.15, 0);
  edge(g, 'z', back - front + 2 * P + 0.1, 0.1, left - P - 0.05, H + 0.15, 0);
  block(g, 'paperShade', [1.7, H + 0.2, -0.4, 2.6, H + 0.42, 0.4]);
  block(g, 'concrete', [1.8, H + 0.42, -0.3, 2.5, H + 0.46, 0.3]);
  block(g, 'inkSoft', [-1.9, H + 0.2, -0.28, -1.1, H + 0.46, 0.28]);
  block(g, 'concrete', [-1.85, H + 0.46, -0.24, -1.15, H + 0.5, 0.24]);
  block(g, 'inkSoft', [-0.4, H + 0.2, -0.16, 0.2, H + 0.3, 0.16]);

  // ── The serving window: a stainless frame and sill, and the awning above ──
  // (The wooden shelf and the flower box outside the window were removed on 1 Dec 2026; the window keeps a thin steel sill.)
  block(g, 'concrete', [w.min.x - 0.1, w.min.y - 0.03, front - P - 0.06, w.max.x + 0.1, w.min.y, front - P]);
  for (const x of [w.min.x - 0.12, w.max.x + 0.08]) block(g, 'concrete', [x, w.min.y, front - P - 0.03, x + 0.04, w.max.y + 0.12, front - P]);
  block(g, 'concrete', [w.min.x - 0.12, w.max.y + 0.08, front - P - 0.03, w.max.x + 0.12, w.max.y + 0.12, front - P]);
  awning(g, w.min.x - 0.25, w.max.x + 0.25, w.max.y + 0.22, front - P);

  // ── The running gear: tandem wheels under fenders, stabiliser legs, bumper and lights at the back ──
  const axles = [HX - 1.95, HX - 1.05];
  for (const z of [-HZ - T - 0.14, HZ + T + 0.14]) {
    for (const x of axles) wheel(g, x, z);
    // The arches over each tyre (see wheel()) are the fenders; no flat plate across the wheels (it cut through the tyres).
  }
  for (const [x, z] of [[left + 0.35, front - 0.02], [left + 0.35, back + 0.02], [end - 0.35, front - 0.02], [end - 0.35, back + 0.02]] as const) {
    block(g, 'inkSoft', [x - 0.04, GROUND_Y + 0.04, z - 0.04, x + 0.04, -0.14, z + 0.04]);
    block(g, 'ink', [x - 0.1, GROUND_Y, z - 0.1, x + 0.1, GROUND_Y + 0.05, z + 0.1]);
  }
  // Rear bumper, tail lights and reflectors.
  block(g, 'inkSoft', [end + P + 0.01, GROUND_Y + 0.22, -HZ, end + 0.2, GROUND_Y + 0.4, HZ]);
  for (const s of [-1, 1]) {
    block(g, 'red', [end + P, 0.3, s * (HZ - 0.12) - 0.07, end + P + 0.04, 0.55, s * (HZ - 0.12) + 0.07]);
    block(g, 'mustard', [end + P, 0.7, s * (HZ - 0.12) - 0.07, end + P + 0.03, 0.78, s * (HZ - 0.12) + 0.07]);
  }

  // ── The front: an A-frame tongue to the coupler, a jack, gas bottles, and the car hitched on ──
  const tongue = (s: number) => {
    const dx = left - P - COUPLER_X;
    const len = Math.hypot(dx, 0.7);
    const beam = block(g, 'inkSoft', [-len / 2, -0.12, -0.05, len / 2, -0.03, 0.05]);
    beam.position.set((COUPLER_X + left - P) / 2, 0, (s * 0.7) / 2);
    beam.rotation.y = -s * Math.atan2(0.7, dx);
  };
  tongue(1);
  tongue(-1);
  block(g, 'ink', [COUPLER_X - 0.08, -0.16, -0.1, COUPLER_X + 0.3, -0.02, 0.1]);
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.08, 0.08, 10), mat('concrete'));
  cup.position.set(COUPLER_X, -0.17, 0);
  g.add(cup);
  block(g, 'inkSoft', [left - P - 0.55, -0.12, -0.45, left - P - 0.1, -0.08, 0.45]);
  block(g, 'inkSoft', [left - P - 1.0, -0.12, -0.36, left - P - 0.6, -0.08, 0.36]);
  // The jack: a post with a small wheel.
  block(g, 'inkSoft', [left - P - 1.1, GROUND_Y + 0.1, -0.04, left - P - 1.02, -0.12, 0.04]);
  const jackWheel = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.06, 10), mat('ink'));
  jackWheel.rotation.x = Math.PI / 2;
  jackWheel.position.set(left - P - 1.06, GROUND_Y + 0.1, 0);
  g.add(jackWheel);
  // Two gas bottles standing on the tongue, with a bar across them.
  for (const z of [-0.22, 0.22]) {
    const bottle = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.5, 10), mat('white'));
    bottle.position.set(left - P - 0.45, -0.08 + 0.25, z);
    g.add(bottle);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.07, 8), mat('mustard'));
    cap.position.set(left - P - 0.45, 0.46, z);
    g.add(cap);
  }
  block(g, 'inkSoft', [left - P - 0.6, 0.15, -0.34, left - P - 0.3, 0.19, 0.34]);
  // The car, hitched on.
  if (!rival) {
    const car = buildCar();
    car.position.x = CAR_X;
    g.add(car);
  }

  // An OPEN / CLOSED sign hanging beside the window; the game turns it at closing time.
  const openSign = (text: string, colour: string) =>
    textTexture(256, 112, (ctx, cw, ch) => {
      ctx.fillStyle = colour;
      ctx.beginPath();
      ctx.roundRect(4, 4, cw - 8, ch - 8, 20);
      ctx.fill();
      ctx.fillStyle = '#fffaf0';
      ctx.font = 'bold 60px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, cw / 2, ch / 2 + 2);
    });
  const open = openSign('OPEN', '#2b9c8e');
  const closed = openSign('CLOSED', '#e4573d');
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.22), new THREE.MeshBasicMaterial({ map: open, transparent: true }));
  sign.position.set(w.max.x + 0.5, w.max.y - 0.3, front - P - 0.012);
  sign.rotation.y = Math.PI;
  g.add(sign);
  for (const dx of [-0.18, 0.18]) block(g, 'ink', [w.max.x + 0.5 + dx - 0.005, w.max.y - 0.19, front - P - 0.015, w.max.x + 0.5 + dx + 0.005, w.max.y + 0.0, front - P - 0.01]);
  g.userData.setOpen = (isOpen: boolean) => {
    (sign.material as THREE.MeshBasicMaterial).map = isOpen ? open : closed;
  };

  // The logo: a small plaque on each long side (left of the window, and on the back wall).
  if (!rival) {
    logoPlaque(g, -2.3, front - P, -1);
    logoPlaque(g, 0, back + P, 1);
  }
  // Another tenant's trailer has a proper back door (owner, 4 Dec 2026: it had an empty opening): a shut door leaf in a frame, a
  // small window, a lever handle, hinges and a step, all outside the wall so nothing sinks into it.
  if (rival) {
    const x1 = end + P;
    const x2 = x1 + 0.05;
    const bottom = SKIRT.bottom;
    const zIn = d.min.z + 0.03;
    const zOut = d.max.z - 0.03;
    block(g, trim, [x1, bottom - 0.02, d.min.z - 0.05, x2 + 0.02, d.max.y + 0.05, d.min.z + 0.03]); // frame, sides and top
    block(g, trim, [x1, bottom - 0.02, d.max.z - 0.03, x2 + 0.02, d.max.y + 0.05, d.max.z + 0.05]);
    block(g, trim, [x1, d.max.y - 0.02, d.min.z - 0.05, x2 + 0.02, d.max.y + 0.05, d.max.z + 0.05]);
    block(g, main, [x1, bottom, zIn, x2, d.max.y - 0.02, zOut]); // the leaf
    block(g, 'inkSoft', [x2, 1.15, zIn + 0.14, x2 + 0.012, 1.75, zOut - 0.14]); // window
    block(g, 'concrete', [x2, 1.0, zOut - 0.12, x2 + 0.07, 1.04, zOut - 0.05]); // handle
    for (const y of [0.45, 1.55]) block(g, 'inkSoft', [x2, y, zIn - 0.02, x2 + 0.03, y + 0.12, zIn + 0.02]); // hinges
    block(g, 'concrete', [x2, bottom - 0.2, d.min.z, x2 + 0.4, bottom - 0.14, d.max.z]); // step
    block(g, 'inkSoft', [x2 + 0.02, bottom - 0.14, d.min.z + 0.05, x2 + 0.38, bottom, d.max.z - 0.05]);
  }
  if (!rival) {
    // The step below the back door (the floor is 0.35 m above the ground), so stepping out is a real step down.
    block(g, 'concrete', [end + P, GROUND_Y, d.min.z, HX + 0.45, DOOR_STEP.top, d.max.z]);
    block(g, 'inkSoft', [end + P + 0.01, GROUND_Y, d.min.z + 0.04, HX + 0.44, GROUND_Y + 0.02, d.max.z - 0.04]);
    // A proper door frame round the opening: jambs and a header in white trim, with a drip rail over it.
    const fx = end + P;
    const bottom = SKIRT.bottom;
    block(g, 'white', [fx, bottom, d.min.z - 0.07, fx + 0.05, d.max.y + 0.07, d.min.z]);
    block(g, 'white', [fx, bottom, d.max.z, fx + 0.05, d.max.y + 0.07, d.max.z + 0.07]);
    block(g, 'white', [fx, d.max.y, d.min.z - 0.07, fx + 0.05, d.max.y + 0.07, d.max.z + 0.07]);
    block(g, 'inkSoft', [fx, d.max.y + 0.07, d.min.z - 0.12, fx + 0.09, d.max.y + 0.1, d.max.z + 0.12]);
    yardLights(g, look.yardLights, { front: front - P, end: end + P, w });
  }
  g.userData.steam = [];
  return g;
}

/**
 * The outdoor lights (owner, 8 Dec 2026): they come on when it is dark (the game lights them with `outdoorGlow`, sky.ts) and
 * are bought in the shop. 0 a porch bulb over the back door; 1 adds a lantern each side of the window; 2 adds a string of bulbs
 * along the awning and a lamp post in the yard. Each lamp is a real light at its bulb; the bulbs are listed in `userData.glow`
 * so the game can dim them by day.
 */
function yardLights(g: THREE.Group, tier: 0 | 1 | 2, at: { front: number; end: number; w: Box3 }): void {
  const glow: { material: THREE.MeshBasicMaterial }[] = [];
  const bulb = (x: number, y: number, z: number, r: number) => {
    const material = new THREE.MeshBasicMaterial({ color: 0x4a4638 });
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 6), material);
    mesh.position.set(x, y, z);
    g.add(mesh);
    glow.push({ material });
  };
  // Outdoor lights are spot lights aimed AWAY from the truck (owner, 9 Dec 2026: their glow came through the walls and lit the
  // inside): the cone never reaches back to the wall they hang on, so nothing behind it is lit.
  const light = (x: number, y: number, z: number, base: number, distance: number, away: [number, number]) => {
    const l = new THREE.SpotLight(0xffd9a0, 0, distance, 1.15, 0.7, 2);
    l.userData = { lamp: true, night: true, base };
    l.position.set(x, y, z);
    l.target.position.set(x + away[0] * 3, GROUND_Y, z + away[1] * 3);
    g.add(l, l.target);
  };
  // The porch bulb: a small cage over the back door.
  const doorY = LAYOUT.door.max.y + 0.22;
  block(g, 'inkSoft', [at.end, doorY - 0.02, -0.07, at.end + 0.1, doorY + 0.02, 0.07]);
  bulb(at.end + 0.13, doorY - 0.03, 0, 0.05);
  light(at.end + 0.6, doorY - 0.1, 0, 0.5, 3, [1, 0]);
  if (tier >= 1) {
    // A lantern on a bracket each side of the window: a lit glass box with a cap and a base.
    for (const x of [at.w.min.x - 0.42, at.w.max.x + 0.42]) {
      const y = 1.95;
      const z = at.front - 0.1;
      block(g, 'inkSoft', [x - 0.03, y - 0.02, at.front - 0.12, x + 0.03, y + 0.02, at.front]); // bracket
      block(g, 'ink', [x - 0.08, y - 0.17, z - 0.08, x + 0.08, y - 0.14, z + 0.08]); // base
      block(g, 'ink', [x - 0.1, y + 0.06, z - 0.1, x + 0.1, y + 0.09, z + 0.1]); // cap
      bulb(x, y - 0.05, z, 0.07);
      light(x, 1.4, at.front - 0.8, 0.28, 3.5, [0, -1]);
    }
  }
  if (tier >= 2) {
    // A string of bulbs along the awning's front edge (the awning: y above the window, 0.95 deep, tilted 0.32).
    const y = at.w.max.y + 0.22 - Math.sin(0.32) * 0.95 - 0.1;
    const z = at.front - Math.cos(0.32) * 0.95 - 0.02;
    const x1 = at.w.min.x - 0.25;
    const x2 = at.w.max.x + 0.25;
    block(g, 'ink', [x1, y + 0.07, z - 0.006, x2, y + 0.08, z + 0.006]);
    for (let i = 0; i <= 8; i++) bulb(x1 + ((x2 - x1) * i) / 8, y + (i % 2 ? 0 : 0.03), z, 0.035);
    light(0, y - 0.35, z - 0.6, 0.3, 4, [0, -1]);
    // A lamp post in the yard behind the truck: a pole, a lantern head and a round foot.
    const px = at.end + 3.0;
    const pz = HZ + 1.0;
    block(g, 'ink', [px - 0.12, GROUND_Y, pz - 0.12, px + 0.12, GROUND_Y + 0.12, pz + 0.12]);
    block(g, 'inkSoft', [px - 0.035, GROUND_Y + 0.12, pz - 0.035, px + 0.035, 2.6, pz + 0.035]);
    block(g, 'ink', [px - 0.16, 2.6, pz - 0.16, px + 0.16, 2.66, pz + 0.16]);
    block(g, 'ink', [px - 0.2, 2.98, pz - 0.2, px + 0.2, 3.04, pz + 0.2]);
    bulb(px, 2.8, pz, 0.11);
    light(px, 2.75, pz, 2.4, 9, [0, 1]);
  }
  g.userData.glow = glow;
}

/**
 * The logo as a small framed plaque on a side wall (owner's feedback, 30 Nov 2026: a big sign board on the roof
 * is not what a real trailer has). A white plate with a thin frame, the artwork on it; `side` is −1 for the
 * serving-window wall (facing −z) and +1 for the back wall (facing +z).
 */
function logoPlaque(g: THREE.Group, x: number, wallZ: number, side: -1 | 1): void {
  const logoW = 1.15;
  const logoH = (logoW * LOGO_CROP.h) / LOGO_CROP.w;
  const y = 1.55;
  const z1 = side < 0 ? wallZ - 0.02 : wallZ;
  const z2 = side < 0 ? wallZ : wallZ + 0.02;
  const hw = logoW / 2 + 0.08;
  const hh = logoH / 2 + 0.08;
  block(g, 'white', [x - hw, y - hh, z1, x + hw, y + hh, z2]);
  const f = 0.025;
  const [f1, f2] = side < 0 ? [z1 - 0.008, z1] : [z2, z2 + 0.008];
  block(g, 'inkSoft', [x - hw, y + hh - f, f1, x + hw, y + hh, f2]);
  block(g, 'inkSoft', [x - hw, y - hh, f1, x + hw, y - hh + f, f2]);
  block(g, 'inkSoft', [x - hw, y - hh, f1, x - hw + f, y + hh, f2]);
  block(g, 'inkSoft', [x + hw - f, y - hh, f1, x + hw, y + hh, f2]);
  const art = new THREE.Mesh(new THREE.PlaneGeometry(logoW, logoH), new THREE.MeshBasicMaterial({ map: logoTexture(), transparent: true, alphaTest: 0.5 }));
  art.position.set(x, y, (side < 0 ? z1 : z2) + side * 0.012);
  art.rotation.y = side < 0 ? Math.PI : 0;
  g.add(art);
}

/**
 * The striped awning over the window, sloping out and down, with a scalloped valance.
 */
function awning(g: THREE.Group, x1: number, x2: number, y: number, z: number): void {
  const stripes = 9;
  const width = (x2 - x1) / stripes;
  const depth = 0.95;
  const tilt = 0.32;
  const frontY = y - Math.sin(tilt) * depth;
  const frontZ = z - Math.cos(tilt) * depth;
  // The stripes hang from a hinge on the wall, turned down by `tilt` as they reach out (−z).
  const hinge = new THREE.Group();
  hinge.position.set(0, y, z);
  hinge.rotation.x = -tilt;
  g.add(hinge);
  const flaps: THREE.Mesh[] = [];
  // What holds it up (owner, 9 Dec 2026: the canopy floated): a mounting board on the wall from the window frame up to the hinge, a
  // bar under each side edge and a front rail the scallops hang from. All of it swings with the awning.
  block(g, 'inkSoft', [x1, y - 0.12, z - 0.07, x2, y + 0.03, z - 0.01]);
  for (const x of [x1, x2 - 0.04]) block(hinge, 'inkSoft', [x, -0.05, -depth, x + 0.04, 0, -0.02]);
  block(hinge, 'inkSoft', [x1, -0.05, -depth - 0.03, x2, 0.0, -depth]);
  for (let i = 0; i < stripes; i++) {
    const x = x1 + i * width;
    const ink = i % 2 ? 'white' : truckLook().awning;
    block(hinge, ink, [x, 0, -depth, x + width, 0.04, 0]);
    // A scallop hanging from the front edge, one per stripe.
    const flap = new THREE.Mesh(new THREE.CircleGeometry(width / 2, 8, Math.PI, Math.PI), mat(ink));
    flap.material.side = THREE.DoubleSide;
    // The scallop hangs from the awning's front edge, so it moves with it (the hinge turns it, the flap turns back to hang straight).
    flap.position.set(x + width / 2, -0.005, -depth - 0.004 - 0.002 * (i % 2));
    flap.rotation.x = tilt;
    hinge.add(flap);
    flaps.push(flap);
  }
  void frontY;
  void frontZ;
  // `closed` 0…1: the awning swings down against the wall over the window (day over), or back out (the shop is open).
  g.userData.setAwning = (closed: number) => {
    const a = tilt + closed * (1.45 - tilt);
    hinge.rotation.x = -a;
    for (const f of flaps) f.rotation.x = a;
  };
}

/** Another food trailer in other colours, parked on its own (no tow car, no Query Truck logo): the park's other tenants. */
export function buildRivalTrailer(paint: Ink, awning: Ink): THREE.Group {
  const before = truckLook();
  setTruckLook({ ...before, paint, awning, bodywork: 2 });
  const g = buildExterior(true);
  setTruckLook(before);
  return g;
}
