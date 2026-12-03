/**
 * The story's pixel-art backdrops (9.16, redone 2 Dec 2026: the owner wanted them alive, not a still picture): our own
 * art, drawn from rectangles on a 320×180 canvas and scaled up with sharp pixels, **redrawn a few times a second** with
 * stepped animation. The office goes through the afternoon, the evening and the night while the story is told: the sky
 * changes colour, the sun sets and the moon rises, windows light up, the clock's hands run, the spreadsheet scrolls
 * and a cursor blinks, colleagues work, walk about and leave one by one, the printer prints. The next morning the office
 * is full again and the player's things are packed in boxes beside the resignation letter.
 */
export const SCENE_W = 320;
export const SCENE_H = 180;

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

// ── The room (owner, 3 Dec 2026: the old picture was a flat wall with a huge desk and tiny people; make it a real open-plan
// office like a photo of one). One-point perspective, seen from the player's own desk at the front: a ceiling with light
// panels, a back wall with windows, a clock and the exit door, two side walls with windows and shelves, a polished
// aisle down the middle between rows of cubicles (a frosted partition, a monitor and a chair each, people in proportion:
// a standing person is about twice as tall as a desk), and the player's desk across the foreground. ──
const VPX = 160; // the aisle's vanishing line
/** How big things are at a floor line y (1 at y = 102). */
const scaleAt = (y: number) => Math.max(0.2, (y - 56) / 46);
/** The floor lines the cubicle rows stand on, back to front. */
const ROW_Y = [90, 102, 118, 140];

type Look = { skin: string; hair: string; shirt: string; legs: string };

/** A standing or walking person with their feet at (cx, footY): 44 px tall at scale 1. `back`: seen from behind. */
function human(h: FillHex, cx: number, footY: number, s: number, look: Look, frame: number, back: boolean): void {
  const R = (c: string, x: number, y: number, w: number, ht: number) => h(c, Math.round(cx + x * s), Math.round(footY - y * s), Math.max(1, Math.round(w * s)), Math.max(1, Math.round(ht * s)));
  const swing = frame % 2 ? 1 : -1;
  // Legs and shoes.
  R(look.legs, -5, 22, 4, 22 - 2 + swing);
  R(look.legs, 1, 22, 4, 22 - 2 - swing);
  R('#2b1d19', -6, 2 - swing, 5, 2);
  R('#2b1d19', 1, 2 + swing, 5, 2);
  // Torso, arms (swinging), neck, head, hair.
  R(look.shirt, -7, 37, 14, 16);
  R(look.shirt, -9, 36, 3, 13 - swing);
  R(look.shirt, 6, 36, 3, 13 + swing);
  R(look.skin, -9, 23 - swing, 3, 3);
  R(look.skin, 6, 23 + swing, 3, 3);
  R(look.skin, -2, 39, 4, 2);
  R(back ? look.hair : look.skin, -4, 46, 8, 8);
  R(look.hair, -4, 46, 8, back ? 8 : 3);
  if (!back) {
    R('#2b1d19', -2, 42, 1, 1);
    R('#2b1d19', 1, 42, 1, 1);
  }
}

/** A cubicle: a frosted partition, a chair, the person (head and shoulders above the desk) and the desk with its monitor. */
function cubicle(h: FillHex, cx: number, baseY: number, look: Look | null, screen: string | null, mug: boolean): void {
  const s = scaleAt(baseY);
  const R = (c: string, x: number, y: number, w: number, ht: number) => h(c, Math.round(cx + x * s), Math.round(baseY - y * s), Math.max(1, Math.round(w * s)), Math.max(1, Math.round(ht * s)));
  // Partition behind the desk, with a metal frame.
  R('#8d9ea3', -26, 36, 52, 12);
  R('#b7c6c8', -25, 35, 50, 10);
  R('#8d9ea3', -26, 36, 52, 1);
  // The chair back, the person, the desk.
  R('#3b4650', -6, 30, 12, 12);
  if (look) {
    R(look.shirt, -7, 33, 14, 9);
    R(look.skin, -3, 40, 6, 6);
    R(look.hair, -3, 41, 6, 2);
    R(look.hair, -3, 40, 1, 4);
  }
  // The desk: top surface, front edge, a drawer pedestal on one side and a modesty panel.
  R('#c89e6a', -23, 26, 46, 6);
  R('#a67a4c', -23, 20, 46, 3);
  R('#7a5a3c', -23, 17, 46, 1);
  R('#6a4a30', -23, 17, 3, 17);
  R('#6a4a30', 20, 17, 3, 17);
  R('#8a6a48', 8, 17, 12, 17);
  R('#6a4a30', 8, 17, 12, 1);
  R('#c9b080', 13, 12, 3, 1);
  R('#8a6a48', -20, 17, 28, 10);
  // The monitor seen from behind: a dark case with a glow at its edge when it is on; the stand; a keyboard's edge.
  R('#2f363c', -9, 34, 18, 11);
  R('#464f56', -8, 33, 16, 9);
  if (screen) {
    R(screen, -9, 32, 1, 8);
    R(screen, 8, 32, 1, 8);
    R(screen, -8, 34, 16, 1);
  }
  R('#2f363c', -2, 25, 4, 3);
  if (mug) R('#f4f1ea', 12, 29, 4, 4);
  R('#e0d6c0', -18, 28, 7, 2);
}

/** The cubicle columns: the centre x of a desk in a row on one side of the aisle (−1 left, 1 right). */
const deskX = (side: number, baseY: number) => VPX + side * 62 * scaleAt(baseY);

/** Colleagues: which cubicle they sit in, and when (phase) they go home. */
const CUBICLES: { side: -1 | 1; row: number; look: number; leaves: number }[] = [
  { side: 1, row: 0, look: 2, leaves: 0.7 },
  { side: 1, row: 1, look: 1, leaves: 0.5 },
  { side: 1, row: 2, look: 0, leaves: 0.3 },
  { side: -1, row: 3, look: 3, leaves: 0.85 },
  { side: -1, row: 0, look: 4, leaves: 0.6 },
  { side: -1, row: 2, look: 5, leaves: 0.4 },
  { side: -1, row: 1, look: 3, leaves: -1 }, // an empty one that is full in the morning (see `morning`)
];

export const CAST = [
  { skin: '#f2c9a2', hair: '#4a2c22', shirt: '#b1532f', legs: '#2c3640' },
  { skin: '#d39c74', hair: '#2b1d19', shirt: '#4c6170', legs: '#4a2c22' },
  { skin: '#a86b4a', hair: '#2b1d19', shirt: '#d9783d', legs: '#2f3b25' },
  { skin: '#f2c9a2', hair: '#eda552', shirt: '#2b9c8e', legs: '#2c3640' },
  { skin: '#80503a', hair: '#2b1d19', shirt: '#a5494f', legs: '#6e4430' },
  { skin: '#d39c74', hair: '#6e4430', shirt: '#f6e7c8', legs: '#4c6170' },
] as const;

/** The resignation letter in the morning picture (scene pixels): it can be tapped to read it. */
export const LETTER_RECT = { x: 128, y: 126, w: 50, h: 17 };

/** The scene's office, one frame. */
function office(ctx: CanvasRenderingContext2D, state: SceneState, morning: boolean) {
  const h: FillHex = (color, x, y, w, ht) => {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), w, ht);
  };
  const phase = morning ? 0 : state.phase;
  const step = Math.floor(state.time * 8); // the whole picture moves in 8 steps a second
  const dusk = Math.min(1, phase / 0.9);
  /** A colour of the day, darkening as the evening goes. */
  const tone = (day: string, night: string) => mixHex(day, night, dusk);
  const line = (color: string, x0: number, y0: number, x1: number, y1: number) => {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
    for (let i = 0; i <= n; i++) h(color, x0 + ((x1 - x0) * i) / (n || 1), y0 + ((y1 - y0) * i) / (n || 1), 1, 1);
  };
  /** A vertical strip of a side wall: x columns xa..xb, filled between two fractions of the wall's height there. */
  const wallStrip = (side: -1 | 1, xa: number, xb: number, f0: number, f1: number, color: string) => {
    for (let x = xa; x < xb; x++) {
      const d = side < 0 ? x : SCENE_W - 1 - x; // distance in from the screen edge (0…70)
      const top = 14 * (d / 70);
      const bottom = 125 - 45 * (d / 70);
      const hgt = bottom - top;
      h(color, x, top + hgt * f0, 1, Math.max(1, Math.round(hgt * (f1 - f0))));
    }
  };

  // ── Ceiling with light panels and ducts ──
  h(tone('#d3d9cf', '#3b4552'), 0, 0, SCENE_W, 14);
  for (let y = 0; y < 14; y++) {
    const half = 160 - (90 * y) / 14; // 160 at the top, 70 at the back wall
    h(tone('#e6e2d6', '#3a3f4a'), VPX - half, y, half * 2, 1);
  }
  for (let r = 0; r < 4; r++) {
    const y0 = 1 + r * 3 + r * r * 0.4;
    const w = 150 - r * 28;
    const lamp = tone('#fffbe8', '#f5cd78');
    for (const side of [-1, 1]) h(lamp, VPX + side * (w * 0.55) - (side < 0 ? w * 0.34 : 0), y0, w * 0.34, 2);
    h(lamp, VPX - w * 0.17, y0, w * 0.34, 2);
  }

  // ── Back wall, its window band, the clock and the exit door ──
  h(along(SKY_WALL, phase * 0.9), 70, 14, 180, 66);
  // The sky across all the window panes (the sun crosses, the moon rises, clouds drift), city blocks with lit windows.
  const wx0 = 80;
  const wx1 = 240;
  const wy0 = 34;
  const wy1 = 66;
  h(morning ? '#9fd0e8' : along(SKY, phase), wx0, wy0, wx1 - wx0, wy1 - wy0);
  const sunX = wx0 + 8 + phase * 130;
  const sunY = wy0 + 3 + Math.max(0, phase - 0.4) * 38 + Math.sin(phase * 3) * 1.5;
  if (morning || phase < 0.85) {
    const sc = morning ? '#f5cd78' : mixHex('#f5e08a', '#e9703a', Math.max(0, phase - 0.3) * 1.6);
    h(sc, morning ? 214 : sunX, morning ? 38 : sunY, 8, 8);
    h(morning ? '#fff2b8' : mixHex('#fff6c8', '#f5a05a', Math.max(0, phase - 0.3) * 1.6), (morning ? 214 : sunX) + 2, (morning ? 38 : sunY) + 2, 4, 4);
  }
  if (!morning && phase > 0.6) {
    const my = wy1 - 14 - (phase - 0.6) * 24;
    h('#d8d0c4', 100, my, 5, 7);
    h('#d8d0c4', 99, my + 1, 7, 5);
    h('#a59e94', 102, my + 3, 2, 2);
  }
  if (!morning) {
    for (const [cx, cy] of [[10, 38], [60, 45], [110, 40]] as const) {
      const x = wx0 + ((cx + state.time * 1.5) % 150);
      const col = mixHex('#ffffff', '#4a5878', dusk);
      h(col, x, cy, 9, 2);
      h(col, x + 2, cy - 1, 5, 1);
    }
    if (phase > 0.55) {
      for (const [sx, sy, o] of [[92, 38, 0], [120, 42, 3], [188, 37, 5], [232, 44, 1], [150, 40, 7]] as const) {
        if ((step + o) % 9 < 7) h(mixHex('#2c3640', '#f5cd78', (phase - 0.55) * 2.2), sx, sy, 1, 1);
      }
    }
  }
  const rand = seeded(morning ? 7 : 3);
  const blocks: [number, number, number][] = [[80, 52, 14], [95, 47, 12], [108, 54, 16], [126, 49, 10], [182, 50, 12], [196, 45, 14], [212, 52, 12], [226, 48, 14]];
  for (const [x, top, w] of blocks) {
    h(morning ? '#86a6ac' : tone('#86a6ac', '#2b1d19'), x, top, w, wy1 - top);
    for (let wy = top + 2; wy < wy1 - 2; wy += 3) {
      for (let wx = x + 2; wx < x + w - 2; wx += 3) {
        const t = rand();
        const lit = morning ? t < 0.15 : t < phase * 0.55 + 0.05;
        if (lit) h(morning ? '#cfe0d8' : '#f5cd78', wx, wy, 1, 1);
      }
    }
  }
  // The wall between the two window groups, the mullions, the sill and the radiators.
  h(along(SKY_WALL, phase * 0.9), 140, wy0, 40, wy1 - wy0);
  for (const x of [wx0 - 2, 109, 139, 180, 209, wx1]) h(tone('#6f6a66', '#2c3036'), x, wy0 - 1, 2, wy1 - wy0 + 2);
  h(tone('#6f6a66', '#2c3036'), wx0 - 2, wy0 - 2, wx1 - wx0 + 4, 2);
  h(tone('#e8e4d8', '#4a4f5a'), wx0 - 3, wy1 + 1, wx1 - wx0 + 6, 3);
  h(tone('#d8d4c8', '#3a3f4a'), 70, 74, 180, 6); // the skirting
  for (let x = 84; x < 138; x += 4) h(tone('#bdb8a8', '#30343e'), x, 68, 2, 6);
  for (let x = 184; x < 238; x += 4) h(tone('#bdb8a8', '#30343e'), x, 68, 2, 6);
  // The clock above the door: its hands run (the minutes go by in the story's time).
  h('#2b1d19', 151, 17, 18, 18);
  h('#fff6e3', 152, 18, 16, 16);
  h('#2b1d19', 150, 19, 1, 14);
  h('#2b1d19', 169, 19, 1, 14);
  h('#fff6e3', 152, 18, 16, 16);
  for (const [dx, dy] of [[0, -6], [6, 0], [0, 6], [-6, 0]]) h('#2b1d19', 160 + dx, 26 + dy, 1, 1);
  const minutes = morning ? 9 * 60 + 10 + (step % 8) / 8 : clockMinutes(phase) + (state.time % 1);
  const hand = (len: number, angle: number, color: string) => {
    for (let i = 0; i <= len; i++) h(color, 160 + Math.round(Math.sin(angle) * i), 26 - Math.round(Math.cos(angle) * i), 1, 1);
  };
  hand(4, ((minutes / 60) % 12) * (Math.PI / 6), '#2b1d19');
  hand(6, (minutes % 60) * (Math.PI / 30), '#7c3424');
  h('#2b1d19', 160, 26, 1, 1);
  // The exit door with its green sign.
  h('#2b9c8e', 152, 38, 16, 5);
  h('#fff6e3', 154, 40, 12, 1);
  h(tone('#8a6a48', '#30343e'), 146, 45, 28, 35);
  h(tone('#a67a4c', '#3a3f4a'), 148, 47, 11, 33);
  h(tone('#a67a4c', '#3a3f4a'), 161, 47, 11, 33);
  h(tone('#8d9ea3', '#4a525c'), 150, 51, 7, 12);
  h(tone('#8d9ea3', '#4a525c'), 163, 51, 7, 12);
  h('#c9c3b0', 157, 64, 1, 6);
  h('#c9c3b0', 162, 64, 1, 6);

  // ── Side walls: a row of windows to the city, shelves and a pin board on the right ──
  for (const side of [-1, 1] as const) {
    wallStrip(side, side < 0 ? 0 : SCENE_W - 70, side < 0 ? 70 : SCENE_W, 0, 1, tone('#d3d9cf', '#3b4552'));
    // The skirting.
    wallStrip(side, side < 0 ? 0 : SCENE_W - 70, side < 0 ? 70 : SCENE_W, 0.93, 1, tone('#bdb8a8', '#2c3036'));
  }
  const winSky = morning ? '#9fd0e8' : along(SKY, phase);
  for (const [xa, xb] of [[4, 20], [26, 42], [48, 64]] as const) {
    wallStrip(-1, xa - 1, xb + 1, 0.16, 0.7, tone('#8a8f94', '#22262c'));
    wallStrip(-1, xa, xb, 0.19, 0.67, winSky);
    wallStrip(-1, xa, xb, 0.5, 0.67, morning ? '#86a6ac' : tone('#86a6ac', '#1a1210'));
    wallStrip(-1, xa, xb, 0.67, 0.7, tone('#e8e4d8', '#4a4f5a'));
  }
  // Right wall: shelves with binders, a notice board, and a plant at the near end.
  for (const [xa, xb] of [[SCENE_W - 64, SCENE_W - 46], [SCENE_W - 42, SCENE_W - 24]] as const) {
    wallStrip(1, xa, xb, 0.2, 0.62, tone('#a67a4c', '#3a2c20'));
    for (const [f0, f1] of [[0.3, 0.32], [0.45, 0.47], [0.6, 0.62]] as const) wallStrip(1, xa, xb, f0, f1, tone('#6a4a30', '#2a2018'));
    const binders = ['#b1532f', '#2b9c8e', '#eda552', '#4c6170', '#a5494f'];
    for (let x = xa + 1; x < xb - 1; x += 3) {
      wallStrip(1, x, x + 2, 0.34, 0.45, binders[(x * 7) % 5]);
      wallStrip(1, x, x + 2, 0.5, 0.6, binders[(x * 3 + 1) % 5]);
    }
  }
  wallStrip(1, SCENE_W - 20, SCENE_W - 6, 0.2, 0.55, '#b98154');
  for (const [x, f, color] of [[SCENE_W - 18, 0.25, '#f5cd78'], [SCENE_W - 13, 0.3, '#d98c7f'], [SCENE_W - 18, 0.4, '#a2ad5c'], [SCENE_W - 12, 0.42, '#f5cd78']] as const) wallStrip(1, x, x + 4, f, f + 0.08, color);

  // ── The floor: carpet with a polished aisle down the middle, tile lines running to the vanishing point ──
  h(tone('#8f9aa0', '#4a525c'), 0, 80, SCENE_W, 100);
  for (let y = 80; y < 180; y++) {
    const left = 70 - (70 * (y - 80)) / 45; // the wall's foot runs out to the screen edge by y = 125
    if (left > 0) {
      h(tone('#8f9aa0', '#4a525c'), 0, y, 70, 1);
    }
  }
  // The aisle: a lighter polished strip, narrowing towards the door.
  for (let y = 80; y < 180; y++) {
    const half = 12 + (y - 80) * 0.62;
    h(tone('#cfd3cc', '#5b626c'), VPX - half, y, half * 2, 1);
    h(tone('#b8bdb6', '#4a525c'), VPX - half, y, 1, 1);
    h(tone('#b8bdb6', '#4a525c'), VPX + half - 1, y, 1, 1);
  }
  // The side walls' foot: the carpet starts where the wall ends (below the wall's bottom edge).
  for (let x = 0; x < 70; x++) {
    for (const side of [-1, 1] as const) {
      const d = x;
      const bottom = 125 - 45 * (d / 70);
      const sx = side < 0 ? x : SCENE_W - 1 - x;
      h(tone('#8f9aa0', '#4a525c'), sx, bottom, 1, 2);
    }
  }
  for (let k = -5; k <= 5; k++) line(tone('#7e898f', '#3d444e'), VPX + k * 6, 81, VPX + k * 34, 179);
  for (let y = 84, gap = 4; y < 180; y += gap, gap += 1.1) line(tone('#7e898f', '#3d444e'), 70 - (y - 80) * 1.4, y, SCENE_W - 70 + (y - 80) * 1.4, y);

  // ── The cubicles, back to front, with their people ──
  const staff = CUBICLES.map((c) => ({ ...c, leaves: morning ? 2 : c.leaves }));
  type Slot = { side: -1 | 1; row: number; c: (typeof staff)[number] | null };
  const slots: Slot[] = [];
  for (let row = 0; row < 4; row++) {
    for (const side of [-1, 1] as const) {
      if (side > 0 && row === 3) continue; // the copier corner stands here
      slots.push({ side, row, c: staff.find((c) => c.side === side && c.row === row) ?? null });
    }
  }
  /** Who walks the aisle now: people on their way home (from their cubicle to the door), and a few who stroll. */
  const walkers: { look: Look; x: number; y: number; frame: number; back: boolean }[] = [];
  for (const c of staff) {
    const gone = phase >= c.leaves;
    const leaveStart = c.leaves - 0.07;
    if (c.leaves > 1 || phase < leaveStart || gone) continue;
    const p = (phase - leaveStart) / 0.07;
    const y0 = ROW_Y[c.row];
    const x0 = deskX(c.side, y0) - c.side * 30 * scaleAt(y0);
    walkers.push({ look: CAST[c.look], x: x0 + (VPX - x0) * Math.min(1, p * 2), y: y0 + (82 - y0) * Math.max(0, p * 1.3 - 0.2), frame: step >> 1, back: true });
  }
  // Strollers: one carries on up and down the aisle until she leaves; in the morning there are three.
  const strolls: { look: number; leaves: number; period: number; offset: number; lane: number }[] = morning
    ? [{ look: 0, leaves: 2, period: 14, offset: 0, lane: -6 }, { look: 5, leaves: 2, period: 17, offset: 5, lane: 8 }, { look: 1, leaves: 2, period: 11, offset: 9, lane: 0 }]
    : [{ look: 1, leaves: 0.35, period: 14, offset: 0, lane: -6 }, { look: 4, leaves: 0.9, period: 18, offset: 6, lane: 8 }];
  for (const w of strolls) {
    if (phase >= w.leaves) continue;
    const t = ((state.time + w.offset) % w.period) / w.period; // 0…1 there, 1…2 back
    const there = t < 0.5;
    const k = there ? t * 2 : 2 - t * 2;
    const y = 160 - k * 70; // from the front of the aisle to the back
    walkers.push({ look: CAST[w.look], x: VPX + w.lane * scaleAt(y), y, frame: step >> 1, back: there });
  }
  // The printer corner against the right wall: a copier on a stand, and someone waiting for the pages.
  const printerY = 142;
  const ps = scaleAt(printerY);
  const drawPrinter = () => {
    const px = 284;
    const R = (c: string, x: number, y: number, w: number, ht: number) => h(c, Math.round(px + x * ps), Math.round(printerY - y * ps), Math.max(1, Math.round(w * ps)), Math.max(1, Math.round(ht * ps)));
    R('#8a8f94', -14, 18, 28, 18);
    R('#c9ccc8', -15, 38, 30, 20);
    R('#6f757a', -15, 38, 30, 3);
    R('#4c6170', 4, 36, 8, 3);
    R('#f4f1ea', -9, 44 + (step % 6 < 3 ? 1 : 0), 16, 4);
    h(step % 12 < 6 ? '#9fd8ff' : '#2b9c8e', Math.round(px + 6 * ps), Math.round(printerY - 36 * ps), 2, 1);
  };
  const waitsAtPrinter = !morning && phase < 0.45;

  const screenColor = (on: boolean) => (on ? (phase > 0.4 || morning ? '#9fd8ff' : '#cfe0d8') : null);
  for (let row = 0; row < 4; row++) {
    // Walkers behind this row's desks first, then the desks, then the people who have come level with them.
    for (const slot of slots.filter((q) => q.row === row)) {
      const y = ROW_Y[row];
      const c = slot.c;
      const seated = !!c && phase < c.leaves - 0.07;
      cubicle(h, deskX(slot.side, y), y, seated && c ? CAST[c.look] : null, screenColor(seated), !!c && !(c.look % 2));
    }
    for (const w of walkers.filter((q) => q.y >= ROW_Y[row] - 6 && (row === 3 || q.y < ROW_Y[row + 1] - 6))) human(h, w.x, w.y, scaleAt(w.y), w.look, w.frame, w.back);
  }
  drawPrinter();
  if (waitsAtPrinter) human(h, 276, printerY + 8, ps, CAST[5], 0, true);

  // ── The player's own desk across the foreground, the monitor facing the player ──
  const dx0 = 92;
  const dx1 = 228;
  h(tone('#c89e6a', '#7a5a3c'), dx0, 126, dx1 - dx0, 10); // the top
  h(tone('#a67a4c', '#5a3f2a'), dx0, 136, dx1 - dx0, 8); // the front edge
  h('#6a4a30', dx0, 144, 6, 36);
  h('#6a4a30', dx1 - 6, 144, 6, 36);
  // The monitor with the spreadsheet: rows scroll, a cursor blinks, numbers appear.
  h('#2b1d19', 120, 80, 80, 44);
  h(morning ? '#d8d0c4' : mixHex('#cfe0d8', '#9fd8ff', dusk), 123, 83, 74, 36);
  const grid = morning ? '#a59e94' : mixHex('#a8c0c8', '#5d9fd1', dusk);
  const cells = morning ? '#6f6a66' : mixHex('#4c6170', '#2c4a6a', dusk);
  const scroll = Math.floor(state.time * 2);
  h(cells, 123, 83, 74, 5);
  for (let row = 0; row < 8; row++) {
    const y = 90 + row * 4;
    h(grid, 123, y + 2, 74, 1);
    for (let col = 0; col < 5; col++) {
      const seed = (row + scroll) * 7 + col * 13;
      const width = 3 + (((seed * 2654435761) >>> 0) % 8);
      h(cells, 125 + col * 14, y, width, 1);
    }
  }
  for (let x = 137; x < 197; x += 14) h(grid, x, 88, 1, 31);
  if (step % 6 < 3) h('#f5cd78', 125 + (Math.floor(state.time / 3) % 4) * 14, 94 + (Math.floor(state.time / 2) % 5) * 4, 12, 3); // the blinking cursor cell
  h('#2b1d19', 154, 124, 12, 3);
  h('#464f56', 144, 126, 32, 2);
  // Keyboard (the keys move as the player types), mug with steam, papers, the desk lamp.
  if (!morning) {
    h('#c9ccc8', 134, 129, 52, 5);
    for (let x = 136; x < 184; x += 4) h('#8a8f94', x, 130, 3, 1);
    if (step % 4 < 2) h('#fff6e3', 138 + (step % 5) * 8, 131, 3, 1);
  }
  h('#fff6e3', 208, 117, 10, 9);
  h('#f4f1ea', 218, 119, 3, 5);
  h('#6e4430', 210, 119, 6, 2);
  if (!morning) for (let i = 0; i < 2; i++) h('#fff6e3', 211 + ((step + i * 3) % 3), 112 - ((step + i * 2) % 5), 1, 1);
  h('#f6e7c8', 96, 118, 22, 8);
  h('#fff6e3', 98, 116, 22, 3);
  // Lamp.
  h('#2b1d19', 218, 98, 2, 28);
  h('#2b1d19', 212, 124, 14, 2);
  h('#eda552', 208, 92, 18, 8);
  if (phase > 0.3 || morning) {
    h('#f5cd78', 208, 100, 18, 2);
    if (!morning) for (let i = 0; i < 8; i++) h(`rgba(245,205,120,${0.05 + (phase - 0.3) * 0.12})`, 200 - i * 2, 102 + i, 36 + i * 4, 3);
  }
  // The phone on the desk: dark, then buzzing and lit when Grandpa calls.
  const shake = state.ringing ? (step % 2 ? 1 : -1) : 0;
  h('#2b1d19', 102 + shake, 127, 14, 8);
  h(state.ringing ? (step % 4 < 2 ? '#f5cd78' : '#fff6e3') : '#4c6170', 104 + shake, 129, 10, 5);
  if (state.ringing) for (const [x, y] of [[96, 124], [92, 130], [120, 124], [124, 130]]) h('#f5cd78', x, y, 2, 3);

  if (morning) {
    // The resignation: packed boxes of the player's things on the desk, and the letter in front of the monitor.
    h('#d7a571', 200, 108, 26, 18);
    h('#b98154', 200, 108, 26, 3);
    h('#ecc995', 210, 105, 6, 3);
    h('#2b9c8e', 204, 100, 8, 8); // a mug peeping out
    h('#4c5e2f', 214, 98, 8, 10);
    h('#75853d', 216, 94, 3, 6);
    h('#d7a571', 94, 108, 24, 18);
    h('#b98154', 94, 108, 24, 3);
    h('#fff6e3', 100, 100, 12, 9); // a framed photo
    h('#a5494f', 103, 102, 6, 5);
    h('#fff6e3', 128, 127, 50, 16); // the letter
    h('#2b1d19', 127, 126, 52, 1);
    h('#2b1d19', 127, 143, 52, 1);
    h('#2b1d19', 127, 127, 1, 16);
    h('#2b1d19', 178, 127, 1, 16);
    for (let y = 130; y < 140; y += 3) h('#6f6a66', 132, y, 28 + (y % 4) * 4, 1);
    if (step % 6 < 3) h('#f5cd78', 126, 125, 3, 3);
  }

  // Night falls over the room: a navy veil.
  if (!morning && phase > 0.15) {
    ctx.fillStyle = `rgba(20,24,44,${Math.min(0.32, (phase - 0.15) * 0.4)})`;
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
