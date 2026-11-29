import { PALETTE, type PaletteKey } from './palette';

/**
 * The story's pixel-art backdrops (9.16): our own art, drawn from rectangles on a 160×90 canvas and scaled up
 * with sharp pixels. The office at night (the phone call) and the next morning (the resignation).
 */
export const SCENE_W = 160;
export const SCENE_H = 90;

export type PixelScene = 'office-night' | 'office-morning';

type Fill = (key: PaletteKey, x: number, y: number, w: number, h: number) => void;

/** A small seeded random, so the city's lit windows are the same every time. */
function seeded(seed: number) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}

function office(f: Fill, morning: boolean) {
  // Wall and the big window with the city behind it.
  f(morning ? '6' : 'N', 0, 0, SCENE_W, 62);
  f(morning ? 'C' : 'n', 14, 6, 92, 44);
  if (!morning) {
    // A moon and a few stars.
    // A round moon, with a darker crescent cut.
    f('z', 89, 9, 6, 8);
    f('z', 88, 10, 8, 6);
    f('X', 92, 11, 2, 2);
    for (const [x, y] of [[22, 9], [40, 13], [60, 8], [75, 16], [100, 12]]) f('Y', x, y, 1, 1);
  } else {
    f('Y', 84, 12, 10, 10);
    f('8', 86, 14, 6, 6);
  }
  // City blocks with windows (lit at night).
  const rand = seeded(morning ? 7 : 3);
  const blocks: [number, number, number][] = [[14, 30, 14], [28, 22, 12], [40, 34, 16], [56, 18, 10], [66, 28, 14], [80, 24, 12], [92, 32, 14]];
  for (const [x, top, w] of blocks) {
    f(morning ? 'c' : 'k', x, top, w, 50 - top);
    for (let wy = top + 3; wy < 48; wy += 4) {
      for (let wx = x + 2; wx < x + w - 2; wx += 3) {
        const lit = rand() < (morning ? 0.15 : 0.45);
        if (lit) f(morning ? 'C' : 'Y', wx, wy, 1, 2);
        else if (morning) f('N', wx, wy, 1, 2);
      }
    }
  }
  // Window frame and the blinds' cord.
  f('x', 12, 4, 96, 2);
  f('x', 12, 50, 96, 2);
  f('x', 12, 4, 2, 48);
  f('x', 106, 4, 2, 48);
  f('x', 58, 4, 2, 48);
  for (let x = 14; x < 106; x += 2) f(morning ? 'z' : 'X', x, 6, 1, 3);
  // A wall clock and a pin board with sticky notes.
  f('k', 122, 7, 12, 14);
  f('k', 121, 8, 14, 12);
  f('8', 123, 8, 10, 12);
  f('8', 122, 9, 12, 10);
  f('k', 127, 10, 1, 5);
  f(morning ? 'k' : 'o', 127, 14, 4, 1);
  f('4', 116, 26, 30, 20);
  f('3', 116, 45, 30, 1);
  for (const [x, y, k] of [[119, 29, 'Y'], [127, 28, 'p'], [136, 31, 'C'], [121, 37, 'L'], [131, 38, 'Y']] as [number, number, PaletteKey][]) f(k, x, y, 6, 5);
  // Floor (grey carpet).
  f(morning ? 'X' : 'x', 0, 62, SCENE_W, 28);
  for (let x = 0; x < SCENE_W; x += 8) f(morning ? 'z' : 'X', x, 70 + ((x / 8) % 2) * 6, 3, 1);
  // The desk.
  f('2', 18, 60, 104, 4);
  f('1', 18, 64, 104, 2);
  f('1', 22, 66, 4, 22);
  f('1', 114, 66, 4, 22);
  // Monitor: a big grey spreadsheet, glowing at night.
  f('k', 44, 30, 40, 26);
  f(morning ? 'z' : 'e', 46, 32, 36, 22);
  for (let y = 35; y < 54; y += 3) f(morning ? 'X' : 'E', 46, y, 36, 1);
  for (let x = 54; x < 82; x += 9) f(morning ? 'X' : 'E', x, 32, 1, 22);
  f(morning ? 'x' : 'E', 46, 32, 36, 3);
  f('k', 62, 56, 4, 4);
  f('k', 56, 59, 16, 1);
  // Keyboard, mug, papers, a desk lamp.
  f('X', 50, 58, 26, 2);
  f('8', 90, 54, 6, 6);
  f('8', 96, 55, 2, 3);
  f('3', 91, 55, 4, 1);
  f('8', 24, 56, 14, 4);
  f('7', 26, 54, 14, 2);
  f('k', 104, 40, 2, 20);
  f('k', 100, 58, 10, 2);
  f('y', 98, 36, 12, 6);
  if (!morning) f('Y', 96, 42, 16, 2);
  // A plant in the corner.
  f('3', 140, 70, 10, 12);
  f('2', 140, 70, 10, 2);
  for (const [x, y, w, h] of [[138, 58, 6, 12], [143, 52, 5, 18], [147, 60, 6, 10]]) f('G', x, y, w, h);
  f('l', 144, 54, 2, 10);
  if (morning) {
    // The resignation: a cardboard box with your things, and the letter on the desk.
    f('5', 76, 52, 14, 8);
    f('4', 76, 52, 14, 2);
    f('t', 79, 48, 4, 4);
    f('G', 84, 46, 4, 6);
    f('8', 30, 55, 10, 5);
    f('o', 34, 57, 2, 2);
  }
}

/** Draw a scene into a canvas (sized to the scene's pixels; CSS scales it up). */
export function drawScene(canvas: HTMLCanvasElement, scene: PixelScene): void {
  canvas.width = SCENE_W;
  canvas.height = SCENE_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const f: Fill = (key, x, y, w, h) => {
    ctx.fillStyle = PALETTE[key];
    ctx.fillRect(x, y, w, h);
  };
  office(f, scene === 'office-morning');
}
