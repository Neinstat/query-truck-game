import { PALETTE, type PaletteKey } from './palette';

/**
 * Pixel art for everything outside the truck (9.20, owner's rule: the animations, the end of the day and the map
 * share the opening story's pixel style): the street at home at three times of day, the truck as a sprite, and the
 * city map with a small picture for every stop. Our own art, drawn from rectangles in the story's palette.
 */
export const TOWN_W = 160;
export const TOWN_H = 90;

type Ctx = CanvasRenderingContext2D;
const rect = (c: Ctx, key: PaletteKey, x: number, y: number, w: number, h: number) => {
  c.fillStyle = PALETTE[key];
  c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
};
/** A filled disc of pixels. */
const disc = (c: Ctx, key: PaletteKey, cx: number, cy: number, r: number) => {
  for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (x * x + y * y <= r * r + r * 0.6) rect(c, key, cx + x, cy + y, 1, 1);
};

export type TownTone = 'morning' | 'dusk' | 'night';

/** Where the house door and the parking place are in the street picture (in scene pixels). */
export const STREET = { houseX: 104, roadY: 72, parkX: 10 } as const;

function seeded(seed: number) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}

/** The street in front of the house: sky, hills, trees, lamps, the road. The truck is a separate sprite. */
export function drawStreet(canvas: HTMLCanvasElement, tone: TownTone, windowLit: boolean): void {
  canvas.width = TOWN_W;
  canvas.height = TOWN_H;
  const c = canvas.getContext('2d');
  if (!c) return;
  const rand = seeded(11);
  // Sky in bands (a stepped gradient), lighter towards the horizon.
  const sky: PaletteKey[] = tone === 'morning' ? ['e', 'e', 'C', 'C', 'Y', 'Y'] : tone === 'dusk' ? ['N', 'b', 'B', 'o', 'O', 'y'] : ['n', 'n', 'N', 'N', 'N', 'c'];
  sky.forEach((key, i) => rect(c, key, 0, i * 10, TOWN_W, 10));
  // The sun, the low evening sun, or the moon and stars.
  if (tone === 'morning') {
    disc(c, 'Y', 128, 30, 7);
    disc(c, '8', 128, 30, 4);
  } else if (tone === 'dusk') {
    disc(c, 'y', 132, 52, 8);
    disc(c, 'Y', 132, 52, 5);
  } else {
    disc(c, 'z', 132, 14, 6);
    disc(c, 'n', 135, 12, 4);
    for (let i = 0; i < 26; i++) rect(c, rand() < 0.3 ? '8' : 'Y', rand() * TOWN_W, rand() * 40, 1, 1);
  }
  // A faraway skyline.
  const sk: [number, number, number][] = [[2, 40, 12], [14, 34, 9], [23, 42, 14], [37, 36, 8], [48, 44, 12], [86, 38, 10], [96, 44, 9], [136, 40, 12], [148, 36, 10]];
  for (const [x, top, w] of sk) {
    rect(c, tone === 'morning' ? 'c' : 'N', x, top, w, 60 - top);
    for (let wy = top + 3; wy < 56; wy += 4) for (let wx = x + 2; wx < x + w - 1; wx += 3) if (rand() < (tone === 'morning' ? 0.1 : 0.35)) rect(c, 'Y', wx, wy, 1, 2);
  }
  // Rolling hills, then the lawn, the pavement and the road.
  for (let x = 0; x < TOWN_W; x++) rect(c, 'G', x, 58 + Math.round(Math.sin(x / 11) * 2), 1, 6);
  rect(c, 'l', 0, 62, TOWN_W, 28);
  for (let i = 0; i < 90; i++) rect(c, 'L', rand() * TOWN_W, 63 + rand() * 7, 1, 1);
  rect(c, 'z', 0, 68, TOWN_W, 3);
  rect(c, 'X', 0, 71, TOWN_W, 1);
  rect(c, 'x', 0, 72, TOWN_W, 14);
  rect(c, 'n', 0, 72, TOWN_W, 1);
  for (let x = 2; x < TOWN_W; x += 12) rect(c, 'Y', x, 79, 6, 1);
  rect(c, 'l', 0, 86, TOWN_W, 4);
  // Trees and street lamps.
  for (const x of [14, 46, 84]) {
    rect(c, '2', x - 1, 58, 3, 10);
    disc(c, 'G', x, 54, 6);
    disc(c, 'l', x - 2, 52, 4);
    rect(c, 'k', x - 1, 67, 3, 1);
  }
  for (const x of [28, 68]) {
    rect(c, 'k', x, 52, 1, 16);
    rect(c, 'k', x - 2, 50, 5, 2);
    rect(c, tone === 'morning' ? 'z' : 'Y', x - 1, 52, 3, 2);
  }
  // The house: walls, a stepped roof, a chimney with smoke, a door, a window and a little porch.
  const hx = STREET.houseX;
  rect(c, 'k', hx - 1, 39, 42, 29);
  rect(c, '7', hx, 40, 40, 27);
  rect(c, '6', hx, 40, 40, 2);
  for (let i = 0; i < 12; i++) {
    rect(c, 'k', hx - 4 + i * 2, 38 - i, 48 - i * 4, 1);
    rect(c, 'o', hx - 3 + i * 2, 39 - i - (i === 0 ? 0 : 0), 46 - i * 4, 1);
  }
  rect(c, 'r', hx + 28, 20, 6, 12);
  rect(c, 'k', hx + 27, 19, 8, 1);
  for (let i = 0; i < 3; i++) rect(c, tone === 'morning' ? '8' : 'z', hx + 30 + i, 14 - i * 4, 3, 2);
  rect(c, 'k', hx + 5, 47, 14, 12);
  rect(c, windowLit ? 'Y' : 'N', hx + 6, 48, 12, 10);
  rect(c, 'k', hx + 11, 48, 1, 10);
  rect(c, 'k', hx + 6, 52, 12, 1);
  rect(c, 'k', hx + 25, 45, 10, 22);
  rect(c, '3', hx + 26, 46, 8, 21);
  rect(c, 'Y', hx + 32, 57, 1, 2);
  rect(c, '2', hx - 4, 66, 50, 3);
  rect(c, '4', hx - 4, 66, 50, 1);
  // The evening and the night are tinted over the day picture; lit windows stay bright.
  if (tone !== 'morning') {
    c.fillStyle = tone === 'dusk' ? 'rgba(110, 40, 80, 0.22)' : 'rgba(10, 14, 40, 0.55)';
    c.fillRect(0, 0, TOWN_W, TOWN_H);
    if (windowLit) {
      rect(c, 'Y', hx + 6, 48, 12, 10);
      rect(c, 'k', hx + 11, 48, 1, 10);
      rect(c, 'k', hx + 6, 52, 12, 1);
    }
    for (const x of [28, 68]) rect(c, 'Y', x - 1, 52, 3, 2);
  }
}

export const TRUCK_W = 86;
export const TRUCK_H = 34;

/** The car's side profile (a minivan facing right): for every row from the roof down, where its body starts and ends. */
const CAR_ROWS: readonly [number, number][] = [
  [5, 26], [3, 28], [2, 30], [1, 31], [1, 33], [0, 34], [0, 35],
  [0, 37], [0, 37], [0, 37], [0, 37], [0, 37], [0, 37], [0, 37], [0, 37], [0, 37], [0, 37], [0, 37],
];

/**
 * The rig as a pixel sprite from the side, facing right (headlight beam when `lit`): the food trailer on two axles
 * (its roof with the air-con box, striped awning over a wide serving window with a counter, an open sign and the logo
 * plaque, a tread-plate skirt, the tow tongue and a jack) hitched to the navy minivan that tows it (a tall glasshouse with
 * three side windows, a sloped windscreen, a short bonnet, a sliding door, wheel arches). Redrawn on 7 Dec 2026 to match
 * the 3D rig (truck/exterior.ts, truck/car.ts): the first sprite looked like a hearse towing a shoebox.
 */
export function drawTruckSprite(canvas: HTMLCanvasElement, lit: boolean): void {
  canvas.width = TRUCK_W + (lit ? 14 : 0);
  canvas.height = TRUCK_H;
  const c = canvas.getContext('2d');
  if (!c) return;

  // ── The trailer, x 0 to 39 ──
  rect(c, 'k', 0, 3, 40, 25); // outline
  rect(c, 'w', 1, 4, 38, 2); // white roof slab
  rect(c, 'X', 1, 6, 38, 1);
  rect(c, 'k', 26, 0, 10, 4); // air-con box on the roof
  rect(c, 'z', 27, 1, 8, 2);
  for (const x of [29, 31, 33]) rect(c, 'x', x, 1, 1, 2);
  rect(c, '7', 1, 7, 38, 14); // cream walls
  rect(c, 't', 1, 21, 38, 1); // teal trim
  rect(c, 'z', 1, 22, 38, 5); // tread-plate skirt
  for (let x = 2; x < 38; x += 3) rect(c, 'X', x, 23 + ((x / 3) % 2), 1, 1);
  // The serving window: a counter, the espresso machine and a glowing tablet inside.
  rect(c, 'k', 3, 11, 25, 9);
  rect(c, 'n', 4, 12, 23, 6);
  rect(c, 'N', 9, 13, 6, 5);
  rect(c, 'Y', 10, 14, 1, 1);
  rect(c, 'z', 18, 16, 1, 2);
  rect(c, 'z', 20, 16, 1, 2);
  rect(c, 'e', 23, 13, 3, 3);
  rect(c, '4', 3, 18, 25, 2); // the counter
  rect(c, '3', 3, 19, 25, 1);
  // The striped awning over it, with scallops.
  for (let i = 0; i < 13; i++) rect(c, i % 2 ? '8' : 't', 3 + i * 2, 8, 2, 3);
  for (let i = 0; i < 13; i += 2) rect(c, 't', 3 + i * 2, 11, 2, 1);
  rect(c, 'k', 3, 7, 26, 1);
  // An open sign and the logo plaque.
  rect(c, 'k', 30, 11, 7, 4);
  rect(c, 't', 31, 12, 5, 2);
  rect(c, '8', 32, 12, 1, 1);
  rect(c, '8', 34, 12, 1, 1);
  rect(c, 'k', 30, 16, 8, 6);
  rect(c, '8', 31, 17, 6, 4);
  rect(c, 'O', 32, 18, 3, 2);
  rect(c, 'Y', 35, 18, 1, 1);
  rect(c, 'B', 0, 14, 1, 4); // tail light
  // The tow tongue, the coupler and the jack.
  rect(c, 'k', 40, 23, 7, 3);
  rect(c, 'x', 41, 24, 5, 1);
  rect(c, 'z', 45, 22, 2, 2);
  rect(c, 'k', 41, 26, 2, 5);
  rect(c, 'x', 41, 26, 1, 4);

  // ── The car, x 46 to 83 (rows from y = 9) ──
  const cx = 46;
  const cy = 9;
  const inBody = (x: number, y: number) => {
    const row = CAR_ROWS[y];
    return !!row && x >= row[0] && x <= row[1];
  };
  CAR_ROWS.forEach(([x1, x2], y) => {
    for (let x = x1 - 1; x <= x2 + 1; x++) for (let dy = -1; dy <= 1; dy++) if (!inBody(x, y) && (inBody(x, y + dy) || inBody(x - 1, y) || inBody(x + 1, y))) rect(c, 'k', cx + x, cy + y, 1, 1);
  });
  for (let x = 0; x <= 37; x++) if (inBody(x, 0) && !inBody(x, -1)) rect(c, 'k', cx + x, cy - 1, 1, 1);
  CAR_ROWS.forEach(([x1, x2], y) => rect(c, y >= 14 ? 'N' : 'n', cx + x1, cy + y, x2 - x1 + 1, 1));
  // The glasshouse: three side windows with pillars between, following the slope of the roof and windscreen.
  const windows: [number, number][] = [[4, 12], [14, 21], [23, 32]];
  for (let y = 1; y <= 5; y++) {
    const [x1, x2] = CAR_ROWS[y];
    for (const [w1, w2] of windows) for (let x = Math.max(w1, x1 + 2); x <= Math.min(w2, x2 - 2); x++) rect(c, y === 1 ? 'C' : 'c', cx + x, cy + y, 1, 1);
  }
  rect(c, 'x', cx + 7, cy, 17, 1); // roof rails
  rect(c, 'N', cx + 22, cy + 7, 1, 9); // the sliding door seam
  rect(c, 'c', cx + 19, cy + 10, 2, 1); // its handle
  rect(c, 'x', cx + 1, cy + 14, 36, 1); // a side moulding
  rect(c, 'Y', cx + 35, cy + 8, 3, 2); // headlight
  rect(c, 'x', cx + 37, cy + 11, 1, 4); // grille
  rect(c, 'x', cx + 33, cy + 16, 5, 2); // bumper
  rect(c, 'B', cx, cy + 8, 2, 3); // tail light
  rect(c, 'k', cx + 31, cy + 6, 2, 2); // wing mirror

  // ── Wheels: two under the trailer, two under the car, each in its arch ──
  for (const x of [10, 19, cx + 9, cx + 29]) {
    disc(c, 'N', x, 27, 5);
    disc(c, 'k', x, 28, 4);
    disc(c, 'x', x, 28, 2);
    rect(c, 'z', x, 28, 1, 1);
  }
  if (lit) {
    c.globalAlpha = 0.45;
    for (let i = 0; i < 12; i++) rect(c, 'Y', TRUCK_W + i, cy + 8 - Math.floor(i / 3), 1, 3 + Math.floor(i / 2));
    c.globalAlpha = 1;
  }
}

// ── The map ──────────────────────────────────────────────────────────────────────────────

export const MAP_W = 160;
export const MAP_H = 100;

export type MapSprite = 'home' | 'park' | 'school' | 'square' | 'skatepark' | 'harbour';

/** A 16 × 16 picture of a stop, drawn with its top-left corner at (x, y). */
function drawStop(c: Ctx, sprite: MapSprite, x: number, y: number, locked: boolean): void {
  const px = (key: PaletteKey, dx: number, dy: number, w = 1, h = 1) => rect(c, locked ? (key === 'k' ? 'k' : 'X') : key, x + dx, y + dy, w, h);
  switch (sprite) {
    case 'home':
      px('k', 1, 6, 14, 10);
      px('7', 2, 7, 12, 8);
      for (let i = 0; i < 6; i++) { px('k', 0 + i, 5 - i, 16 - i * 2, 1); px('o', 1 + i, 6 - i, 14 - i * 2, 1); }
      px('3', 6, 10, 4, 5);
      px('Y', 3, 9, 2, 2);
      break;
    case 'park':
      px('2', 7, 9, 2, 6);
      for (const [dx, dy, r] of [[8, 6, 5], [4, 8, 3], [12, 8, 3]] as const) for (let yy = -r; yy <= r; yy++) for (let xx = -r; xx <= r; xx++) if (xx * xx + yy * yy <= r * r) px(yy < 0 ? 'l' : 'G', dx + xx, dy + yy);
      px('4', 1, 13, 5, 1);
      px('2', 1, 14, 1, 2);
      px('2', 5, 14, 1, 2);
      break;
    case 'school':
      px('k', 0, 4, 16, 12);
      px('B', 1, 5, 14, 10);
      for (const dx of [3, 7, 11]) px('Y', dx, 7, 2, 2);
      px('3', 6, 11, 4, 4);
      px('k', 7, 0, 1, 5);
      px('r', 8, 0, 4, 3);
      break;
    case 'square':
      px('k', 2, 9, 12, 5);
      px('c', 3, 10, 10, 3);
      px('2', 7, 5, 2, 5);
      px('e', 6, 3, 4, 2);
      px('E', 5, 2, 1, 2);
      px('E', 10, 2, 1, 2);
      px('k', 12, 0, 3, 8);
      px('8', 12, 1, 3, 3);
      break;
    case 'skatepark':
      px('k', 0, 6, 16, 10);
      for (let i = 0; i < 10; i++) px('x', 1 + i, 14 - i, 1, 1 + i);
      px('X', 1, 14, 12, 1);
      px('Y', 11, 3, 2, 2);
      px('t', 12, 5, 1, 3);
      px('k', 11, 8, 4, 1);
      break;
    case 'harbour':
      px('k', 0, 11, 16, 5);
      px('E', 1, 12, 14, 3);
      px('4', 3, 8, 10, 3);
      px('k', 3, 7, 10, 1);
      px('8', 5, 4, 5, 4);
      px('k', 7, 1, 1, 4);
      px('r', 8, 1, 3, 2);
      break;
  }
}


/** The ground under each stop, so the map reads at a glance: a park lawn with a pond, a school yard with fence, a paved square, a skatepark slab, a harbour pier, a gravel drive at home. */
function drawZone(c: Ctx, id: MapSprite, cx: number, cy: number, locked: boolean): void {
  const z = (key: PaletteKey, x: number, y: number, w: number, h: number) => rect(c, locked ? 'X' : key, cx + x, cy + y, w, h);
  switch (id) {
    case 'home':
      z('k', -17, -13, 34, 28);
      z('4', -16, -12, 32, 26);
      for (let i = 0; i < 40; i++) rect(c, i % 2 ? '5' : '3', cx - 16 + ((i * 7) % 31), cy - 12 + ((i * 11) % 25), 2, 1);
      break;
    case 'park':
      z('k', -19, -15, 38, 32);
      z('G', -18, -14, 36, 30);
      z('l', -16, -12, 32, 26);
      z('E', 6, 2, 11, 8);
      z('e', 8, 4, 4, 1);
      for (const [x, y] of [[-14, 6], [-10, 10], [-4, 11], [-15, -9]]) { z('B', x, y, 1, 1); z('Y', x + 1, y, 1, 1); }
      break;
    case 'school':
      z('k', -19, -14, 38, 31);
      z('x', -18, -13, 36, 29);
      z('X', -18, -13, 36, 1);
      for (let i = 0; i < 9; i++) z('k', -18 + i * 4, 15, 2, 1);
      z('8', -16, 10, 12, 1);
      z('8', -16, 6, 12, 1);
      break;
    case 'square':
      z('k', -19, -14, 38, 31);
      z('z', -18, -13, 36, 29);
      for (let i = 0; i < 9; i++) for (let j = 0; j < 7; j++) if ((i + j) % 2) z('X', -18 + i * 4, -13 + j * 4, 4, 4);
      break;
    case 'skatepark':
      z('k', -19, -14, 38, 31);
      z('X', -18, -13, 36, 29);
      z('z', -18, 12, 36, 2);
      z('Y', -14, 4, 8, 1);
      z('t', 2, 8, 12, 1);
      break;
    case 'harbour':
      z('k', -18, -2, 22, 14);
      for (let i = 0; i < 7; i++) z(i % 2 ? '4' : '3', -17 + i * 3, -1, 3, 12);
      z('1', -17, 11, 20, 1);
      break;
  }
}

export type MapPin = { id: MapSprite; x: number; y: number; locked: boolean };

/** Draw the city: grass, a harbour, roads, trees, a picture for every stop, and the route to the chosen place. */
export function drawMap(canvas: HTMLCanvasElement, pins: readonly MapPin[], routeTo: { x: number; y: number } | null, from: { x: number; y: number }): void {
  canvas.width = MAP_W;
  canvas.height = MAP_H;
  const c = canvas.getContext('2d');
  if (!c) return;
  const rand = seeded(5);
  rect(c, 'l', 0, 0, MAP_W, MAP_H);
  for (let i = 0; i < 380; i++) rect(c, rand() < 0.5 ? 'L' : 'G', rand() * MAP_W, rand() * MAP_H, 1, 1);
  // The sea at the bottom left, with a sandy edge and little waves.
  for (let x = 0; x < 74; x++) {
    const top = 76 + Math.round(Math.sin(x / 7) * 3);
    rect(c, '6', x, top - 2, 1, 2);
    rect(c, 'E', x, top, 1, MAP_H - top);
  }
  for (let i = 0; i < 40; i++) {
    const x = rand() * 72;
    const y = 82 + rand() * 16;
    rect(c, 'e', x, y, 3, 1);
  }
  for (const p of pins) drawZone(c, p.id, Math.round(p.x) + 8, Math.round(p.y) + 8, p.locked);
  const at = (p: { x: number; y: number }) => ({ x: Math.round(p.x), y: Math.round(p.y) });
  const road = (a: { x: number; y: number }, b: { x: number; y: number }) => {
    const A = at(a);
    const B = at(b);
    const n = Math.max(Math.abs(B.x - A.x), Math.abs(B.y - A.y));
    for (let i = 0; i <= n; i++) {
      const x = A.x + ((B.x - A.x) * i) / n;
      const y = A.y + ((B.y - A.y) * i) / n;
      rect(c, 'k', x - 2, y - 2, 5, 5);
    }
    for (let i = 0; i <= n; i++) {
      const x = A.x + ((B.x - A.x) * i) / n;
      const y = A.y + ((B.y - A.y) * i) / n;
      rect(c, '6', x - 1, y - 1, 3, 3);
      if (i % 6 < 3) rect(c, '7', x, y, 1, 1);
    }
  };
  const byId = (id: MapSprite) => pins.find((p) => p.id === id)!;
  const link = (a: MapSprite, b: MapSprite) => road({ x: byId(a).x + 8, y: byId(a).y + 12 }, { x: byId(b).x + 8, y: byId(b).y + 12 });
  link('home', 'park');
  link('park', 'school');
  link('school', 'square');
  link('park', 'skatepark');
  link('home', 'harbour');
  link('square', 'skatepark');
  // Trees in the gaps.
  for (const [x, y] of [[6, 8], [44, 6], [98, 10], [146, 8], [92, 48], [148, 60], [112, 86], [52, 26], [10, 28], [138, 30]]) {
    rect(c, '2', x, y + 5, 2, 3);
    disc(c, 'G', x + 1, y + 3, 4);
    disc(c, 'l', x, y + 2, 2);
  }
  if (routeTo) {
    const a = at({ x: from.x + 8, y: from.y + 8 });
    const b = at({ x: routeTo.x + 8, y: routeTo.y + 8 });
    const n = Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y));
    for (let i = 0; i <= n; i += 4) if (i > 18 && n - i > 18) rect(c, 'B', a.x + ((b.x - a.x) * i) / n - 1, a.y + ((b.y - a.y) * i) / n - 1, 3, 3);
  }
  // The route is drawn before the pictures, so it never runs over a stop.
  for (const p of pins) drawStop(c, p.id, Math.round(p.x), Math.round(p.y), p.locked);
}
