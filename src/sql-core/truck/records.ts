/**
 * Speed and personal records (owner, 10 Dec 2026: how fast we serve and answer, and a record to chase). The day log keeps, for
 * every served order, the seconds the player spent in the order console (`secs`) and how much of the customer's patience was
 * left (`left`, 0–1), and for the Manager's case the seconds spent (`secs`). Everything on the summary is worked out from the
 * log; only the records are saved (`query-truck.records`). Practice runs never touch the records.
 */
import type { DayLog } from './day';

export type DayPerformance = {
  /** Orders with a measured time. */
  timed: number;
  /** Average seconds to answer an order, and the fastest and slowest. */
  avgSecs: number | null;
  fastestSecs: number | null;
  slowestSecs: number | null;
  /** Average share of the customers' patience still left when served (0–1). */
  avgPatienceLeft: number | null;
  /** The Manager's case: seconds spent (null: skipped or not measured). */
  caseSecs: number | null;
};

/** Nobody reads, writes and checks a query in under 3 seconds: a shorter time is a shortcut (or a clock that did not run), so it is not a record. */
export const MIN_REAL_SECS = 3;

export function performanceOf(log: DayLog): DayPerformance {
  const secs = log.served.map((s) => s.secs).filter((n): n is number => typeof n === 'number' && n >= MIN_REAL_SECS);
  const lefts = log.served.map((s) => s.left).filter((n): n is number => typeof n === 'number');
  const avg = (list: number[]) => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : null);
  const caseSecs = log.manager && log.manager.stars > 0 && typeof log.manager.secs === 'number' && log.manager.secs >= MIN_REAL_SECS ? log.manager.secs : null;
  return {
    timed: secs.length,
    avgSecs: avg(secs),
    fastestSecs: secs.length ? Math.min(...secs) : null,
    slowestSecs: secs.length ? Math.max(...secs) : null,
    avgPatienceLeft: avg(lefts),
    caseSecs,
  };
}

/** The personal bests, in seconds (lower is better). Null: not set yet. */
export type Records = { fastestOrder: number | null; bestAverage: number | null; fastestCase: number | null };
export const NO_RECORDS: Records = { fastestOrder: null, bestAverage: null, fastestCase: null };

export type RecordKind = 'fastestOrder' | 'bestAverage' | 'fastestCase';

/** A day needs at least this many timed orders for its average to count as a record (one lucky order is not a day). */
export const MIN_ORDERS_FOR_AVERAGE = 3;

/**
 * The records after a day, and which ones this day broke. The first time a record is set it is just set (no "new record" cheer:
 * there was nothing to beat), so `broken` only lists records that beat an earlier time.
 */
export function updateRecords(records: Records, perf: DayPerformance): { records: Records; broken: RecordKind[]; set: RecordKind[] } {
  const next = { ...records };
  const broken: RecordKind[] = [];
  const set: RecordKind[] = [];
  const consider = (kind: RecordKind, value: number | null) => {
    if (value === null) return;
    const old = records[kind];
    if (old === null) {
      next[kind] = value;
      set.push(kind);
    } else if (value < old) {
      next[kind] = value;
      broken.push(kind);
    }
  };
  consider('fastestOrder', perf.fastestSecs);
  if (perf.timed >= MIN_ORDERS_FOR_AVERAGE) consider('bestAverage', perf.avgSecs);
  consider('fastestCase', perf.caseSecs);
  return { records: next, broken, set };
}

const KEY = 'query-truck.records';

export function parseRecords(raw: string | null): Records {
  try {
    const data = raw ? (JSON.parse(raw) as Partial<Records>) : {};
    const ok = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : null);
    return { fastestOrder: ok(data.fastestOrder), bestAverage: ok(data.bestAverage), fastestCase: ok(data.fastestCase) };
  } catch {
    return NO_RECORDS;
  }
}

export function loadRecords(): Records {
  try {
    return parseRecords(localStorage.getItem(KEY));
  } catch {
    return NO_RECORDS;
  }
}

export function saveRecords(records: Records): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(records));
  } catch {
    /* private mode: records last for this visit only */
  }
}

/** 75 → "1 min 15 s", 11 → "11 s" (the summary says the unit out loud). */
export const durationText = (secs: number): string => {
  const total = Math.round(secs);
  return total < 60 ? `${total} s` : `${Math.floor(total / 60)} min ${total % 60} s`;
};

/** 75 → "1:15". */
export const clockText = (secs: number): string => {
  const total = Math.round(secs);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
};

/** What the summary shows about records for one day. */
export type RecordsView = { before: Records; after: Records; broken: RecordKind[]; set: RecordKind[] };

/**
 * Apply a day to the saved records exactly once, however often the summary is drawn (the result is remembered for that day in this
 * visit, so a redraw or a reload of the summary does not turn a new record into "nothing new").
 */
export function settleRecords(perf: DayPerformance, date: string): RecordsView {
  const cacheKey = `query-truck.recordsShown.${date}.${perf.timed}.${perf.avgSecs ?? 0}.${perf.caseSecs ?? 0}`;
  try {
    const cached = sessionStorage.getItem(cacheKey);
    if (cached) return JSON.parse(cached) as RecordsView;
  } catch {
    /* no session storage */
  }
  const before = loadRecords();
  const { records, broken, set } = updateRecords(before, perf);
  if (broken.length || set.length) saveRecords(records);
  const view: RecordsView = { before, after: records, broken, set };
  try {
    sessionStorage.setItem(cacheKey, JSON.stringify(view));
  } catch {
    /* fine */
  }
  return view;
}
