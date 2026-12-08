import { describe, expect, it } from 'vitest';
import { arrivalTime, CLOSING, OPENING } from './day';
import { DEFAULT_PACE, PACE_RULES, PACES, parsePace } from './pace';
import { nextDay } from './repetition';

describe('the pace of the days', () => {
  it('goes from relaxed to busy: more customers, sooner, and less patient', () => {
    const [easy, normal, hard] = PACES.map((p) => PACE_RULES[p]);
    expect(easy.orders).toBeLessThan(normal.orders);
    expect(normal.orders).toBeLessThan(hard.orders);
    expect(easy.patience).toBeGreaterThan(normal.patience);
    expect(normal.patience).toBeGreaterThan(hard.patience);
    expect(easy.arrival).toBeGreaterThan(normal.arrival);
    expect(normal.arrival).toBeGreaterThan(hard.arrival);
    expect(DEFAULT_PACE).toBe('normal');
    expect(parsePace('hard')).toBe('hard');
    expect(parsePace('insane')).toBeUndefined();
  });
  it('plans as many orders a day as the pace says, all different', () => {
    for (const pace of PACES) {
      const day = nextDay([], PACE_RULES[pace].orders);
      expect(day.orders.length, pace).toBe(PACE_RULES[pace].orders);
      expect(new Set(day.orders).size, pace).toBe(day.orders.length);
    }
  });
  it('lets every customer of every pace arrive before closing time, in order', () => {
    for (const pace of PACES) {
      const { orders, arrival } = PACE_RULES[pace];
      let last = OPENING - 1;
      for (let i = 0; i < orders; i++) {
        const at = arrivalTime(i, arrival);
        expect(at, `${pace} #${i}`).toBeGreaterThan(last);
        last = at;
      }
      expect(last, pace).toBeLessThan(CLOSING - 30);
    }
  });
});
