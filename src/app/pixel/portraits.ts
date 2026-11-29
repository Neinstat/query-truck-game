import { paintGrid, type PaletteKey } from './palette';

/**
 * The story's 64×64 dialogue portraits (9.16): our own pixel art, drawn from simple shapes the way v1's
 * portraits were. Each portrait is a text grid first (testable without a canvas), then a data URL.
 * The figures match their 3D models: the player's teal jacket, Grandpa's mustard cardigan, The Manager's suit.
 */

export const SIZE = 64;
type Cell = PaletteKey | '.';
type Layer = Cell[][];

const blank = (): Layer => Array.from({ length: SIZE }, () => Array<Cell>(SIZE).fill('.'));

function ellipse(layer: Layer, cx: number, cy: number, rx: number, ry: number, key: PaletteKey, keep = (_x: number, _y: number) => true) {
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const dx = (x + 0.5 - cx) / rx;
      const dy = (y + 0.5 - cy) / ry;
      if (dx * dx + dy * dy <= 1 && keep(x, y)) layer[y][x] = key;
    }
  }
}

function rect(layer: Layer, x: number, y: number, w: number, h: number, key: PaletteKey) {
  for (let yy = Math.max(0, y); yy < Math.min(SIZE, y + h); yy++) for (let xx = Math.max(0, x); xx < Math.min(SIZE, x + w); xx++) layer[yy][xx] = key;
}

function ring(layer: Layer, cx: number, cy: number, r: number, key: PaletteKey) {
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
      if (d <= r && d > r - 1.2) layer[y][x] = key;
    }
  }
}

/** Dark outline around the figure: every empty pixel touching it. */
function outline(layer: Layer) {
  const edge: [number, number][] = [];
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      if (layer[y][x] !== '.') continue;
      const near = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => {
        const v = layer[y + dy]?.[x + dx];
        return v !== undefined && v !== '.' && v !== 'k';
      });
      if (near) edge.push([x, y]);
    }
  }
  for (const [x, y] of edge) layer[y][x] = 'k';
}

/** A plain wall with two stripes behind the figure, in the speaker's own colours. */
function background(wall: PaletteKey, stripe: PaletteKey, floor: PaletteKey): Layer {
  const out = blank();
  rect(out, 0, 0, SIZE, SIZE, wall);
  for (const x of [6, 50]) rect(out, x, 0, 3, 52, stripe);
  rect(out, 0, 52, SIZE, 12, floor);
  return out;
}

function finish(fig: Layer, bg: Layer): string[] {
  outline(fig);
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) if (fig[y][x] !== '.') bg[y][x] = fig[y][x];
  return bg.map((row) => row.join(''));
}

/** Eyes: two dark pixels with a highlight, and brows. */
function eyes(fig: Layer, brow: PaletteKey, y = 32) {
  rect(fig, 25, y, 2, 3, 'k');
  rect(fig, 37, y, 2, 3, 'k');
  rect(fig, 25, y, 1, 1, '8');
  rect(fig, 37, y, 1, 1, '8');
  rect(fig, 23, y - 4, 5, 1, brow);
  rect(fig, 36, y - 4, 5, 1, brow);
}

function glasses(fig: Layer, frame: PaletteKey) {
  ring(fig, 25.5, 33.5, 5, frame);
  ring(fig, 38.5, 33.5, 5, frame);
  rect(fig, 30, 33, 4, 1, frame);
  rect(fig, 22, 31, 1, 1, '8');
  rect(fig, 35, 31, 1, 1, '8');
}

/** Head shape: ears, then the face, shaded on the right. */
function face(fig: Layer, light: PaletteKey, dark: PaletteKey) {
  ellipse(fig, 17.5, 35, 3, 4, light);
  ellipse(fig, 46.5, 35, 3, 4, dark);
  ellipse(fig, 32, 34, 14, 15, light);
  ellipse(fig, 32, 34, 14, 15, dark, (x, y) => x >= 41 && y >= 28);
  rect(fig, 31, 37, 2, 2, dark);
}

/** The player: short dark hair, a teal jacket open over a white shirt (just left the office). */
export function playerPortraitGrid(): string[] {
  const fig = blank();
  // Jacket shoulders and the white shirt with a loosened collar.
  ellipse(fig, 32, 66, 29, 18, 't');
  ellipse(fig, 32, 66, 29, 18, 'T', (x) => x >= 49);
  rect(fig, 25, 50, 14, 14, '8');
  rect(fig, 34, 50, 5, 14, '7');
  for (let i = 0; i < 7; i++) {
    rect(fig, 22 + i, 49 + i, 3, 1, 'T');
    rect(fig, 39 - i, 49 + i, 3, 1, 'T');
  }
  // Neck.
  rect(fig, 27, 42, 10, 9, 'd');
  rect(fig, 34, 42, 3, 9, 'D');
  face(fig, 'd', 'D');
  // Short hair, a little messy on top.
  ellipse(fig, 32, 24, 16, 10, 'n', (_x, y) => y <= 26);
  rect(fig, 17, 24, 4, 9, 'n');
  rect(fig, 43, 24, 4, 9, 'n');
  for (const [x, y] of [[22, 14], [28, 13], [35, 13], [40, 15]]) rect(fig, x, y, 3, 2, 'n');
  for (const [x, y] of [[24, 17], [33, 16]]) rect(fig, x, y, 4, 1, 'N');
  eyes(fig, 'n');
  // A small, tired smile.
  rect(fig, 29, 43, 6, 1, 'D');
  rect(fig, 35, 42, 1, 1, 'D');
  return finish(fig, background('C', 'c', 'N'));
}

/** Grandpa: bald on top with white hair at the sides, round glasses, a big white moustache, a mustard cardigan. */
export function grandpaPortraitGrid(): string[] {
  const fig = blank();
  // Cardigan with buttons over a cream shirt.
  ellipse(fig, 32, 66, 28, 18, 'y');
  ellipse(fig, 32, 66, 28, 18, 'O', (x) => x >= 48);
  rect(fig, 27, 50, 10, 14, '7');
  rect(fig, 31, 52, 2, 12, 'O');
  for (const y of [55, 60]) rect(fig, 34, y, 2, 2, '3');
  rect(fig, 27, 42, 10, 9, 'd');
  rect(fig, 34, 42, 3, 9, 'D');
  face(fig, 'd', 'D');
  // White hair at the sides only; a shiny bald top.
  ellipse(fig, 18.5, 28, 4, 7, 'w');
  ellipse(fig, 45.5, 28, 4, 7, 'z');
  rect(fig, 26, 21, 5, 1, '5');
  // Bushy white brows, eyes, glasses.
  eyes(fig, 'w');
  rect(fig, 22, 27, 7, 2, 'w');
  rect(fig, 35, 27, 7, 2, 'z');
  glasses(fig, '2');
  // A big moustache and a grin under it.
  ellipse(fig, 32, 41.5, 9, 3, 'w');
  ellipse(fig, 32, 41.5, 9, 3, 'z', (x) => x >= 35);
  rect(fig, 29, 45, 6, 1, 'b');
  // Laugh lines and rosy cheeks.
  rect(fig, 20, 39, 3, 2, 'p');
  rect(fig, 41, 39, 3, 2, 'B');
  return finish(fig, background('6', '5', '3'));
}

/** The Manager: neat combed hair, square glasses, a dark suit, a white shirt and a red tie. Not smiling. */
export function managerPortraitGrid(): string[] {
  const fig = blank();
  // Suit shoulders, white shirt, red tie.
  ellipse(fig, 32, 66, 30, 18, 'n');
  ellipse(fig, 32, 66, 30, 18, 'k', (x) => x >= 50);
  rect(fig, 26, 49, 12, 15, '8');
  for (let i = 0; i < 8; i++) {
    rect(fig, 22 + i, 48 + i, 3, 1, 'N');
    rect(fig, 39 - i, 48 + i, 3, 1, 'N');
  }
  rect(fig, 30, 50, 4, 3, 'r');
  rect(fig, 30, 53, 4, 11, 'o');
  rect(fig, 33, 53, 1, 11, 'r');
  rect(fig, 27, 42, 10, 8, 'S');
  rect(fig, 34, 42, 3, 8, '3');
  face(fig, 'S', '3');
  // Hair combed hard to one side.
  ellipse(fig, 32, 24, 16, 10, 'N', (_x, y) => y <= 25);
  rect(fig, 17, 23, 4, 8, 'N');
  rect(fig, 43, 23, 4, 8, 'N');
  for (let x = 22; x < 44; x += 5) rect(fig, x, 17, 3, 1, 'c');
  rect(fig, 20, 21, 10, 2, 'N');
  eyes(fig, 'n', 33);
  // Square glasses: two boxes and a bridge.
  for (const x0 of [21, 34]) {
    rect(fig, x0, 30, 9, 1, 'k');
    rect(fig, x0, 37, 9, 1, 'k');
    rect(fig, x0, 30, 1, 8, 'k');
    rect(fig, x0 + 8, 30, 1, 8, 'k');
  }
  rect(fig, 30, 32, 4, 1, 'k');
  // A flat, stern mouth.
  rect(fig, 28, 44, 8, 1, 'r');
  return finish(fig, background('c', 'N', 'n'));
}

export type Who = 'you' | 'grandpa' | 'manager';

export const PORTRAIT_GRIDS: Record<Who, () => string[]> = {
  you: playerPortraitGrid,
  grandpa: grandpaPortraitGrid,
  manager: managerPortraitGrid,
};

const cache = new Map<Who, string>();

/** A speaker's portrait as a data URL (drawn once). Empty if the browser cannot draw. */
export function portraitUrl(who: Who): string {
  const hit = cache.get(who);
  if (hit !== undefined) return hit;
  let url = '';
  try {
    const canvas = document.createElement('canvas');
    canvas.width = SIZE;
    canvas.height = SIZE;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      paintGrid(ctx, PORTRAIT_GRIDS[who]());
      url = canvas.toDataURL();
    }
  } catch {
    url = '';
  }
  cache.set(who, url);
  return url;
}
