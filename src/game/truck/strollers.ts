/**
 * People strolling in the park (owner, 4 Dec 2026: "a few people wandering, to the other food trucks, so it feels alive").
 * Pure logic, no Three.js: each stroller walks a route back and forth at an easy pace and stops for a while at each end
 * (at a trailer's window, on the plaza). The routes follow the level gravel walks, so nobody walks across a flower bed.
 */
import type { PlaceId } from '../../sql-core/truck/places';
import { PARK_PADS, PARK_PATHS, PARK_PLAZA } from './terrain';
import { BACK_PROPS, distanceToQueuePath, HX, HZ, PLACE_PROPS, propRadius } from './world';

const P = (x: number, z: number): Point => ({ x, z });
/** A ring of points round a centre (a stroll round a fountain), half way round and back. */
const arc = (cx: number, cz: number, r: number, from: number, to: number, n = 8): Point[] =>
  Array.from({ length: n + 1 }, (_, i) => P(cx + Math.cos(from + ((to - from) * i) / n) * r, cz + Math.sin(from + ((to - from) * i) / n) * r));

/** Other places: short strolls in the open ground between the props (checked against them in strollers.test.ts). */
const OTHER: Partial<Record<PlaceId, Stroller[]>> = {
  square: [
    { route: arc(5, -11, 4.0, 2.6, 4.4, 8), speed: 0.95, pause: 8, offset: 0, seed: 12 },
    { route: arc(5, -11, 4.8, 3.3, 4.3, 5), speed: 1.1, pause: 5, offset: 20, seed: 19 },
    { route: [P(-12, -10), P(-9, -11), P(-3, -11)], speed: 1.0, pause: 10, offset: 5, seed: 26 },
    { route: [P(-8, -20), P(-3, -20), P(4, -20)], speed: 0.9, pause: 12, offset: 30, seed: 33 },
    { route: [P(10, -17), P(14, -12), P(15, -9)], speed: 1.05, pause: 9, offset: 14, seed: 40 },
  ],
  school: [
    { route: [P(-12, -16), P(-10, -11), P(-9, -6)], speed: 1.1, pause: 8, offset: 3, seed: 15 },
    { route: [P(8, -17), P(11, -14), P(15, -11)], speed: 1.0, pause: 10, offset: 17, seed: 22 },
    { route: [P(-8, -20), P(-8, -14), P(-10, -10)], speed: 1.2, pause: 6, offset: 9, seed: 29 },
    { route: [P(6, -16), P(7, -12), P(5, -9)], speed: 1.0, pause: 7, offset: 25, seed: 36 },
  ],
  skatepark: [
    { route: [P(-10, -9), P(-8, -12), P(-3, -14)], speed: 1.1, pause: 8, offset: 4, seed: 17 },
    { route: [P(10, -15), P(8, -14), P(4, -15)], speed: 1.0, pause: 10, offset: 18, seed: 24 },
    { route: [P(14, -11), P(14, -14), P(12, -17)], speed: 1.0, pause: 7, offset: 8, seed: 31 },
  ],
  harbour: [
    { route: [P(-12, -9), P(-6, -9), P(0, -7)], speed: 1.0, pause: 11, offset: 6, seed: 18 },
    { route: [P(9, -8), P(12, -9), P(14, -12)], speed: 0.95, pause: 9, offset: 21, seed: 25 },
    { route: [P(-9, -12.4), P(-3, -12.4), P(2, -12.4)], speed: 0.9, pause: 12, offset: 12, seed: 32 },
  ],
};

export type Point = { x: number; z: number };
export type Stroller = {
  route: Point[];
  /** Metres per second. */
  speed: number;
  /** Seconds standing still at each end of the route. */
  pause: number;
  /** Where in its cycle it starts (seconds), so they are not all in step. */
  offset: number;
  /** A number for choosing how they look. */
  seed: number;
  /** A jogger keeps moving (turns and goes on) and is always the runner look; everyone else strolls and stops. */
  jogger?: boolean;
  /** The itinerary (see `roam`): where they walk one trip after another round the place, then back to where they began. */
  trips?: Trip[];
  /** How long the whole itinerary takes (s); then a new person starts it over. */
  total?: number;
};

/** One trip: a path to walk from one place to another, at a speed, then a stand-still. */
export type Trip = { path: Point[]; len: number; speed: number; ramp: number; move: number; pause: number; start: number };

/** How far to the right of the route's line each walker keeps (m). */
export const LANE = 0.45;

const dist = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.z - a.z);

/** Keep every `step`-th point of a polyline (and the last), so the route is short but follows the walk. */
function thin(line: readonly [number, number][], step: number): Point[] {
  const out: Point[] = [];
  line.forEach(([x, z], i) => {
    if (i % step === 0 || i === line.length - 1) out.push({ x, z });
  });
  return out;
}

/**
 * People are not all walkers (owner, 10 Dec 2026: some walk, some jog; but "mostly running" looked wrong, and so did running then
 * standing): most people stroll at their own easy pace and stop for a while, a few walk briskly, and about one in five is a runner
 * (always the runner look) who keeps going and only slows to turn. Nobody runs a few steps and stops.
 */
export function strollersAt(place: PlaceId): Stroller[] {
  return baseStrollers(place).map((s) => {
    const jogger = s.seed % 9 === 1;
    const brisk = !jogger && s.seed % 4 === 0;
    const speed = jogger ? 2.3 : brisk ? 1.5 : 0.85 + ((s.seed * 37) % 40) / 100;
    const pause = jogger ? 0.4 : 4 + ((s.seed * 53) % 11);
    return roam(place, { ...s, jogger, speed, pause });
  });
}

// ── Roaming: each person walks from place to place over the whole open ground, not up and down one line ──

const mulberry = (seed: number) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

type Graph = { nodes: Point[]; edges: number[][] };
const graphs = new Map<PlaceId, Graph>();

/**
 * The truck, the tow car beside it, and the way the Manager comes to the back door: nobody walks there (the people may pass behind the
 * truck and round its sides, owner, 11 Dec 2026: they should not all stay in front of the window).
 */
export function inTruckZone(x: number, z: number): boolean {
  if (Math.abs(x) < HX + 1.0 && Math.abs(z) < HZ + 1.0) return true; // the truck
  if (x > -HX - 7.2 && x < -HX + 0.1 && Math.abs(z) < 1.9) return true; // the tow car
  if (x > HX - 0.5 && x < HX + 13 && Math.abs(z) < 2.6) return true; // the door and the Manager's way to it
  return false;
}

/** Round the truck: along the back, and down both sides, in the places with open ground behind it. */
const RING: Point[] = [P(-14, -4.5), P(-14.5, 0.5), P(-14, 4.4), P(-9, 4.4), P(-4.5, 4.6), P(0, 4.7), P(4.5, 4.6), P(9, 4.4), P(13, 4.4)];
const RING_PLACES: readonly PlaceId[] = ['park', 'skatepark', 'school', 'square'];

const solidFor = new Map<PlaceId, (x: number, z: number, margin?: number) => boolean>();
/** The measured solids of a place (solids.ts): the walks keep out of them. Called when the place is built. */
export function setSolids(place: PlaceId, solid: ((x: number, z: number, margin?: number) => boolean) | undefined): void {
  if (solid) solidFor.set(place, solid);
  else solidFor.delete(place);
  graphs.delete(place);
}

/** Is the straight way between two spots free of props, the queue line and the truck (with room for a lane's width)? */
function clear(place: PlaceId, a: Point, b: Point): boolean {
  const n = Math.max(1, Math.ceil(dist(a, b) / 0.4));
  for (let i = 0; i <= n; i++) {
    const x = a.x + ((b.x - a.x) * i) / n;
    const z = a.z + ((b.z - a.z) * i) / n;
    if (inTruckZone(x, z)) return false;
    if (solidFor.get(place)?.(x, z, 0.7)) return false;
    if (distanceToQueuePath(x, z, place) <= 2.2) return false;
    for (const p of PLACE_PROPS[place].concat(BACK_PROPS[place])) if (Math.hypot(x - p.x, z - p.z) < propRadius(p) + 1.0) return false;
  }
  return true;
}

/** The spots people walk between (the ends and corners of the walks), and which of them can be walked between. */
function graphFor(place: PlaceId): Graph {
  const hit = graphs.get(place);
  if (hit) return hit;
  const nodes: Point[] = [];
  const edges: number[][] = [];
  const nodeAt = (p: Point): number => {
    let i = nodes.findIndex((q) => dist(p, q) < 0.8);
    if (i < 0) {
      i = nodes.length;
      nodes.push(p);
      edges.push([]);
    }
    return i;
  };
  const link = (i: number, j: number) => {
    if (i !== j && !edges[i].includes(j)) {
      edges[i].push(j);
      edges[j].push(i);
    }
  };
  for (const s of baseStrollers(place)) for (let k = 1; k < s.route.length; k++) link(nodeAt(s.route[k - 1]), nodeAt(s.route[k]));
  // Away from the park's flower beds and gravel walks, the open ground between the props can be crossed: join the spots that see each other.
  if (place !== 'park') {
    for (let i = 0; i < nodes.length; i++) for (let j = i + 1; j < nodes.length; j++) if (dist(nodes[i], nodes[j]) <= 16 && clear(place, nodes[i], nodes[j])) link(i, j);
  }
  const g = { nodes, edges };
  graphs.set(place, g);
  return g;
}

/** The shortest way between two spots (Dijkstra), as the list of spots. */
function shortest(g: Graph, from: number, to: number): number[] | null {
  const best = g.nodes.map(() => Infinity);
  const prev = g.nodes.map(() => -1);
  const todo = new Set<number>([from]);
  best[from] = 0;
  while (todo.size) {
    let u = -1;
    for (const v of todo) if (u < 0 || best[v] < best[u]) u = v;
    todo.delete(u);
    if (u === to) break;
    for (const v of g.edges[u]) {
      const d = best[u] + dist(g.nodes[u], g.nodes[v]);
      if (d < best[v]) {
        best[v] = d;
        prev[v] = u;
        todo.add(v);
      }
    }
  }
  if (best[to] === Infinity) return null;
  const path = [to];
  while (path[0] !== from) path.unshift(prev[path[0]]);
  return path;
}

/** Round the corners of a path (a quadratic curve through each, at most 2.4 m before it): people turn, they do not pivot on a point. */
function rounded(path: Point[]): Point[] {
  if (path.length < 3) return path;
  const out: Point[] = [path[0]];
  for (let i = 1; i < path.length - 1; i++) {
    const a = path[i - 1];
    const c = path[i];
    const b = path[i + 1];
    const la = dist(a, c);
    const lb = dist(c, b);
    const ca = Math.min(2.4, la / 2.2) / la;
    const cb = Math.min(2.4, lb / 2.2) / lb;
    const from = { x: c.x + (a.x - c.x) * ca, z: c.z + (a.z - c.z) * ca };
    const to = { x: c.x + (b.x - c.x) * cb, z: c.z + (b.z - c.z) * cb };
    for (let k = 0; k <= 6; k++) {
      const t = k / 6;
      out.push({
        x: (1 - t) * (1 - t) * from.x + 2 * (1 - t) * t * c.x + t * t * to.x,
        z: (1 - t) * (1 - t) * from.z + 2 * (1 - t) * t * c.z + t * t * to.z,
      });
    }
  }
  out.push(path[path.length - 1]);
  return out;
}

/** Give a person their itinerary: from the far end of their part of the place, trip after trip to places picked by chance, and back. */
function roam(place: PlaceId, s: Stroller): Stroller {
  const g = graphFor(place);
  let first = 0;
  g.nodes.forEach((n, i) => {
    if (dist(n, s.route[0]) < dist(g.nodes[first], s.route[0])) first = i;
  });
  // Everything this person can reach, and the farthest of it from the truck: where they come from and where they leave at the end.
  const reach = new Set<number>([first]);
  for (const i of reach) for (const j of g.edges[i]) reach.add(j);
  const list = [...reach];
  const far = list.reduce((a, b) => (Math.hypot(g.nodes[b].x, g.nodes[b].z) > Math.hypot(g.nodes[a].x, g.nodes[a].z) ? b : a), first);
  const rand = mulberry(s.seed * 7919 + 13);
  const ramp = 0.7 + 0.25 * s.speed;
  const trips: Trip[] = [];
  let at = 0;
  let here = far;
  const add = (to: number, pause: number, speed = s.speed) => {
    const ids = shortest(g, here, to);
    if (!ids || ids.length < 2) return false;
    const path = rounded(ids.map((i) => g.nodes[i]));
    const len = routeLength(path);
    const r = Math.min(ramp, len / speed);
    const move = len / speed + r;
    trips.push({ path, len, speed, ramp: r, move, pause, start: at });
    at += move + pause;
    here = to;
    return true;
  };
  const horizon = s.jogger ? 150 : 200;
  let guard = 0;
  while (at < horizon && list.length > 1 && guard++ < 60) {
    const to = list[Math.floor(rand() * list.length)];
    if (to === here || dist(g.nodes[to], g.nodes[here]) < 4) continue;
    add(to, s.jogger ? s.pause + rand() * 0.6 : s.pause * (0.5 + rand()));
  }
  if (here !== far) add(far, 5 + rand() * 4);
  if (trips.length === 0) return s;
  return { ...s, trips, total: at };
}

/** Which person is out at `time`: the same slot gets a new person each time the itinerary starts over (they leave from the far end). */
export function personAt(s: Stroller, time: number): number {
  return s.total ? Math.floor((time + s.offset) / s.total) : 0;
}

function baseStrollers(place: PlaceId): Stroller[] {
  const ring: Stroller[] = RING_PLACES.includes(place) ? [{ route: RING, speed: 1, pause: 8, offset: 11, seed: 91 }, { route: [...RING].reverse(), speed: 1, pause: 8, offset: 83, seed: 98 }] : [];
  if (place !== 'park') return [...(OTHER[place] ?? []), ...ring];
  const list: Stroller[] = [];
  // From each other trailer's serving window to the plaza and back: someone queues there, then sits down.
  PARK_PADS.forEach((pad, i) => {
    const towards = Math.atan2(PARK_PLAZA.x - pad.x, PARK_PLAZA.z - pad.z);
    const window = { x: pad.x + Math.sin(towards) * 3.2, z: pad.z + Math.cos(towards) * 3.2 };
    list.push({ route: [window, { x: PARK_PLAZA.x + (i ? 2 : -2), z: PARK_PLAZA.z + 1.5 }], speed: 1.0, pause: 14, offset: i * 9, seed: 11 + i });
  });
  // Along each walk, one way and back.
  PARK_PATHS.forEach((line, i) => {
    list.push({ route: thin(line, 3), speed: 0.9 + 0.2 * (i % 2), pause: 6, offset: i * 23, seed: 31 + i * 7 });
  });
  // A second walker on the main walk, going the other way round.
  list.push({ route: thin(PARK_PATHS[0], 3).reverse(), speed: 1.15, pause: 4, offset: 40, seed: 77 });
  return [...list, ...ring];
}

export function routeLength(route: readonly Point[]): number {
  let n = 0;
  for (let i = 1; i < route.length; i++) n += dist(route[i - 1], route[i]);
  return n;
}

/** Where a stroller is at `time` seconds, which way it faces (yaw, 0 = towards −z) and whether it is walking. */
export function strollerAt(s: Stroller, time: number): Point & { yaw: number; walking: boolean } {
  if (s.trips && s.total) return tripAt(s, time);
  const len = routeLength(s.route);
  const walkTime = len / s.speed;
  const cycle = 2 * (walkTime + s.pause);
  let t = (time + s.offset) % cycle;
  let forward = true;
  if (t >= walkTime + s.pause) {
    forward = false;
    t -= walkTime + s.pause;
  }
  const walking = t < walkTime;
  const along = Math.min(len, t * s.speed);
  const route = forward ? s.route : [...s.route].reverse();
  let left = along;
  for (let i = 1; i < route.length; i++) {
    const seg = dist(route[i - 1], route[i]);
    if (left <= seg || i === route.length - 1) {
      const k = seg === 0 ? 0 : Math.min(1, left / seg);
      const a = route[i - 1];
      const b = route[i];
      const yaw = Math.atan2(-(b.x - a.x), -(b.z - a.z));
      // Everyone keeps to the right of their way (owner, 8 Dec 2026: walkers passed through each other): on the way back they use the other side.
      return { x: a.x + (b.x - a.x) * k + Math.cos(yaw) * LANE, z: a.z + (b.z - a.z) * k - Math.sin(yaw) * LANE, yaw, walking };
    }
    left -= seg;
  }
  return { ...route[0], yaw: 0, walking: false };
}

/** Along a trip, easing in and out: nobody goes from standing to full speed in a frame (the distance covered follows a trapezoid of speed). */
function tripAt(s: Stroller, time: number): Point & { yaw: number; walking: boolean } {
  const trips = s.trips!;
  const u = (time + s.offset) % s.total!;
  let trip = trips[0];
  for (const t of trips) if (u >= t.start) trip = t;
  const tau = u - trip.start;
  const { len, speed: v, ramp: A, move } = trip;
  const walking = tau < move;
  let along: number;
  if (!walking) along = len;
  else if (tau < A) along = (v * tau * tau) / (2 * A);
  else if (tau > move - A) along = len - (v * (move - tau) * (move - tau)) / (2 * A);
  else along = (v * A) / 2 + v * (tau - A);
  along = Math.min(len, Math.max(0, along));
  let left = along;
  const path = trip.path;
  const dirOf = (path: Point[], i: number) => {
    const a = path[i - 1];
    const b = path[i];
    const d = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    return { x: (b.x - a.x) / d, z: (b.z - a.z) / d };
  };
  // The lane is to the right of the way. At a corner (and when a new trip starts) it slides from one side to the other over a metre
  // instead of jumping (a sharp turn used to move the person a whole lane in one frame).
  const lane = (d: { x: number; z: number }) => {
    const yaw = Math.atan2(-d.x, -d.z);
    return { x: Math.cos(yaw) * LANE, z: -Math.sin(yaw) * LANE };
  };
  const W = 2.2;
  for (let i = 1; i < path.length; i++) {
    const seg = dist(path[i - 1], path[i]);
    if (left <= seg || i === path.length - 1) {
      const k = seg === 0 ? 0 : Math.min(1, left / seg);
      const a = path[i - 1];
      const b = path[i];
      // The way faces is smoothed between the corner directions at each end of the segment, so the lane (and the yaw) turns gradually.
      const vdir = (v: number) => {
        const p = v > 0 ? dirOf(path, v) : null;
        const n = v < path.length - 1 ? dirOf(path, v + 1) : null;
        const x = (p?.x ?? 0) + (n?.x ?? 0);
        const z = (p?.z ?? 0) + (n?.z ?? 0);
        const m = Math.hypot(x, z) || 1;
        return { x: x / m, z: z / m };
      };
      const d0 = vdir(i - 1);
      const d1 = vdir(i);
      const mx = d0.x + (d1.x - d0.x) * k;
      const mz = d0.z + (d1.z - d0.z) * k;
      const mm = Math.hypot(mx, mz) || 1;
      const cur = { x: mx / mm, z: mz / mm };
      const yaw = Math.atan2(-cur.x, -cur.z);
      let l = lane(cur);
      const mix = (from: { x: number; z: number }, t: number) => ({ x: from.x + (l.x - from.x) * t, z: from.z + (l.z - from.z) * t });
      // Corners are already rounded (`rounded`), so the lane turns gently on its own; only a new trip, which may start facing the other way, slides in.
      if (along < W) {
        const before = trips.indexOf(trip) > 0 ? trips[trips.indexOf(trip) - 1] : trips[trips.length - 1];
        l = mix(lane(dirOf(before.path, before.path.length - 1)), along / W);
      }
      return { x: a.x + (b.x - a.x) * k + l.x, z: a.z + (b.z - a.z) * k + l.z, yaw, walking };
    }
    left -= seg;
  }
  return { ...path[0], yaw: 0, walking: false };
}
