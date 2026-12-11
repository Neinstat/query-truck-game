/**
 * The line of customers outside the serving window (docs/GAME_DESIGN.md §14.4). Pure logic in
 * "progress" units along the park path (truckWorld.ts turns them into screen positions).
 *
 * Customers walk up the path, take the next free spot and shuffle forward when the person in
 * front is served. Spot 0 is at the window; it is the only customer who orders.
 */
export const QUEUE = {
  /** Progress units along the park path (truckWorld.ts maps them to the screen). */
  enterX: 0,
  /** Past the window: the served customer walks off to the side. */
  exitX: 900,
  /** Spot 0 (at the window) and the gap between spots. The long way in (0 → the last spot)
   * covers the walk from wherever the place's route starts. */
  frontX: 600,
  gap: 100,
  /** At most this many people wait at once (the window, then two on the path). */
  maxWaiting: 3,
  /** Walking speed in progress units per second. */
  speed: 55,
} as const;

export type QueueCustomer = {
  orderId: string;
  x: number;
  state: 'walking' | 'waiting' | 'leaving';
  /** Game minutes spent in the line so far (the game counts it; patience runs out at a limit). */
  waited: number;
  /** Served customers walk on past the window; those who gave up walk back the way they came. */
  walkOff?: 'on' | 'back';
  /** Seconds left that someone who gave up still stands where they were, reacting, before they trudge off. */
  hold?: number;
  /** Seconds since they began to leave (for their body language). */
  leftFor?: number;
};

/** How long a customer who ran out of patience stands and reacts before walking off. */
export const GIVE_UP_HOLD = 1.3;

export function spotX(spot: number): number {
  return QUEUE.frontX - spot * QUEUE.gap;
}

export class TruckQueue {
  /** In line order (index = spot), followed by nobody: leaving customers are kept apart. */
  readonly line: QueueCustomer[] = [];
  readonly leaving: QueueCustomer[] = [];

  /** Room in the line, and the last person has walked far enough in to make space. */
  canJoin(): boolean {
    const last = this.line[this.line.length - 1];
    return this.line.length < QUEUE.maxWaiting && (!last || last.x - QUEUE.enterX >= QUEUE.gap);
  }

  join(orderId: string): QueueCustomer | null {
    if (!this.canJoin()) return null;
    const customer: QueueCustomer = { orderId, x: QUEUE.enterX, state: 'walking', waited: 0 };
    this.line.push(customer);
    return customer;
  }

  /** The customer at the window, once they have arrived there. */
  front(): QueueCustomer | null {
    const first = this.line[0];
    return first && first.state === 'waiting' && first.x === spotX(0) ? first : null;
  }

  /** The front customer leaves; everyone behind steps forward. */
  serveFront(): QueueCustomer | null {
    const served = this.front();
    if (!served) return null;
    this.line.shift();
    served.state = 'leaving';
    served.walkOff = 'on';
    this.leaving.push(served);
    return served;
  }

  /**
   * Patience only runs at the window (owner, 28 Nov 2026): the customer at the front spends `minutes`; nobody
   * walking in or queueing behind them does. Returns who ran out of patience and walked off.
   */
  tickPatience(minutes: number, limit: number): QueueCustomer[] {
    const front = this.front();
    if (!front) return [];
    front.waited += minutes;
    if (front.waited < limit) return [];
    this.giveUp(front, GIVE_UP_HOLD);
    return [front];
  }

  /** A customer who waited too long leaves the line (from any spot) and walks back. */
  giveUp(customer: QueueCustomer, hold = 0): void {
    const index = this.line.indexOf(customer);
    if (index < 0) return;
    this.line.splice(index, 1);
    customer.state = 'leaving';
    customer.walkOff = 'back';
    customer.hold = hold;
    customer.leftFor = 0;
    this.leaving.push(customer);
  }

  /** A customer walking off sits down to eat instead (dineIn.ts): the line no longer moves them. */
  release(customer: QueueCustomer): void {
    const index = this.leaving.indexOf(customer);
    if (index >= 0) this.leaving.splice(index, 1);
  }

  /** A diner who has finished walks on out along the way off, from `x`. */
  walkOn(orderId: string, x: number): QueueCustomer {
    const customer: QueueCustomer = { orderId, x, state: 'leaving', waited: 0, walkOff: 'on' };
    this.leaving.push(customer);
    return customer;
  }

  /** Moves everyone; returns customers who walked out of sight this step. */
  update(seconds: number): QueueCustomer[] {
    const step = QUEUE.speed * seconds;
    this.line.forEach((c, spot) => {
      const target = spotX(spot);
      // Never walk into the person ahead.
      const ahead = this.line[spot - 1];
      let limit = ahead ? Math.min(target, ahead.x - QUEUE.gap) : target;
      // Nor into someone who has given up and still stands there reacting.
      for (const h of this.leaving) if ((h.hold ?? 0) > 0 && h.x > c.x) limit = Math.min(limit, h.x - QUEUE.gap);
      if (c.x < limit) c.x = Math.min(limit, c.x + step);
      c.state = c.x >= limit ? 'waiting' : 'walking';
    });
    const gone: QueueCustomer[] = [];
    for (const c of [...this.leaving]) {
      c.leftFor = (c.leftFor ?? 0) + seconds;
      if ((c.hold ?? 0) > 0) {
        c.hold = Math.max(0, (c.hold ?? 0) - seconds);
        continue;
      }
      const back = c.walkOff === 'back';
      c.x = back ? Math.max(QUEUE.enterX, c.x - step) : Math.min(QUEUE.exitX, c.x + step);
      if (back ? c.x <= QUEUE.enterX : c.x >= QUEUE.exitX) {
        this.leaving.splice(this.leaving.indexOf(c), 1);
        gone.push(c);
      }
    }
    return gone;
  }
}

/**
 * The minutes a customer's patience runs this frame. The clock stops at closing time, but a customer still at the window must not
 * wait for ever (owner, 8 Dec 2026: someone stood there long after closing and never left): after closing patience runs on real time.
 */
export function patienceMinutes(clockMinutes: number, seconds: number, clock: number, closing: number, minutesPerSecond: number): number {
  if (clockMinutes > 0 || seconds <= 0) return clockMinutes;
  return clock >= closing ? seconds * minutesPerSecond : 0;
}
