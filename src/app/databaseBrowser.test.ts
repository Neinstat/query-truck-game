import { describe, expect, it } from 'vitest';
import { STATIONS } from '../sql-core/stations';
import { nodeSpot, PAGE_SIZE, pageQuery, startQuery } from './DatabaseBrowser';
import { TRUCK_OBJECTS } from '../sql-core/truck/objects';
import { INTERACTABLE_BOXES, TOUR_STOPS } from '../game/truck/world';

describe('database browser', () => {
  it('pages through a table by hand', () => {
    expect(pageQuery('sales', 0)).toBe(`SELECT * FROM sales LIMIT ${PAGE_SIZE} OFFSET 0;`);
    expect(pageQuery('sales', 3)).toBe(`SELECT * FROM sales LIMIT ${PAGE_SIZE} OFFSET ${PAGE_SIZE * 3};`);
    expect(startQuery('menu_items')).toContain('FROM menu_items');
  });
  it('puts every table on its own spot around the food truck, inside the picture', () => {
    const n = Object.values(STATIONS).flatMap((s) => s.tables).length;
    const spots = Array.from({ length: n }, (_, i) => nodeSpot(i, n));
    for (const s of spots) {
      expect(s.x).toBeGreaterThan(5);
      expect(s.x).toBeLessThan(95);
      expect(s.y).toBeGreaterThan(5);
      expect(s.y).toBeLessThan(95);
    }
    expect(new Set(spots.map((s) => `${s.x.toFixed(1)},${s.y.toFixed(1)}`)).size).toBe(n);
  });
  it('the computer is a real object in the truck: aimable and on the tour', () => {
    expect(TRUCK_OBJECTS).toContain('database');
    expect(INTERACTABLE_BOXES.some((b) => b.id === 'database')).toBe(true);
    expect(TOUR_STOPS.some((s) => s.object === 'database')).toBe(true);
  });
});
