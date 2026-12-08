import { describe, expect, it } from 'vitest';
import { CARD_W, cardHeight, cardSpots, fitView, MAX_SCALE, MIN_SCALE, PAGE_SIZE, pageQuery, startQuery, zoomAt } from './DatabaseBrowser';
import { TRUCK_OBJECTS } from '../sql-core/truck/objects';
import { INTERACTABLE_BOXES, TOUR_STOPS } from '../game/truck/world';

describe('database browser', () => {
  it('pages through a table by hand', () => {
    expect(pageQuery('sales', 0)).toBe(`SELECT * FROM sales LIMIT ${PAGE_SIZE} OFFSET 0;`);
    expect(pageQuery('sales', 3)).toBe(`SELECT * FROM sales LIMIT ${PAGE_SIZE} OFFSET ${PAGE_SIZE * 3};`);
    expect(startQuery('menu_items')).toContain('FROM menu_items');
  });
  it('lays the cards out on a grid that never overlaps, rows as tall as their tallest card', () => {
    const heights = [cardHeight(8), cardHeight(3), cardHeight(5), cardHeight(8), cardHeight(5), cardHeight(5), cardHeight(7)];
    const spots = cardSpots(heights);
    expect(spots).toHaveLength(heights.length);
    for (let a = 0; a < spots.length; a++) {
      for (let b = a + 1; b < spots.length; b++) {
        const apart = spots[a].x + CARD_W <= spots[b].x || spots[b].x + CARD_W <= spots[a].x || spots[a].y + heights[a] <= spots[b].y || spots[b].y + heights[b] <= spots[a].y;
        expect(apart, `${a} and ${b}`).toBe(true);
      }
    }
  });
  it('zooms around the pointer and stays within the zoom limits', () => {
    const v = { x: 40, y: 30, scale: 1 };
    const z = zoomAt(v, 2, 200, 100);
    // The board point under the pointer stays under it.
    expect((200 - z.x) / z.scale).toBeCloseTo((200 - v.x) / v.scale);
    expect((100 - z.y) / z.scale).toBeCloseTo((100 - v.y) / v.scale);
    expect(zoomAt(v, 100, 0, 0).scale).toBe(MAX_SCALE);
    expect(zoomAt(v, 0.001, 0, 0).scale).toBe(MIN_SCALE);
  });
  it('fits a board that is bigger than the box, and shows a small one at life size', () => {
    const big = fitView(1000, 800, 600, 400);
    expect(big.scale).toBeLessThan(1);
    expect(1000 * big.scale).toBeLessThanOrEqual(600);
    expect(800 * big.scale).toBeLessThanOrEqual(400);
    expect(fitView(200, 100, 600, 400).scale).toBe(1);
  });
  it('the computer is a real object in the truck: aimable and on the tour', () => {
    expect(TRUCK_OBJECTS).toContain('database');
    expect(INTERACTABLE_BOXES.some((b) => b.id === 'database')).toBe(true);
    expect(TOUR_STOPS.some((s) => s.object === 'database')).toBe(true);
  });
});
