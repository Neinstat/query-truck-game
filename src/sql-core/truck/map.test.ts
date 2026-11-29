import { describe, expect, it } from 'vitest';
import { BUSY_LABEL, isUnlocked, needsMap, PLACE_RULES, placePay, unlockedPlaces } from './map';
import { PLACES } from './places';
import { dayCoins } from './shop';
import { newDay, OPENING, parseDayLog } from './day';
import { nextDay } from './repetition';

describe('the map', () => {
  it('has a rule for every place, with the park open from day 1 and every place open eventually', () => {
    for (const p of PLACES) {
      expect(PLACE_RULES[p.id], p.id).toBeDefined();
      expect(BUSY_LABEL[PLACE_RULES[p.id].busy].id.length).toBeGreaterThan(2);
    }
    expect(unlockedPlaces(1).map((p) => p.id)).toEqual(['park']);
    expect(unlockedPlaces(30)).toHaveLength(PLACES.length);
  });

  it('opens places over time, and busier places pay more', () => {
    expect(isUnlocked('square', 2)).toBe(false);
    expect(isUnlocked('skatepark', 2)).toBe(true);
    const pays = PLACES.map((p) => PLACE_RULES[p.id].pay);
    expect([...pays].sort((a, b) => a - b)).toEqual(pays);
    expect(placePay(undefined)).toBe(1);
  });

  it('asks only on a fresh morning from day 2, once', () => {
    const fresh = newDay('2026-11-02', ['x']);
    expect(needsMap(1, fresh, OPENING)).toBe(false);
    expect(needsMap(2, fresh, OPENING)).toBe(true);
    expect(needsMap(2, { ...fresh, place: 'park' }, OPENING)).toBe(false);
    expect(needsMap(2, { ...fresh, clock: OPENING + 60 }, OPENING)).toBe(false);
  });

  it('keeps the place on the day log, and pays more coins at a busier place', () => {
    const day = nextDay([]);
    const served = { orderId: day.orders[0], at: 650, tip: 1, stars: 3 };
    const base = { ...day, served: [served] };
    expect(parseDayLog(JSON.stringify({ ...base, place: 'harbour' }))?.place).toBe('harbour');
    expect(parseDayLog(JSON.stringify({ ...base, place: 'moon' }))?.place).toBeUndefined();
    expect(dayCoins({ ...base, place: 'square' })).toBeGreaterThan(dayCoins({ ...base, place: 'park' }));
    expect(dayCoins(base)).toBe(dayCoins({ ...base, place: 'park' }));
  });
});

describe('town events', () => {
  const dates = Array.from({ length: 150 }, (_, i) => new Date(Date.UTC(2026, 11, 9 + i)).toISOString().slice(0, 10));
  it('are the same every time for a date, on most days, at all five places over time', async () => {
    const { dailyEvent } = await import('./map');
    const events = dates.map((d) => dailyEvent(d));
    expect(events.map((e) => e?.place)).toEqual(dates.map((d) => dailyEvent(d)?.place));
    const some = events.filter((e) => e !== null).length;
    expect(some).toBeGreaterThan(dates.length * 0.4);
    expect(some).toBeLessThan(dates.length);
    expect(new Set(events.filter(Boolean).map((e) => e!.place)).size).toBe(5);
  });
  it('add to the pay of that place on that date only', async () => {
    const { dailyEvent, placePay, PLACE_RULES } = await import('./map');
    const date = dates.find((d) => dailyEvent(d))!;
    const event = dailyEvent(date)!;
    expect(placePay(event.place, date)).toBeCloseTo(PLACE_RULES[event.place].pay + event.extra);
    const other = (['park', 'skatepark', 'school', 'harbour', 'square'] as const).find((p) => p !== event.place)!;
    expect(placePay(other, date)).toBe(PLACE_RULES[other].pay);
    expect(placePay(event.place)).toBe(PLACE_RULES[event.place].pay);
  });
});
