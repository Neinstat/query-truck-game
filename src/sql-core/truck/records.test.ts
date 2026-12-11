import { describe, expect, it } from 'vitest';
import { newDay, serveOrder, parseDayLog, type DayLog } from './day';
import { NO_RECORDS, clockText, parseRecords, performanceOf, updateRecords } from './records';

const day = (secs: (number | undefined)[], caseSecs?: number): DayLog => {
  let log = newDay('2026-11-02', secs.map((_, i) => `o${i}`));
  secs.forEach((s, i) => (log = serveOrder(log, { orderId: `o${i}`, at: 620 + i, tip: 0, stars: 2, secs: s, left: 0.5 })));
  return caseSecs ? { ...log, manager: { stars: 2, secs: caseSecs } } : log;
};

describe('performance and records', () => {
  it('works out the average, fastest and slowest from the log', () => {
    const p = performanceOf(day([30, 60, 90], 200));
    expect(p).toMatchObject({ timed: 3, avgSecs: 60, fastestSecs: 30, slowestSecs: 90, avgPatienceLeft: 0.5, caseSecs: 200 });
    expect(performanceOf(day([undefined])).avgSecs).toBeNull();
    expect(performanceOf({ ...day([30]), manager: { stars: 0, secs: 50 } }).caseSecs).toBeNull();
  });

  it('sets a first record quietly and breaks it only with a faster time', () => {
    const first = updateRecords(NO_RECORDS, performanceOf(day([40, 50, 60], 300)));
    expect(first.broken).toEqual([]);
    expect(first.records).toEqual({ fastestOrder: 40, bestAverage: 50, fastestCase: 300 });
    const slower = updateRecords(first.records, performanceOf(day([45, 55, 65], 320)));
    expect(slower.broken).toEqual([]);
    expect(slower.records).toEqual(first.records);
    const faster = updateRecords(first.records, performanceOf(day([20, 40, 45], 250)));
    expect(faster.broken).toEqual(['fastestOrder', 'bestAverage', 'fastestCase']);
    expect(faster.records.fastestOrder).toBe(20);
  });

  it('needs three timed orders for a day average to be a record', () => {
    expect(updateRecords(NO_RECORDS, performanceOf(day([10, 10]))).records.bestAverage).toBeNull();
  });

  it('keeps the times in a saved day and reads records safely', () => {
    const real = serveOrder(newDay('2026-11-02', ['price-under:3']), { orderId: 'price-under:3', at: 620, tip: 0, stars: 2, secs: 33, left: 0.5 });
    const back = parseDayLog(JSON.stringify({ ...real, manager: { stars: 2, secs: 120 } }));
    expect(back?.served[0]).toMatchObject({ secs: 33, left: 0.5 });
    expect(back?.manager?.secs).toBe(120);
    expect(parseRecords('nonsense')).toEqual(NO_RECORDS);
    expect(parseRecords('{"fastestOrder":-3,"bestAverage":12}')).toEqual({ fastestOrder: null, bestAverage: 12, fastestCase: null });
    expect(clockText(75)).toBe('1:15');
    expect(clockText(59.6)).toBe('1:00');
  });
});
