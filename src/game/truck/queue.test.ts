import { describe, expect, it } from 'vitest';
import { dayOrders } from '../../sql-core/truck/orders';
import { addDays, planDay } from '../../sql-core/truck/repetition';
import { QUEUE, spotX, TruckQueue, patienceMinutes } from './queue';

const settle = (q: TruckQueue, seconds = 20) => {
  for (let i = 0; i < seconds * 10; i++) q.update(0.1);
};

/** Lets each customer in as soon as there is room, like the scene does. */
const joinAll = (q: TruckQueue, ids: string[]) => {
  for (const id of ids) {
    while (!q.canJoin()) q.update(0.1);
    q.join(id);
  }
};

describe('TruckQueue', () => {
  it('walks a new customer to the window, where they can order', () => {
    const q = new TruckQueue();
    q.join('a');
    expect(q.front()).toBeNull();
    settle(q);
    expect(q.front()?.orderId).toBe('a');
    expect(q.front()?.x).toBe(spotX(0));
  });

  it('lines people up behind each other without overlapping', () => {
    const q = new TruckQueue();
    joinAll(q, ['a', 'b', 'c']);
    for (let i = 0; i < 200; i++) {
      q.update(0.1);
      for (let s = 1; s < q.line.length; s++) {
        expect(q.line[s - 1].x - q.line[s].x).toBeGreaterThanOrEqual(QUEUE.gap - 0.001);
      }
    }
    expect(q.line.map((c) => c.x)).toEqual([spotX(0), spotX(1), spotX(2)]);
    expect(q.line.every((c) => c.state === 'waiting')).toBe(true);
  });

  it('lets everyone step forward after the front customer is served', () => {
    const q = new TruckQueue();
    joinAll(q, ['a', 'b', 'c']);
    settle(q);
    expect(q.serveFront()?.orderId).toBe('a');
    expect(q.front()).toBeNull();
    settle(q);
    expect(q.front()?.orderId).toBe('b');
    expect(q.line.map((c) => c.x)).toEqual([spotX(0), spotX(1)]);
  });

  it('walks served customers out of sight and reports them once', () => {
    const q = new TruckQueue();
    q.join('a');
    settle(q);
    q.serveFront();
    const gone: string[] = [];
    for (let i = 0; i < 200; i++) gone.push(...q.update(0.1).map((c) => c.orderId));
    expect(gone).toEqual(['a']);
    expect(q.leaving).toEqual([]);
  });

  it('keeps the line short', () => {
    const q = new TruckQueue();
    joinAll(q, Array.from({ length: QUEUE.maxWaiting }, (_, i) => `c${i}`));
    settle(q);
    expect(q.join('extra')).toBeNull();
  });

  it('does not let two people appear on top of each other', () => {
    const q = new TruckQueue();
    q.join('a');
    expect(q.join('b')).toBeNull();
  });

  it('cannot serve someone who has not reached the window', () => {
    const q = new TruckQueue();
    q.join('a');
    expect(q.serveFront()).toBeNull();
  });

});

describe('giving up', () => {
  it('lets anyone in the line leave, walking back, and the others close the gap', () => {
    const q = new TruckQueue();
    for (const id of ['a', 'b', 'c']) {
      while (!q.canJoin()) q.update(0.1);
      q.join(id);
    }
    for (let i = 0; i < 200; i++) q.update(0.1);
    const middle = q.line[1];
    q.giveUp(middle);
    expect(q.line.map((c) => c.orderId)).toEqual(['a', 'c']);
    const gone: string[] = [];
    let lowest = middle.x;
    for (let i = 0; i < 200; i++) {
      gone.push(...q.update(0.1).map((c) => c.orderId));
      lowest = Math.min(lowest, middle.x);
    }
    expect(gone).toEqual(['b']);
    expect(lowest).toBe(QUEUE.enterX);
    expect(q.line.map((c) => c.x)).toEqual([spotX(0), spotX(1)]);
  });
});

describe('a planned day', () => {
  it('never puts two people who look the same in the queue at once', () => {
    for (let d = 0; d < 20; d++) {
      const date = addDays('2026-11-01', d);
      const orders = dayOrders(date, planDay(date, {}));
      for (let i = 0; i + QUEUE.maxWaiting <= orders.length; i++) {
        const looks = orders.slice(i, i + QUEUE.maxWaiting).map((o) => o.look);
        expect(new Set(looks).size, `${date}: ${looks.join(', ')}`).toBe(looks.length);
      }
    }
  });

  it('only the customer at the window loses patience, and only from the moment they get there', () => {
    const q = new TruckQueue();
    joinAll(q, ['a', 'b']);
    expect(q.tickPatience(30, 60)).toEqual([]);
    expect(q.line.map((c) => c.waited)).toEqual([0, 0]);
    settle(q);
    q.tickPatience(30, 60);
    expect(q.line.map((c) => c.waited)).toEqual([30, 0]);
    const gone = q.tickPatience(30, 60);
    expect(gone.map((c) => c.orderId)).toEqual(['a']);
    expect(q.line.map((c) => c.orderId)).toEqual(['b']);
  });

  it('someone who gives up stands and reacts first, and the next customer waits behind them', () => {
    const q = new TruckQueue();
    joinAll(q, ['a', 'b']);
    settle(q);
    const [a] = q.tickPatience(90, 60);
    expect(a.hold).toBeGreaterThan(1);
    const x = a.x;
    q.update(0.5);
    expect(a.x).toBe(x); // still standing
    expect(q.line[0].x).toBeLessThanOrEqual(x - QUEUE.gap + 1e-9); // b has not walked into them
    q.update(1);
    q.update(0.5);
    expect(a.x).toBeLessThan(x); // now walking back
  });
});

describe('patience after closing', () => {
  it('runs on the clock while it runs, and on real time once it has stopped at closing', () => {
    expect(patienceMinutes(0.5, 0.1, 600, 1020, 1.2)).toBe(0.5);
    expect(patienceMinutes(0, 0.5, 1020, 1020, 1.2)).toBeCloseTo(0.6);
    expect(patienceMinutes(0, 0.5, 900, 1020, 1.2)).toBe(0); // before closing a stopped clock means a paused game
    expect(patienceMinutes(0, 0, 1020, 1020, 1.2)).toBe(0);
  });
  it('lets the front customer give up after closing, so the day can end', () => {
    const queue = new TruckQueue();
    const c = queue.join('a')!;
    for (let i = 0; i < 400; i++) queue.update(0.1);
    expect(queue.front()).toBe(c);
    let gone: unknown[] = [];
    for (let i = 0; i < 700 && gone.length === 0; i++) gone = queue.tickPatience(patienceMinutes(0, 0.1, 1020, 1020, 1.2), 60);
    expect(gone).toEqual([c]);
  });
});
