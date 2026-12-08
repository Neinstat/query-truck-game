import { describe, expect, it } from 'vitest';
import { SHOP_SLOTS } from '../../sql-core/truck/shop';
import { glyphRows, shade, SHOP_GLYPH_SLOTS } from './shopIcons';
import { PALETTE } from './palette';

describe('the shop pictures', () => {
  it('has a 12 x 12 picture for every kind of item, using only known colours', () => {
    expect([...SHOP_GLYPH_SLOTS].sort()).toEqual([...SHOP_SLOTS].sort());
    for (const slot of SHOP_SLOTS) {
      const rows = glyphRows(slot);
      expect(rows.length, slot).toBe(12);
      for (const row of rows) {
        expect(row.length, `${slot}: ${row}`).toBe(12);
        for (const ch of row) expect(ch === '.' || 'MDLA'.includes(ch) || ch in PALETTE, `${slot}: ${ch}`).toBe(true);
      }
    }
  });
  it('shades a colour towards black and white', () => {
    expect(shade('#808080', -1)).toBe('#000000');
    expect(shade('#808080', 1)).toBe('#ffffff');
  });
});
