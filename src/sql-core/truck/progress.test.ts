import { describe, expect, it } from 'vitest';
import { newDay, serveOrder, parseDayLog, type DayLog } from './day';
import { GAME_DAYS, progressOf } from './progress';

const ID = 'price-under:3';
const dayOf = (n: number, extra: Partial<DayLog>, stars = 3): DayLog => {
  let log = newDay(`2026-11-${String(n).padStart(2, '0')}`, [ID]);
  log = serveOrder(log, { orderId: ID, at: 620, tip: 0, stars, secs: 40, left: 0.7 });
  return { ...log, ...extra };
};

describe('progress', () => {
  it('starts empty', () => {
    const p = progressOf([]);
    expect(p).toMatchObject({ xp: 0, days: 0, percent: 0, orders: 0, avgSecs: null, skillsMet: 0 });
    expect(p.level.level).toBe(1);
  });

  it('counts days, orders, skills and cases', () => {
    const past = [dayOf(2, { manager: { stars: 2, secs: 100 } }), dayOf(3, { manager: { stars: 0 } })];
    const p = progressOf(past);
    expect(p.days).toBe(2);
    expect(p.percent).toBe(Math.round((2 / GAME_DAYS) * 100));
    expect(p).toMatchObject({ orders: 2, perfect: 2, avgSecs: 40, fastestSecs: 40, casesSolved: 1, casesSkipped: 1 });
    expect(p.skillsMet).toBeGreaterThan(0);
    expect(p.xp).toBe(3 + 6 + 3 - 3);
  });

  it('masters a way of playing after three good days at it', () => {
    const days = [2, 3, 4].map((n) => dayOf(n, { entry: 'write', pace: 'hard' }));
    const p = progressOf(days);
    expect(p.entries.write).toMatchObject({ days: 3, mastered: true });
    expect(p.paces.hard.mastered).toBe(true);
    expect(p.entries.cards.mastered).toBe(false);
    expect(progressOf(days.slice(0, 2)).entries.write.mastered).toBe(false);
    expect(progressOf(days.map(() => dayOf(5, { entry: 'write' }, 1))).entries.write.mastered).toBe(false);
  });

  it('keeps the way of playing in a saved day', () => {
    const back = parseDayLog(JSON.stringify(dayOf(2, { entry: 'fill', pace: 'easy' })));
    expect(back).toMatchObject({ entry: 'fill', pace: 'easy' });
    expect(parseDayLog(JSON.stringify({ ...dayOf(2, {}), entry: 'nope' }))?.entry).toBeUndefined();
  });
});
