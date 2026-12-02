import { PALETTE, type PaletteKey } from './palette';

/**
 * The story's pixel-art backdrops (9.16, redone 2 Dec 2026: the owner wanted them alive, not a still picture): our own
 * art, drawn from rectangles on a 160×90 canvas and scaled up with sharp pixels, **redrawn a few times a second** with
 * stepped animation. The office goes through the afternoon, the evening and the night while the story is told: the sky
 * changes colour, the sun sets and the moon rises, windows light up, the clock's hands run, the spreadsheet scrolls
 * and a cursor blinks, colleagues work, walk about and leave one by one, the printer prints. The next morning the office
 * is full again and the player's things are packed in boxes beside the resignation letter.
 */
export const SCENE_W = 160;
export const SCENE_H = 90;

export type PixelScene = 'office-day' | 'office-evening' | 'office-night' | 'office-morning';

/** How far into the day each scene is (0 = afternoon, 1 = night); the picture eases towards it. */
export const SCENE_PHASE: Record<PixelScene, number> = { 'office-day': 0, 'office-evening': 0.55, 'office-night': 1, 'office-morning': 0 };

/** The clock on the wall runs from 15:30 (phase 0) to 18:42 (phase 1), in minutes. */
export const CLOCK_START = 15 * 60 + 30;
export const CLOCK_END = 18 * 60 + 42;
export const clockMinutes = (phase: number): number => CLOCK_START + (CLOCK_END - CLOCK_START) * Math.min(1, Math.max(0, phase));

/** What the picture needs to draw one frame. */
export type SceneState = {
  /** 0 afternoon … 1 night (eased by the caller). */
  phase: number;
  /** Seconds since the scene appeared (drives every loop). */
  time: number;
  /** The phone on the desk is ringing. */
  ringing?: boolean;
};

type Fill = (key: PaletteKey, x: number, y: number, w: number, h: number) => void;
type FillHex = (hex: string, x: number, y: number, w: number, h: number) => void;

/** A small seeded random, so the city's lit windows are the same every time. */
function seeded(seed: number) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}

const hex = (c: string): [number, number, number] => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
/** A colour part-way between two (t 0–1), as #rrggbb. */
function mixHex(a: string, b: string, t: number): string {
  const [ar, ag, ab] = hex(a);
  const [br, bg, bb] = hex(b);
  const k = Math.min(1, Math.max(0, t));
  const to = (x: number, y: number) => Math.round(x + (y - x) * k).toString(16).padStart(2, '0');
  return `#${to(ar, br)}${to(ag, bg)}${to(ab, bb)}`;
}
/** A colour along a list of stops spread evenly over 0–1. */
function along(stops: string[], t: number): string {
  const x = Math.min(0.9999, Math.max(0, t)) * (stops.length - 1);
  const i = Math.floor(x);
  return mixHex(stops[i], stops[i + 1], x - i);
}

const SKY = ['#8cc4e6', '#a9d0e4', '#f2b27a', '#c47c8c', '#3a4262', '#2c3640'];
const SKY_WALL = ['#cfe0d8', '#c9d6cc', '#d9b79a', '#8a7a86', '#4c6170', '#4c6170'];

/** A person, 8 px wide and 18 tall: head, hair, shirt, trousers, and a walking or typing frame. `dir` is 1 (right) or −1. */
function person(f: FillHex, x: number, y: number, look: { skin: string; hair: string; shirt: string; legs: string }, frame: number, dir: number, mode: 'walk' | 'stand' | 'type' = 'walk') {
  const px = Math.round(x);
  const py = Math.round(y);
  f(look.hair, px + 2, py, 5, 2);
  f(look.skin, px + 2, py + 2, 5, 4);
  f(look.hair, dir > 0 ? px + 2 : px + 5, py + 2, 2, 2);
  f(look.shirt, px + 1, py + 6, 7, 6);
  const step = mode === 'walk' ? frame % 2 : 0;
  f(look.legs, px + 2, py + 12, 2, 5 - step);
  f(look.legs, px + 5, py + 12, 2, 4 + step);
  f('#2b1d19', px + 2, py + 17 - step, 3, 1);
  f('#2b1d19', px + 5, py + 16 + step, 3, 1);
  if (mode === 'type') {
    f(look.skin, px + 7, py + 8 + (frame % 2), 3, 1);
    f(look.shirt, px + 6, py + 7, 2, 2);
  } else {
    f(look.shirt, px, py + 7 + (frame % 2 && mode === 'walk' ? 1 : 0), 1, 4);
    f(look.skin, px, py + 11, 1, 1);
  }
}

const CAST = [
  { skin: '#f2c9a2', hair: '#4a2c22', shirt: '#b1532f', legs: '#2c3640' },
  { skin: '#d39c74', hair: '#2b1d19', shirt: '#4c6170', legs: '#4a2c22' },
  { skin: '#a86b4a', hair: '#2b1d19', shirt: '#d9783d', legs: '#2f3b25' },
  { skin: '#f2c9a2', hair: '#eda552', shirt: '#2b9c8e', legs: '#2c3640' },
  { skin: '#80503a', hair: '#2b1d19', shirt: '#a5494f', legs: '#6e4430' },
  { skin: '#d39c74', hair: '#6e4430', shirt: '#f6e7c8', legs: '#4c6170' },
];

/** Colleagues: where they work or walk, and when (phase) they go home. */
const COLLEAGUES: { look: number; leaves: number; kind: 'desk' | 'walk' | 'print'; from: number; to: number; y: number; speed: number }[] = [
  { look: 0, leaves: 0.3, kind: 'walk', from: 2, to: 36, y: 66, speed: 7 },
  { look: 1, leaves: 0.5, kind: 'walk', from: 118, to: 154, y: 68, speed: 5 },
  { look: 2, leaves: 0.7, kind: 'desk', from: 128, to: 128, y: 58, speed: 0 },
  { look: 3, leaves: 0.4, kind: 'print', from: 6, to: 6, y: 64, speed: 0 },
  { look: 4, leaves: 0.85, kind: 'walk', from: 0, to: 40, y: 72, speed: 4 },
];

/** The scene's office, one frame. */
function office(ctx: CanvasRenderingContext2D, state: SceneState, morning: boolean) {
  const f: Fill = (key, x, y, w, h) => {
    ctx.fillStyle = PALETTE[key];
    ctx.fillRect(x, y, w, h);
  };
  const h: FillHex = (color, x, y, w, ht) => {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), w, ht);
  };
  const phase = morning ? 0 : state.phase;
  const step = Math.floor(state.time * 8); // the whole picture moves in 8 steps a second
  const dusk = Math.min(1, phase / 0.9);

  // The wall and the big window: the sky changes with the day.
  h(along(SKY_WALL, phase * 0.9 + (morning ? 0 : 0)), 0, 0, SCENE_W, 62);
  h(morning ? '#9fd0e8' : along(SKY, phase), 14, 6, 92, 44);
  // The sun crosses and sets; the moon comes up. A few clouds drift.
  const sunX = 30 + phase * 70;
  const sunY = 14 + Math.max(0, phase - 0.4) * 60 + Math.sin(phase * 3) * 2;
  if (morning || phase < 0.85) {
    h(morning ? '#f5cd78' : mixHex('#f5e08a', '#e9703a', Math.max(0, phase - 0.3) * 1.6), morning ? 84 : sunX, morning ? 12 : sunY, 10, 10);
    h(morning ? '#fff2b8' : mixHex('#fff6c8', '#f5a05a', Math.max(0, phase - 0.3) * 1.6), (morning ? 84 : sunX) + 2, (morning ? 12 : sunY) + 2, 6, 6);
  }
  if (!morning && phase > 0.6) {
    const my = 34 - (phase - 0.6) * 55;
    h('#d8d0c4', 89, my, 6, 8);
    h('#d8d0c4', 88, my + 1, 8, 6);
    h('#a59e94', 92, my + 3, 2, 2);
  }
  if (!morning) {
    const clouds: [number, number][] = [[20, 16], [58, 24], [82, 12]];
    for (const [cx, cy] of clouds) {
      const x = 14 + ((cx + state.time * 1.5) % 100);
      if (x > 100) continue;
      const col = mixHex('#ffffff', '#4a5878', dusk);
      h(col, x, cy, 9, 2);
      h(col, x + 2, cy - 1, 5, 1);
    }
    // Stars, twinkling.
    if (phase > 0.55) {
      for (const [sx, sy, o] of [[22, 9, 0], [40, 13, 3], [60, 8, 5], [75, 16, 1], [100, 12, 7], [30, 20, 2]] as const) {
        if (((step + o) % 9) < 7) h(mixHex('#2c3640', '#f5cd78', (phase - 0.55) * 2.2), sx, sy, 1, 1);
      }
    }
  }
  // City blocks with windows: they light up as it gets dark, and light by light go out again late at night.
  const rand = seeded(morning ? 7 : 3);
  const blocks: [number, number, number][] = [[14, 30, 14], [28, 22, 12], [40, 34, 16], [56, 18, 10], [66, 28, 14], [80, 24, 12], [92, 32, 14]];
  for (const [x, top, w] of blocks) {
    h(morning ? '#86a6ac' : mixHex('#86a6ac', '#2b1d19', dusk), x, top, w, 50 - top);
    for (let wy = top + 3; wy < 48; wy += 4) {
      for (let wx = x + 2; wx < x + w - 2; wx += 3) {
        const threshold = rand();
        const lit = morning ? threshold < 0.15 : threshold < phase * 0.55 + 0.05;
        if (lit) h(morning ? '#cfe0d8' : '#f5cd78', wx, wy, 1, 2);
        else h(morning ? '#4c6170' : mixHex('#6a8c92', '#1a1210', dusk), wx, wy, 1, 2);
      }
    }
  }
  // The window frame and the blinds' cord.
  f('x', 12, 4, 96, 2);
  f('x', 12, 50, 96, 2);
  f('x', 12, 4, 2, 48);
  f('x', 106, 4, 2, 48);
  f('x', 58, 4, 2, 48);
  for (let x = 14; x < 106; x += 2) h(morning ? '#d8d0c4' : mixHex('#d8d0c4', '#a59e94', dusk), x, 6, 1, 3);

  // The wall clock: its hands run (the minutes go by in the story's time).
  f('k', 122, 7, 12, 14);
  f('k', 121, 8, 14, 12);
  f('8', 123, 8, 10, 12);
  f('8', 122, 9, 12, 10);
  const minutes = morning ? 9 * 60 + 10 + (step % 8) / 8 : clockMinutes(phase) + (state.time % 1);
  const hand = (len: number, angle: number, key: PaletteKey) => {
    for (let i = 0; i <= len; i++) f(key, 128 + Math.round(Math.sin(angle) * i), 14 - Math.round(Math.cos(angle) * i), 1, 1);
  };
  hand(3, ((minutes / 60) % 12) * (Math.PI / 6), 'k');
  hand(4, (minutes % 60) * (Math.PI / 30), 'r');
  f('k', 128, 14, 1, 1);

  // A pin board with sticky notes.
  f('4', 116, 26, 30, 20);
  f('3', 116, 45, 30, 1);
  for (const [x, y, k] of [[119, 29, 'Y'], [127, 28, 'p'], [136, 31, 'C'], [121, 37, 'L'], [131, 38, 'Y']] as [number, number, PaletteKey][]) f(k, x, y, 6, 5);

  // The carpet.
  h(morning ? '#a59e94' : mixHex('#a59e94', '#6f6a66', dusk), 0, 62, SCENE_W, 28);
  for (let x = 0; x < SCENE_W; x += 8) h(morning ? '#d8d0c4' : mixHex('#d8d0c4', '#a59e94', dusk), x, 70 + ((x / 8) % 2) * 6, 3, 1);

  // Colleagues (they leave one by one as the evening goes; the morning office is full again).
  const staff = morning
    ? COLLEAGUES.map((c) => ({ ...c, leaves: 2 }))
    : COLLEAGUES;
  if (morning) {
    staff.push({ look: 5, leaves: 2, kind: 'walk', from: 44, to: 110, y: 74, speed: 6 }, { look: 1, leaves: 2, kind: 'walk', from: 150, to: 100, y: 78, speed: 5 }, { look: 3, leaves: 2, kind: 'desk', from: 2, to: 2, y: 58, speed: 0 });
  }
  for (const c of staff) {
    const look = CAST[c.look];
    if (phase >= c.leaves) continue;
    const leaving = phase > c.leaves - 0.07; // walking out through the door on the right
    if (c.kind === 'walk' || leaving) {
      const span = Math.abs(c.to - c.from) || 1;
      const t = (state.time * c.speed) % (span * 2);
      const px = leaving ? Math.min(SCENE_W, c.from + ((phase - (c.leaves - 0.07)) / 0.07) * (SCENE_W - c.from)) : c.from + (t < span ? t : span * 2 - t);
      const dir = leaving ? 1 : t < span ? 1 : -1;
      if (!(leaving && px >= SCENE_W - 1)) person(h, px, c.y, look, step >> 1, c.to >= c.from ? dir : -dir);
    } else if (c.kind === 'desk') {
      // Sitting at a small desk, typing, with a glowing screen.
      h('#6e4430', c.from - 4, c.y + 10, 20, 2);
      h('#4a2c22', c.from - 2, c.y + 12, 2, 12);
      h('#2b1d19', c.from + 6, c.y + 2, 11, 8);
      h(phase > 0.4 ? '#9fd8ff' : '#cfe0d8', c.from + 7, c.y + 3, 9, 6);
      person(h, c.from, c.y, look, step >> 1, 1, 'type');
    } else {
      // At the printer: pages slide out now and then.
      h('#a59e94', c.from + 10, c.y + 8, 14, 9);
      h('#6f6a66', c.from + 10, c.y + 8, 14, 2);
      h('#fff6e3', c.from + 13, c.y + 4 - (step % 6 < 3 ? 1 : 0), 8, 5);
      person(h, c.from, c.y, look, step >> 2, 1, 'stand');
    }
  }

  // The desk.
  f('2', 18, 60, 104, 4);
  f('1', 18, 64, 104, 2);
  f('1', 22, 66, 4, 22);
  f('1', 114, 66, 4, 22);

  // The monitor: the grey spreadsheet. The rows scroll, numbers appear, a cursor blinks, the total at the bottom ticks.
  f('k', 44, 30, 40, 26);
  h(morning ? '#d8d0c4' : mixHex('#cfe0d8', '#9fd8ff', dusk), 46, 32, 36, 22);
  const line = morning ? '#a59e94' : mixHex('#a8c0c8', '#5d9fd1', dusk);
  const scroll = Math.floor(state.time * 2);
  for (let row = 0; row < 6; row++) {
    const y = 35 + row * 3;
    h(line, 46, y, 36, 1);
    for (let col = 0; col < 4; col++) {
      const seed = (row + scroll) * 7 + col * 13;
      const width = 2 + ((seed * 2654435761) >>> 0) % 5;
      h(morning ? '#6f6a66' : mixHex('#4c6170', '#2c4a6a', dusk), 47 + col * 9, y - 2, width, 1);
    }
  }
  for (let x = 54; x < 82; x += 9) h(line, x, 32, 1, 22);
  h(morning ? '#6f6a66' : mixHex('#a8c0c8', '#5d9fd1', dusk), 46, 32, 36, 3);
  if (step % 6 < 3) f('Y', 55 + (Math.floor(state.time / 3) % 3) * 9, 38 + (Math.floor(state.time / 2) % 4) * 3, 8, 2); // the blinking cursor cell
  f('k', 62, 56, 4, 4);
  f('k', 56, 59, 16, 1);

  // Keyboard (the keys move as the player types), mug with steam, papers, a desk lamp.
  f('X', 50, 58, 26, 2);
  if (!morning && step % 4 < 2) f('8', 52 + (step % 5) * 4, 58, 2, 1);
  f('8', 90, 54, 6, 6);
  f('8', 96, 55, 2, 3);
  f('3', 91, 55, 4, 1);
  if (!morning) for (let i = 0; i < 2; i++) h('#fff6e3', 92 + ((step + i * 3) % 3), 52 - ((step + i * 2) % 5), 1, 1);
  f('8', 24, 56, 14, 4);
  f('7', 26, 54, 14, 2);
  f('k', 104, 40, 2, 20);
  f('k', 100, 58, 10, 2);
  f('y', 98, 36, 12, 6);
  if (phase > 0.3 || morning) {
    // The desk lamp's glow grows as it gets dark.
    h(mixHex('#eda552', '#f5cd78', 0.5), 96, 42, 16, 2);
    if (!morning) for (let i = 0; i < 8; i++) h(`rgba(245,205,120,${0.05 + (phase - 0.3) * 0.12})`, 90 - i, 44, 30 + i * 2, 2 + i);
  }

  // The phone on the desk: it lies dark, then buzzes and lights up when Grandpa calls.
  const shake = state.ringing ? (step % 2 ? 1 : -1) : 0;
  f('k', 62 + shake, 53, 7, 5);
  h(state.ringing ? (step % 4 < 2 ? '#f5cd78' : '#fff6e3') : '#4c6170', 63 + shake, 54, 5, 3);
  if (state.ringing) {
    for (const [dx, dy] of [[-3, 52], [-5, 55], [8, 52], [10, 55]]) f('Y', 62 + dx, dy, 1, 2);
  }

  // A plant in the corner.
  f('3', 140, 70, 10, 12);
  f('2', 140, 70, 10, 2);
  for (const [x, y, w, ht] of [[138, 58, 6, 12], [143, 52, 5, 18], [147, 60, 6, 10]]) f('G', x, y, w, ht);
  f('l', 144, 54, 2, 10);

  if (morning) {
    // The resignation: three packed boxes of the player's things, and the letter on the desk (it shimmers: it can be read).
    f('5', 70, 50, 16, 10);
    f('4', 70, 50, 16, 2);
    f('6', 76, 48, 4, 2);
    f('t', 73, 44, 5, 6); // a mug and a plant peeping out
    f('G', 81, 42, 4, 8);
    f('l', 82, 40, 2, 4);
    f('5', 8, 76, 18, 10);
    f('4', 8, 76, 18, 2);
    f('8', 12, 72, 8, 4); // a framed photo
    f('B', 14, 73, 4, 2);
    f('5', 30, 78, 14, 8);
    f('4', 30, 78, 14, 2);
    f('o', 33, 74, 6, 4); // books
    f('Y', 40, 75, 2, 3);
    f('8', 28, 52, 16, 9); // the letter
    f('k', 27, 51, 18, 1);
    f('k', 27, 61, 18, 1);
    f('k', 27, 52, 1, 9);
    f('k', 44, 52, 1, 9);
    for (let y = 54; y < 60; y += 2) f('x', 30, y, 10 + (y % 3), 1);
    if (step % 6 < 3) f('Y', 27, 50, 2, 2);
  }

  // Night falls over the room: a navy veil, lifted round the desk lamp and the screen.
  if (!morning && phase > 0.15) {
    ctx.fillStyle = `rgba(20,24,44,${Math.min(0.42, (phase - 0.15) * 0.5)})`;
    ctx.fillRect(0, 0, SCENE_W, SCENE_H);
  }
}

/** Draw one frame of a scene into a canvas (sized to the scene's pixels; CSS scales it up). */
export function drawScene(canvas: HTMLCanvasElement, scene: PixelScene, state: SceneState = { phase: SCENE_PHASE[scene], time: 0 }): void {
  if (canvas.width !== SCENE_W) canvas.width = SCENE_W;
  if (canvas.height !== SCENE_H) canvas.height = SCENE_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  office(ctx, state, scene === 'office-morning');
}
