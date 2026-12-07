import type { ReactElement } from 'react';
import { PALETTE, type PaletteKey } from './palette';

/**
 * Small pixel-art icons for the game's interface (owner, 3 Dec 2026: the stars, coins and other icons were system
 * emoji; bring them into the pixel style of the story). Our own art as text grids in the story palette: one character is
 * one pixel, `.` is empty. Drawn as crisp SVG rectangles, so they scale without blur.
 */
const GRIDS = {
  star: [
    '....kk....',
    '...kYYk...',
    '..kY8Yyk..',
    'kkkY8YyYkk',
    'kY8YYYYyyk',
    '.kYYYYYyk.',
    '..kYYYyk..',
    '..kYykYyk.',
    '.kYyk.kyYk',
    '.kkk...kkk',
  ],
  coin: [
    '..kkkkkk..',
    '.kY8YYYYk.',
    'kY8yyyyYyk',
    'kYyYYYYyyk',
    'kYyY8kYyyk',
    'kYyYYkYyyk',
    'kYyYYYYyyk',
    'kYyyyyyyyk',
    '.kyyyyyyk.',
    '..kkkkkk..',
  ],
  cup: [
    '..........',
    '.kkkkkkk..',
    '.k888887k.',
    '.k8ooooskk',
    '.k8ooooskk',
    '.k8ooooskk',
    '.k8ooooskk',
    '..k88887k.',
    '...kkkkk..',
    '..kkkkkkk.',
  ],
  sun: [
    '....Y.....',
    '.Y..Y..Y..',
    '..kkkkk...',
    '.kYYYYYk..',
    'YkYYYYYkY.',
    '.kYYYYYk..',
    '..kkkkk...',
    '.Y..Y..Y..',
    '....Y.....',
    '..........',
  ],
  cloud: [
    '..........',
    '...kkk....',
    '..k888k...',
    '.k88888kkk',
    'k88888888k',
    'k88888888k',
    '.kkkkkkkk.',
    '..........',
    '..........',
    '..........',
  ],
  moon: [
    '...kkkk...',
    '..kYYYk...',
    '.kYYYk....',
    '.kYYk.....',
    '.kYYk.....',
    '.kYYYk....',
    '..kYYYkkk.',
    '...kYYYYk.',
    '....kkkk..',
    '..........',
  ],
  bulb: [
    '...kkkk...',
    '..kYYYYk..',
    '.kYY88YYk.',
    '.kY8YYYYk.',
    '.kYYYYYYk.',
    '..kYYYYk..',
    '..kYYYYk..',
    '...kXXk...',
    '...kXXk...',
    '....kk....',
  ],
  menu: [
    '..........',
    '.kkkkkkkk.',
    '.k888888k.',
    '.kkkkkkkk.',
    '..........',
    '.kkkkkkkk.',
    '.k888888k.',
    '.kkkkkkkk.',
    '..........',
    '..........',
  ],
  wrench: [
    '....kkk...',
    '...kXXXk..',
    '..kXXk.kk.',
    '..kXk.....',
    '...kXk....',
    '....kXk...',
    '.....kXk..',
    '......kXk.',
    '.......kk.',
    '..........',
  ],
  check: [
    '..........',
    '.......kk.',
    '......kLLk',
    '.....kLLk.',
    'kk..kLLk..',
    'kLkkLLk...',
    '.kLLLk....',
    '..kLk.....',
    '...k......',
    '..........',
  ],
  cross: [
    '..........',
    '.kk....kk.',
    'kBBk..kBBk',
    '.kBBkkBBk.',
    '..kBBBBk..',
    '..kBBBBk..',
    '.kBBkkBBk.',
    'kBBk..kBBk',
    '.kk....kk.',
    '..........',
  ],
  dot: [
    '..........',
    '..........',
    '...kkkk...',
    '..k8888k..',
    '..k8XX8k..',
    '..k8XX8k..',
    '..k8888k..',
    '...kkkk...',
    '..........',
    '..........',
  ],
  target: [
    '...kkkk...',
    '..kBBBBk..',
    '.kB8888Bk.',
    'kB88BB88Bk',
    'kB8BkkB8Bk',
    'kB8BkkB8Bk',
    'kB88BB88Bk',
    '.kB8888Bk.',
    '..kBBBBk..',
    '...kkkk...',
  ],
  lens: [
    '..kkkk....',
    '.k8ee8k...',
    'k8e88e8k..',
    'k8e88e8k..',
    'k8e88e8k..',
    '.k8ee8k...',
    '..kkkkk...',
    '.....kXk..',
    '......kXk.',
    '.......kk.',
  ],
} as const satisfies Record<string, readonly string[]>;

export type PixelIconName = keyof typeof GRIDS;

/** A pixel icon at `size` px (it is a 10 x 10 grid). */
export function PixelIcon({ name, size = 20, className }: { name: PixelIconName; size?: number; className?: string }) {
  const grid = GRIDS[name];
  const rects: ReactElement[] = [];
  grid.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const ch = row[x];
      if (ch === '.' || !(ch in PALETTE)) {
        x++;
        continue;
      }
      let end = x;
      while (end + 1 < row.length && row[end + 1] === ch) end++;
      rects.push(<rect key={`${x}-${y}`} x={x} y={y} width={end - x + 1} height={1} fill={PALETTE[ch as PaletteKey]} />);
      x = end + 1;
    }
  });
  return (
    <svg className={className ?? 'px-icon'} width={size} height={size} viewBox="0 0 10 10" shapeRendering="crispEdges" aria-hidden="true" focusable="false">
      {rects}
    </svg>
  );
}
