import { describe, expect, it } from 'vitest';
import { newDay, serveOrder, missOrder } from './day';
import { conceptStats } from './lessonStats';

const A = 'price-under:3';

describe('what the journal knows about each lesson', () => {
  it('counts the orders received and those answered perfectly, per concept', () => {
    let day = newDay('2026-11-02', [A]);
    day = serveOrder(day, { orderId: A, at: 620, tip: 0, stars: 3, secs: 30, left: 0.8 });
    let other = newDay('2026-11-03', [A]);
    other = serveOrder(other, { orderId: A, at: 620, tip: 0, stars: 1, secs: 50, left: 0.5 });
    const stats = conceptStats([day, other]);
    const concepts = Object.keys(stats);
    expect(concepts.length).toBe(1);
    expect(stats[concepts[0] as keyof typeof stats]).toEqual({ seen: 2, served: 2, missed: 0, perfect: 1 });
  });
  it('a customer who gave up counts as received too, and nothing is counted before it is met', () => {
    const day = missOrder(newDay('2026-11-02', [A]), A);
    expect(Object.values(conceptStats([day])).map((s) => s?.seen)).toEqual([1]);
    expect(conceptStats([newDay('2026-11-02', [A])])).toEqual({});
  });
});
