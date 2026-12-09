import type { ReactElement } from 'react';
import type { ShopSlot } from '../../sql-core/truck/shop';
import { PALETTE, type PaletteKey } from './palette';

/**
 * Pictures for the truck shop (owner, 7 Dec 2026: show an example picture of every item). One pixel-art picture per kind of
 * item, 12 x 12, drawn with four stand-in colours: M main, D dark, L light, A accent. The tier of the item (worn, clean, good,
 * top) or its own colour fills them in, so a rusty sink and a steel one are different pictures of the same thing.
 */
const GLYPHS: Record<ShopSlot, readonly string[]> = {
  floor: ['............', '............', '...kkkkkkk..', '..kMMLMMDMk.', '.kMMLMMDMMDk', 'kMMMDMMMLMMk', 'kkkkkkkkkkkk', 'kDDDDDDDDDDk', '.kkkkkkkkkk.', '............', '............', '............'],
  walls: ['............', '.kkkkkkkkkk.', '.kMMMDMMMDMk', '.kDDDDDDDDDk', '.kMDMMMDMMMk', '.kDDDDDDDDDk', '.kMMMDMMMDMk', '.kDDDDDDDDDk', '.kMDMMMDMMMk', '.kkkkkkkkkk.', '............', '............'],
  wallPaint: ['............', '..kkkkkkkk..', '.kMMMMMMMMk.', '.kMMLLLMMMk.', '..kkkkkkkk..', '....kAAk....', '....kAAk....', '....kAAk....', '....kkkk....', '............', '............', '............'],
  lights: ['.....kk.....', '.....kk.....', '....kkkk....', '...kMMMMk...', '..kMMLMMMk..', '.kMMMMMMMMk.', '.kkkkkkkkkk.', '....kYYk....', '...kY88Yk...', '...kYYYYk...', '....kkkk....', '............'],
  counters: ['............', '............', '.kkkkkkkkkk.', 'kLLLLLLLLLLk', 'kMMMMMMMMMMk', 'kkkkkkkkkkkk', '.kDDDDDDDDk.', '.kDDAADDDDk.', '.kDDDDDDDDk.', '.kDDDDDDDDk.', '.kkkkkkkkkk.', '............'],
  counterTone: ['............', '............', '.kkkkkkkkkk.', 'kLLLLLLLLLLk', 'kMMMMMMMMMMk', 'kkkkkkkkkkkk', '.kDDDDDDDDk.', '.kDDAADDDDk.', '.kDDDDDDDDk.', '.kDDDDDDDDk.', '.kkkkkkkkkk.', '............'],
  furniture: ['............', '...kMMMMk...', '...kMLLMk...', '...kMMMMk...', '...kMMMMk...', '.kkkkkkkkkk.', '.kMMMMMMMMk.', '.kkkkkkkkkk.', '..kDk..kDk..', '..kDk..kDk..', '..kkk..kkk..', '............'],
  rug: ['............', '............', '............', '.kkkkkkkkkk.', 'kMMMMMMMMMMk', 'kMAAAAAAAAMk', 'kMADDLLDDAMk', 'kMAAAAAAAAMk', 'kMMMMMMMMMMk', '.kkkkkkkkkk.', '............', '............'],
  sink: ['............', '.....kkkk...', '.....kLLk...', '.....kk.k...', 'kkkkkkkkkkkk', 'kMMMMMMMMMMk', 'kMDDDDDDDDMk', 'kMDDDDDDDDMk', '.kMMMMMMMMk.', '..kkkkkkkk..', '............', '............'],
  fryer: ['............', '..kkkkkkkk..', '.kLLLLLLLLk.', 'kkMMMMMMMMkk', 'k.kMMMMMMk.k', '..kMMMDDMMk.', '..kMMMMMMMk.', '..kkkkkkkkk.', '....A.AA.A..', '............', '............', '............'],
  cabinets: ['............', '.kkkkkkkkkk.', '.kMMMMMMMMk.', '.kMLLMMLLMk.', '.kMLLMMLLMk.', '.kMMMAAMMMk.', '.kMLLMMLLMk.', '.kMLLMMLLMk.', '.kMMMMMMMMk.', '.kkkkkkkkkk.', '............', '............'],
  storage: ['..kkkkkkkk..', '.kMMMMMMMMk.', '.kMLLLLLMMk.', '.kMAMMMMMMk.', '.kkkkkkkkkk.', '.kMMMMMMMMk.', '.kMLLLLLMMk.', '.kMAMMMMMMk.', '.kMMMMMMMMk.', '.kkkkkkkkkk.', '............', '............'],
  till: ['............', '..kkkkkkkk..', '.kDDDDDDDDk.', '.kDLLLLLLDk.', '.kDLAAAALDk.', '.kDLLLLLLDk.', '.kDDDDDDDDk.', '.kkkkkkkkkk.', '...kMMMMk...', '..kMMMMMMk..', '..kkkkkkkk..', '............'],
  board: ['.kkkkkkkkkk.', '.kDDDDDDDDk.', '.kDLLLADDDk.', '.kDDDDDDDDk.', '.kDLLLLDLDk.', '.kDDDDDDDDk.', '.kDLLADDDDk.', '.kDDDDDDDDk.', '.kkkkkkkkkk.', '..k......k..', '..k......k..', '............'],
  machine: ['............', '..kkkkkkkk..', '.kMMMMMMMMk.', '.kMLLMMLLMk.', '.kMMMMMMMMk.', '.kMMkAAkMMk.', '.kMMk..kMMk.', '.kMMk88kMMk.', '.kMMkkkkMMk.', '.kkkkkkkkkk.', '............', '............'],
  grinder: ['...kkkkkk...', '..kLLLLLLk..', '..kLYYYYLk..', '...kLYYLk...', '....kkkk....', '...kMMMMk...', '...kMLLMk...', '...kMMMMk...', '..kMMAAMMk..', '..kMMMMMMk..', '.kkkkkkkkkk.', '............'],
  bodywork: ['............', '.kkkkkkkkkk.', '.kMMMMMMMMk.', '.kMkkkkkkMk.', '.kMkLLLLkMk.', '.kMkkkkkkMk.', '.kMMMMMMMDk.', '.kDDDDDDDDk.', '.kkkkkkkkkk.', '..kXk..kXk..', '..kkk..kkk..', '............'],
  paint: ['............', '..kkkkkkkk..', '.kLLLLLLLLk.', '.kMMMMMMMMk.', '..kMMMMMMk..', '..kMMLLMMk..', '..kMMMMMMk..', '..kMMMMMMk..', '..kkkkkkkk..', '............', '............', '............'],
  yardLights: ['.....kkkk...', '....kLLLLk..', '....kLYYLk..', '....kLYYLk..', '....kkkkkk..', '.....kDk....', '.....kDk....', '.....kDk....', '.....kDk....', '....kDDDk...', '...kkkkkkk..', '............'],
  awning: ['............', '.kkkkkkkkkk.', '.kMwMwMwMwk.', '.kMwMwMwMwk.', '.kMwMwMwMwk.', '.kkkkkkkkkk.', '.kMMkwwkMMk.', '..kk.kk.kk..', '............', '............', '............', '............'],
};

/** What the four stand-in colours become for each tier of an item that has no colour of its own (0 worn … 3 polished). */
const TIER_THEME: Record<number, { M: PaletteKey; D: PaletteKey; L: PaletteKey; A: PaletteKey }> = {
  0: { M: '3', D: '2', L: '4', A: 'o' },
  1: { M: 'c', D: 'N', L: 'C', A: 'Y' },
  2: { M: 'Y', D: 'y', L: '8', A: 'T' },
  3: { M: 'w', D: 'X', L: '8', A: 'Y' },
};

const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
/** Mix a #rrggbb colour with black (amount < 0) or white (amount > 0). */
export function shade(hex: string, amount: number): string {
  const n = parseInt(hex.slice(1), 16);
  const to = amount < 0 ? 0 : 255;
  const k = Math.abs(amount);
  const mix = (c: number) => clamp(c + (to - c) * k);
  return `#${[(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => mix(c).toString(16).padStart(2, '0')).join('')}`;
}

/** The picture of a shop item: its kind, and either its tier (0 worn up to 3 top) or its own colour (#rrggbb). */
export function ShopIcon({ slot, tier = 1, colour, size = 64 }: { slot: ShopSlot; tier?: number; colour?: string; size?: number }): ReactElement {
  const theme = TIER_THEME[Math.max(0, Math.min(3, tier))];
  const own = colour ? { M: colour, D: shade(colour, -0.28), L: shade(colour, 0.4), A: PALETTE.Y } : null;
  const fill = (ch: string): string | null => {
    if (ch === '.') return null;
    if (ch === 'M' || ch === 'D' || ch === 'L' || ch === 'A') return own ? own[ch] : PALETTE[theme[ch]];
    return ch in PALETTE ? PALETTE[ch as PaletteKey] : null;
  };
  const rects: ReactElement[] = [];
  GLYPHS[slot].forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const colour = fill(row[x]);
      if (colour) rects.push(<rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill={colour} />);
    }
  });
  return (
    <svg className="px-icon shop-icon" width={size} height={size} viewBox="0 0 12 12" shapeRendering="crispEdges" aria-hidden="true" focusable="false">
      {rects}
    </svg>
  );
}

export const SHOP_GLYPH_SLOTS = Object.keys(GLYPHS) as ShopSlot[];
export const glyphRows = (slot: ShopSlot): readonly string[] => GLYPHS[slot];
