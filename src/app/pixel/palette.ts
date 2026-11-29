/**
 * The story's pixel-art palette (9.16, owner's request: "pixelated, like before"). It is v1's warm autumn
 * palette (our own, no third-party licence) with a few extra colours for the new cast. Pixel art is written
 * as text grids: one character = one pixel, `.` = transparent.
 */
export const PALETTE = {
  // Outline / darkest.
  k: '#2b1d19',
  // Wood, dark → light.
  '1': '#4a2c22',
  '2': '#6e4430',
  '3': '#93603d',
  '4': '#b98154',
  '5': '#d7a571',
  '6': '#ecc995',
  // Cream.
  '7': '#f6e7c8',
  '8': '#fff6e3',
  // Rust, orange, mustard.
  r: '#7c3424',
  o: '#b1532f',
  O: '#d9783d',
  y: '#eda552',
  Y: '#f5cd78',
  // Olive greens.
  g: '#2f3b25',
  G: '#4c5e2f',
  l: '#75853d',
  L: '#a2ad5c',
  // Berry.
  b: '#6b2b36',
  B: '#a5494f',
  p: '#d98c7f',
  // Skin: light, and a deeper brown (the player's family).
  s: '#f2c9a2',
  S: '#d39c74',
  d: '#a86b4a',
  D: '#80503a',
  // Slate / sky.
  n: '#2c3640',
  N: '#4c6170',
  c: '#86a6ac',
  C: '#cfe0d8',
  // Teal (the player's jacket, the truck).
  t: '#2b9c8e',
  T: '#1c6b63',
  // Warm stone / grey and white hair.
  x: '#6f6a66',
  X: '#a59e94',
  z: '#d8d0c4',
  w: '#f4f1ea',
  // Screen glow.
  e: '#9fd8ff',
  E: '#5d9fd1',
} as const;

export type PaletteKey = keyof typeof PALETTE;

export function isPaletteKey(ch: string): ch is PaletteKey {
  return Object.prototype.hasOwnProperty.call(PALETTE, ch);
}

/** Draws a text grid at (x, y). */
export function paintGrid(ctx: CanvasRenderingContext2D, grid: readonly string[], x = 0, y = 0): void {
  grid.forEach((row, gy) => {
    for (let gx = 0; gx < row.length; gx++) {
      const ch = row[gx];
      if (!isPaletteKey(ch)) continue;
      ctx.fillStyle = PALETTE[ch];
      ctx.fillRect(x + gx, y + gy, 1, 1);
    }
  });
}
