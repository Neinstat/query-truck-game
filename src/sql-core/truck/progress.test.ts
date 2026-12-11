import { describe, expect, it } from 'vitest';
import { newDay, serveOrder, parseDayLog, type DayLog } from './day';
import { GAME_DAYS, progressOf } from './progress';
import type { Difficulty } from './difficulty';

const ID = 'price-under:3';
const dayOf = (n: number, extra: Partial<DayLog>, stars = 3): DayLog => {
  let log = newDay(`2026-11-${String(n).padStart(2, '0')}`, [ID]);
  log = serveOrder(log, { orderId: ID, at: 620, tip: 0, stars, secs: 40, left: 0.7 });
  return { ...log, ...extra };
};

describe('progress', () => {
  it('starts empty', () => {
    const p = progressOf([]);
    expect(p).toMatchObject({ xp: 0, days: 0, playedDays: 0, percent: 0, orders: 0, avgSecs: null, skillsMet: 0, challenge: null });
    expect(p.level.level).toBe(1);
  });

  it('counts days, orders, skills and cases', () => {
    const past = [dayOf(2, { manager: { stars: 2, secs: 100 } }), dayOf(3, { manager: { stars: 0 } })];
    const p = progressOf(past);
    expect(p.days).toBe(2);
    expect(p.percent).toBe(Math.round((p.skillsMet / p.skills.length) * 100)); // learnt skills, not days
    expect(p).toMatchObject({ orders: 2, perfect: 2, avgSecs: 40, fastestSecs: 40, casesSolved: 1, casesSkipped: 1 });
    expect(p.skillsMet).toBeGreaterThan(0);
    expect(p.xp).toBe(3 + 6 + 3 - 3);
  });

  it('masters a way of playing only after the whole game is played that way', () => {
    const day = (n: number, entry: Difficulty, stars = 3) => dayOf(n, { entry, pace: 'hard' }, stars);
    const few = progressOf([2, 3, 4].map((n) => day(n, 'write')));
    expect(few.entries.write).toMatchObject({ days: 3, mastered: false });
    expect(few.entries.write.percent).toBe(Math.round((3 / GAME_DAYS) * 100));
    const all = progressOf(Array.from({ length: GAME_DAYS }, (_, i) => day(i + 1, 'write')));
    expect(all.entries.write).toMatchObject({ percent: 100, mastered: true });
    expect(all.paces.hard.mastered).toBe(true);
    expect(all.entries.cards.mastered).toBe(false);
    expect(progressOf(Array.from({ length: GAME_DAYS }, (_, i) => day(i + 1, 'write', 1))).entries.write.mastered).toBe(false);
  });

  it('skipped days do not count towards how much was played', () => {
    const skipped: DayLog = { ...newDay('2026-11-09', [ID]), entry: 'write', pace: 'hard' };
    const p = progressOf([skipped, dayOf(10, { entry: 'write', pace: 'hard' })]);
    expect(p.days).toBe(2);
    expect(p.playedDays).toBe(1);
    expect(p.entries.write.days).toBe(1);
  });

  it('rates how hard the days were played', () => {
    const tier = (entry: Difficulty, pace: 'easy' | 'normal' | 'hard') => progressOf([dayOf(2, { entry, pace })]).challenge!.tier;
    expect(tier('cards', 'easy')).toBe(0);
    expect(tier('fill', 'normal')).toBe(2);
    expect(tier('write', 'hard')).toBe(4);
    expect(tier('write', 'hard')).toBeGreaterThan(tier('cards', 'hard'));
  });

  it('keeps the way of playing in a saved day', () => {
    const back = parseDayLog(JSON.stringify(dayOf(2, { entry: 'fill', pace: 'easy' })));
    expect(back).toMatchObject({ entry: 'fill', pace: 'easy' });
    expect(parseDayLog(JSON.stringify({ ...dayOf(2, {}), entry: 'nope' }))?.entry).toBeUndefined();
  });
});
