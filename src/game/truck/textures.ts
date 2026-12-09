import * as THREE from 'three';

/**
 * Dirt you can see (9.20, owner: the grimy truck must look like real dirty textures, not blocky shapes). Textures are
 * painted at start-up from layered noise (our own, no files, no licence): stains, grease, drips, scuffs and rust.
 * Without a browser (tests) the textures stay empty, so models can still be built.
 */
export type DirtKind = 'floor' | 'wall' | 'wallLow' | 'counter' | 'rust' | 'tilesTerracotta' | 'marble' | 'subway' | 'bodyDirt' | 'diamond' | 'gravel' | 'paving' | 'sand' | 'asphalt' | 'concrete' | 'court' | 'cobble' | 'lawn' | 'facade' | 'planks';

const SIZE = 384;

function hash(x: number, y: number, seed: number): number {
  let h = (x * 374761393 + y * 668265263 + seed * 2147483647) | 0;
  h = (h ^ (h >>> 13)) * 1274126177;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

/** Smooth value noise that tiles every `period` cells. */
function noise(x: number, y: number, period: number, seed: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const fx = x - xi;
  const fy = y - yi;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const p = (a: number, b: number) => hash(((a % period) + period) % period, ((b % period) + period) % period, seed);
  const top = p(xi, yi) * (1 - sx) + p(xi + 1, yi) * sx;
  const bottom = p(xi, yi + 1) * (1 - sx) + p(xi + 1, yi + 1) * sx;
  return top * (1 - sy) + bottom * sy;
}

/** Layered noise, 0 to 1. */
function fbm(u: number, v: number, base: number, octaves: number, seed: number): number {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let period = base;
  for (let i = 0; i < octaves; i++) {
    sum += noise(u * period, v * period, period, seed + i * 17) * amp;
    norm += amp;
    amp *= 0.5;
    period *= 2;
  }
  return sum / norm;
}

type Rgb = [number, number, number];
const mix = (a: Rgb, b: Rgb, t: number): Rgb => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

/** The colour of one pixel of a dirt texture. u and v run 0 to 1 and the texture tiles. */
function dirtyShade(kind: DirtKind, u: number, v: number): Rgb {
  const big = fbm(u, v, 3, 4, 3);
  const fine = fbm(u, v, 16, 3, 9);
  switch (kind) {
    case 'floor': {
      // Dark old boards (planks run along u), with grime in the seams, worn lighter paths, sticky stains and scuffs.
      const plank = Math.floor(v * 6);
      const tone = 0.85 + hash(plank, 1, 4) * 0.3;
      let c = mix([116, 76, 50], [150, 100, 64], fbm(u * 0.5, v, 6, 3, 21)) as Rgb;
      c = [c[0] * tone, c[1] * tone, c[2] * tone];
      const seam = Math.abs((v * 6) % 1 - 0.5) > 0.47 ? 1 : 0;
      c = mix(c, [40, 26, 18], seam * 0.85);
      const grain = fbm(u * 8, v * 40, 2, 3, 33);
      c = mix(c, [96, 62, 40], clamp01((grain - 0.45) * 1.4) * 0.5);
      const stain = clamp01((big - 0.52) * 4);
      c = mix(c, [52, 36, 26], stain * 0.8);
      const sticky = clamp01((fbm(u, v, 5, 3, 41) - 0.66) * 6);
      c = mix(c, [70, 52, 30], sticky * 0.7);
      const scuff = clamp01((noise(u * 40, v * 3, 40, 51) - 0.8) * 5);
      c = mix(c, [168, 130, 96], scuff * 0.35);
      return mix(c, [34, 24, 18], clamp01((fine - 0.55) * 1.2) * 0.35);
    }
    case 'wall': {
      // Yellowed plaster: smoke, damp patches, grease smudges and drips running down (v = 0 at the top).
      let c: Rgb = mix([226, 210, 170], [196, 176, 128], big);
      const damp = clamp01((fbm(u, v, 2, 4, 61) - 0.55) * 4);
      c = mix(c, [150, 128, 84], damp * 0.7);
      const drip = clamp01((noise(u * 24, v * 2, 24, 71) - 0.62) * 5) * clamp01(1 - v * 0.9);
      c = mix(c, [120, 100, 64], drip * 0.6);
      const grease = clamp01((fbm(u, v, 6, 3, 81) - 0.64) * 5) * clamp01(v * 1.6 - 0.2);
      c = mix(c, [82, 64, 40], grease * 0.55);
      const crack = clamp01((noise(u * 14 + v * 3, v * 14, 14, 91) - 0.86) * 12);
      c = mix(c, [70, 56, 40], crack * 0.7);
      return mix(c, [60, 46, 30], clamp01((fine - 0.6) * 1.5) * 0.3);
    }
    case 'wallLow': {
      // The dark band low on the wall: scuffed teal paint, mud and chips.
      let c: Rgb = mix([30, 100, 92], [22, 74, 68], big);
      const mud = clamp01((1 - v) * 1.2 - 0.3 + (fine - 0.5) * 0.6);
      c = mix(c, [62, 50, 34], clamp01(mud) * 0.6);
      const chip = clamp01((noise(u * 30, v * 30, 30, 101) - 0.84) * 10);
      c = mix(c, [190, 176, 140], chip * 0.8);
      return mix(c, [20, 18, 14], clamp01((fine - 0.58) * 1.5) * 0.3);
    }
    case 'counter': {
      // Old counter wood: long grain, dark rings from cups, burns and chips.
      let c: Rgb = mix([104, 70, 46], [136, 92, 58], fbm(u * 0.4, v * 10, 5, 3, 111));
      const grain = noise(u * 60, v * 4, 60, 121);
      c = mix(c, [78, 52, 34], clamp01((grain - 0.5) * 2) * 0.4);
      for (let i = 0; i < 5; i++) {
        const cx = hash(i, 3, 131);
        const cy = hash(i, 7, 131);
        const d = Math.hypot(u - cx, v - cy) / 0.07;
        const ring = clamp01(1 - Math.abs(d - 1) * 5) * 0.7;
        c = mix(c, [46, 30, 22], ring);
        if (d < 0.35 && i % 2 === 0) c = mix(c, [28, 20, 16], 0.6);
      }
      return mix(c, [180, 150, 110], clamp01((noise(u * 50, v * 50, 50, 141) - 0.88) * 8) * 0.5);
    }
    case 'rust': {
      // A rusty enamel panel: cream paint flaking away to orange and brown rust.
      const r = clamp01((fbm(u, v, 4, 5, 151) - 0.46) * 3.5);
      let c: Rgb = mix([214, 204, 176], [190, 178, 146], fine);
      c = mix(c, [176, 92, 40], r * 0.95);
      c = mix(c, [102, 52, 26], clamp01((fbm(u, v, 9, 3, 161) - 0.6) * 4) * r);
      const streak = clamp01((noise(u * 30, v * 2, 30, 171) - 0.66) * 5) * 0.4;
      return mix(c, [110, 70, 40], streak);
    }
    case 'bodyDirt': {
      // Road dust climbing from the bottom (v = 0 is the bottom of a panel), rain streaks, rust spots and bird marks.
      let c: Rgb = mix([236, 230, 214], [214, 206, 184], big);
      const dust = clamp01(1 - v * 2.2 + (fine - 0.5) * 0.7);
      c = mix(c, [150, 126, 96], dust * 0.85);
      const streak = clamp01((noise(u * 34, v * 1.5, 34, 181) - 0.6) * 5) * clamp01(v * 1.4);
      c = mix(c, [168, 156, 130], streak * 0.6);
      const rust = clamp01((noise(u * 22, v * 22, 22, 191) - 0.84) * 9) * clamp01(1 - v * 1.5);
      c = mix(c, [150, 80, 40], rust * 0.8);
      return c;
    }
    default:
      return [128, 128, 128];
  }
}


/** How dirty a spot is: a slow, large pattern with a few filthy places, some middling ones and some nearly clean ones. */
function dirtiness(u: number, v: number): number {
  const m = fbm(u, v, 2, 3, 500);
  const t = clamp01((m - 0.36) / 0.3);
  return 0.1 + 0.9 * t * t * (3 - 2 * t);
}

/** The same surface freshly cleaned: warm, even and a little glossy. */
function cleanShade(kind: DirtKind, u: number, v: number): Rgb {
  const fine = fbm(u, v, 12, 2, 7);
  switch (kind) {
    case 'floor': {
      const plank = Math.floor(v * 6);
      const tone = 0.92 + hash(plank, 1, 4) * 0.16;
      let c = mix([168, 118, 74], [190, 138, 88], fbm(u * 0.5, v, 6, 3, 21)) as Rgb;
      c = [c[0] * tone, c[1] * tone, c[2] * tone];
      const seam = Math.abs((v * 6) % 1 - 0.5) > 0.485 ? 1 : 0;
      return mix(c, [96, 64, 40], seam * 0.7);
    }
    case 'wall':
      return mix([238, 226, 190], [228, 212, 172], fine);
    case 'wallLow':
      return mix([40, 140, 128], [34, 122, 112], fine);
    case 'counter':
      return mix([150, 104, 66], [170, 120, 78], fbm(u * 0.4, v * 10, 5, 3, 111));
    case 'bodyDirt':
      return mix([246, 242, 230], [238, 232, 216], fine);
    default:
      return mix([226, 218, 192], [210, 200, 172], fine);
  }
}

/** Fresh tiles and stone (no dirt): grout lines, a little variation and a soft gloss. */
function cleanTile(kind: DirtKind, u: number, v: number): Rgb | null {
  const fine = fbm(u, v, 20, 2, 12);
  if (kind === 'tilesTerracotta') {
    const n = 6;
    const i = Math.floor(u * n);
    const j = Math.floor(v * n);
    const fu = (u * n) % 1;
    const fv = (v * n) % 1;
    const grout = fu < 0.03 || fu > 0.97 || fv < 0.03 || fv > 0.97;
    if (grout) return [112, 96, 78];
    const base: Rgb = (i + j) % 2 ? [196, 104, 64] : [240, 226, 192];
    const t = 0.94 + hash(i, j, 3) * 0.1 + (fine - 0.5) * 0.08;
    const gloss = clamp01(1 - Math.hypot(fu - 0.3, fv - 0.3) * 2.2) * 0.16;
    return mix([base[0] * t, base[1] * t, base[2] * t], [255, 250, 240], gloss);
  }
  if (kind === 'marble') {
    const n = 3;
    const fu = (u * n) % 1;
    const fv = (v * n) % 1;
    if (fu < 0.012 || fu > 0.988 || fv < 0.012 || fv > 0.988) return [150, 150, 152];
    const vein = 1 - Math.abs(fbm(u * 1.5 + v * 0.8, v * 1.5 - u * 0.4, 3, 5, 600) - 0.5) * 2;
    const veins = clamp01((vein - 0.82) * 5);
    const cloud = fbm(u, v, 4, 3, 610);
    let c: Rgb = mix([246, 243, 236], [226, 224, 220], cloud);
    c = mix(c, [120, 124, 132], veins * 0.7);
    return mix(c, [255, 255, 255], clamp01(1 - Math.hypot(fu - 0.35, fv - 0.35) * 2) * 0.2);
  }
  if (kind === 'diamond') {
    // Aluminium tread plate (the skirt of a food trailer): small raised diamonds, turned a quarter every other cell.
    const n = 10;
    const i = Math.floor(u * n);
    const j = Math.floor(v * n);
    const a = (u * n) % 1 - 0.5;
    const b = (v * n) % 1 - 0.5;
    const flip = (i + j) % 2 ? 1 : -1;
    const p = (a + flip * b) * Math.SQRT1_2;
    const q = (flip * b - a) * Math.SQRT1_2;
    const d = (p / 0.36) ** 2 + (q / 0.1) ** 2;
    const base: Rgb = mix([176, 182, 190], [168, 174, 184], fine);
    if (d < 1) return mix([226, 230, 236], [196, 202, 210], d);
    if (d < 1.5) return mix([120, 126, 136], base, (d - 1) * 2);
    return base;
  }
  if (kind === 'gravel') {
    // Compacted park gravel (redone 2 Dec 2026: the stones were too small and too contrasty, like cobbles): a warm
    // tan ground with big soft patches of lighter and darker fines, a fine speckle, and a few larger pebbles of grey,
    // cream and rust, scattered thinly. One tile is 3 m; the calm look is the point.
    const patch = fbm(u, v, 3, 4, 71);
    let c: Rgb = mix([158, 132, 94], [184, 158, 118], patch);
    const damp = clamp01((fbm(u, v, 5, 3, 83) - 0.6) * 3);
    c = mix(c, [150, 126, 92], damp * 0.5);
    const speck = hash(Math.floor(u * SIZE), Math.floor(v * SIZE), 11);
    c = mix(c, speck > 0.5 ? [224, 206, 168] : [128, 108, 80], Math.abs(speck - 0.5) * 0.45);
    // Sparse pebbles: cells of 1/24 of the tile, one pebble in about one cell in five.
    const n = 24;
    const cx = Math.floor(u * n);
    const cy = Math.floor(v * n);
    const present = hash(cx, cy, 21) < 0.2;
    if (present) {
      const px = (cx + 0.25 + hash(cx, cy, 22) * 0.5) / n;
      const py = (cy + 0.25 + hash(cx, cy, 23) * 0.5) / n;
      const r = (0.12 + hash(cx, cy, 24) * 0.14) / n;
      const d = Math.hypot((u - px) * (1 + hash(cx, cy, 25) * 0.5), v - py) / r;
      if (d < 1) {
        const tones: Rgb[] = [[150, 146, 138], [212, 196, 164], [176, 120, 86], [122, 116, 108]];
        const t = tones[Math.floor(hash(cx, cy, 26) * tones.length)];
        c = mix([t[0] * (1.08 - d * 0.25), t[1] * (1.08 - d * 0.25), t[2] * (1.08 - d * 0.25)], [70, 60, 48], clamp01((d - 0.85) * 6));
      }
    }
    return c;
  }
  if (kind === 'sand') {
    // Packed sand and earth for the ground beside walks and pads: fine speckle over slow patches.
    const patch = fbm(u, v, 4, 4, 31);
    let c: Rgb = mix([196, 170, 124], [166, 138, 98], patch);
    const speck = hash(Math.floor(u * SIZE), Math.floor(v * SIZE), 5);
    c = mix(c, speck > 0.5 ? [220, 200, 160] : [120, 100, 72], Math.abs(speck - 0.5) * 0.5);
    return mix(c, [132, 112, 82], clamp01((fbm(u, v, 12, 3, 37) - 0.6) * 3) * 0.5);
  }
  if (kind === 'paving') {
    // Concrete paving slabs (a footpath): 0.6 m slabs with thin dark joints, each slab a slightly different grey, a few
    // hairline cracks, grit and old stains. One tile is 2.4 m (4 x 4 slabs).
    const n = 4;
    const i = Math.floor(u * n);
    const j = Math.floor(v * n);
    const fu = (u * n) % 1;
    const fv = (v * n) % 1;
    if (fu < 0.018 || fu > 0.982 || fv < 0.018 || fv > 0.982) return [92, 90, 86];
    const tone = 0.92 + hash(i, j, 17) * 0.14;
    let c: Rgb = [176 * tone, 174 * tone, 168 * tone];
    c = mix(c, [150, 146, 138], clamp01((fbm(u, v, 5, 4, 41) - 0.5) * 2.4) * 0.6);
    const grit = hash(Math.floor(u * SIZE), Math.floor(v * SIZE), 23);
    c = mix(c, grit > 0.5 ? [200, 198, 192] : [120, 118, 112], Math.abs(grit - 0.5) * 0.35);
    const crack = clamp01((noise(u * 22 + v * 5, v * 22, 22, 91) - 0.9) * 14);
    c = mix(c, [84, 82, 78], crack * 0.6);
    return mix(c, [128, 120, 100], clamp01((fbm(u, v, 3, 3, 59) - 0.62) * 3) * 0.35);
  }
  if (kind === 'asphalt') {
    // Road and yard asphalt (O8): dark grey bitumen with pale aggregate, a darker worn lane, tar-filled hairline cracks and
    // a few oil stains. One tile is 4 m.
    let c: Rgb = mix([66, 68, 72], [84, 86, 90], fbm(u, v, 4, 4, 301));
    const grit = hash(Math.floor(u * SIZE), Math.floor(v * SIZE), 303);
    c = mix(c, grit > 0.55 ? [150, 150, 150] : [44, 46, 50], Math.abs(grit - 0.5) * 0.5);
    c = mix(c, [40, 40, 44], clamp01((fbm(u, v, 3, 3, 311) - 0.6) * 3) * 0.5);
    const crack = clamp01((noise(u * 18 + v * 4, v * 18, 18, 321) - 0.9) * 16);
    return mix(c, [28, 28, 30], crack * 0.8);
  }
  if (kind === 'concrete') {
    // Poured concrete slabs (a skate yard): 3 m slabs with sawn joints, each a slightly different grey, trowel marks,
    // rubber and wax streaks where boards slide, and cracks. One tile is 6 m (2 x 2 slabs).
    const n = 2;
    const i = Math.floor(u * n);
    const j = Math.floor(v * n);
    const fu = (u * n) % 1;
    const fv = (v * n) % 1;
    if (fu < 0.008 || fu > 0.992 || fv < 0.008 || fv > 0.992) return [88, 88, 86];
    const tone = 0.93 + hash(i, j, 331) * 0.12;
    let c: Rgb = mix([170, 170, 166], [150, 150, 148], fbm(u, v, 6, 4, 333));
    c = [c[0] * tone, c[1] * tone, c[2] * tone];
    const grit = hash(Math.floor(u * SIZE), Math.floor(v * SIZE), 337);
    c = mix(c, grit > 0.5 ? [196, 196, 192] : [118, 118, 114], Math.abs(grit - 0.5) * 0.3);
    const streak = clamp01((noise(u * 3, v * 60, 60, 341) - 0.78) * 4);
    c = mix(c, [112, 108, 104], streak * 0.35);
    const crack = clamp01((noise(u * 26 + v * 6, v * 26, 26, 347) - 0.9) * 14);
    return mix(c, [76, 76, 74], crack * 0.7);
  }
  if (kind === 'court') {
    // A school court: acrylic paint over asphalt (blue-green), a fine grain, scuffed pale where feet and the ball wear
    // it, and a few hairline cracks. One tile is 4 m.
    let c: Rgb = mix([44, 102, 122], [56, 118, 136], fbm(u, v, 4, 4, 351));
    const grain = hash(Math.floor(u * SIZE), Math.floor(v * SIZE), 353);
    c = mix(c, grain > 0.5 ? [90, 150, 164] : [30, 78, 98], Math.abs(grain - 0.5) * 0.4);
    c = mix(c, [112, 150, 150], clamp01((fbm(u, v, 5, 3, 357) - 0.62) * 3) * 0.4);
    const crack = clamp01((noise(u * 20 + v * 3, v * 20, 20, 359) - 0.91) * 16);
    return mix(c, [28, 60, 74], crack * 0.7);
  }
  if (kind === 'cobble') {
    // Square setts laid in staggered rows (a town square): 0.2 x 0.1 m granite blocks, each its own grey or warm tone,
    // dark mortar joints, worn pale in the middle of the square. One tile is 1.6 m (8 x 16 setts).
    const rows = 16;
    const row = Math.floor(v * rows);
    const uu = u * 8 + (row % 2 ? 0.5 : 0);
    const col = Math.floor(uu);
    const fu = uu % 1;
    const fv = (v * rows) % 1;
    if (fu < 0.07 || fu > 0.93 || fv < 0.1 || fv > 0.9) return [96, 92, 88];
    const tone = 0.86 + hash(col, row, 361) * 0.3;
    const warm = hash(col, row, 363) > 0.6;
    const base: Rgb = warm ? [178, 160, 140] : [156, 158, 160];
    const wear = fbm(u, v, 3, 3, 367);
    return mix([base[0] * tone, base[1] * tone, base[2] * tone], [200, 196, 188], clamp01(wear - 0.5) * 0.5);
  }
  if (kind === 'lawn') {
    // Mown grass seen from afar: patches of lighter and darker green, fine blades, a few clover and dry spots. One tile is 8 m.
    let c: Rgb = mix([74, 132, 66], [96, 150, 74], fbm(u, v, 5, 4, 371));
    const blade = hash(Math.floor(u * SIZE), Math.floor(v * SIZE), 373);
    c = mix(c, blade > 0.5 ? [126, 176, 88] : [52, 100, 52], Math.abs(blade - 0.5) * 0.5);
    c = mix(c, [150, 148, 84], clamp01((fbm(u, v, 3, 3, 377) - 0.66) * 3) * 0.45);
    return c;
  }
  if (kind === 'facade') {
    // A far office or flat: a grid of glazed windows (4 floors x 4 bays per tile), each lit or dark glass in a concrete frame,
    // with a few warm lit rooms. One tile is 12 m wide.
    const fu = (u * 4) % 1;
    const fv = (v * 4) % 1;
    const bay = Math.floor(u * 4);
    const floor = Math.floor(v * 4);
    const concrete: Rgb = mix([150, 152, 160], [130, 134, 144], fbm(u, v, 4, 4, 381));
    if (fu < 0.16 || fu > 0.84 || fv < 0.2 || fv > 0.84) return concrete;
    const lit = hash(bay, floor, 383) > 0.82;
    const glass: Rgb = lit ? [236, 208, 140] : mix([86, 112, 138], [118, 150, 172], fv);
    return mix(glass, [60, 78, 98], fu < 0.2 || fv < 0.24 ? 0.4 : 0);
  }
  if (kind === 'planks') {
    // Weathered pier decking: ten boards across one tile (1.8 m: boards 18 cm wide), each its own tone with grain along it,
    // dark gaps between, butt joints at staggered lengths, nail heads near the joints, salt-bleached and wet-dark patches.
    const boards = 10;
    const col = Math.floor(u * boards);
    const fu = (u * boards) % 1;
    if (fu < 0.05 || fu > 0.95) return [70, 46, 28];
    const joints = 1;
    const offset = hash(col, 7, 391);
    const vv = (v + offset) % 1;
    const seg = Math.floor(vv * joints);
    const fv = (vv * joints) % 1;
    if (fv < 0.012 || fv > 0.988) return [74, 50, 32];
    const tone = 0.82 + hash(col, seg, 393) * 0.3;
    let c: Rgb = mix([196, 140, 84], [172, 118, 70], fbm(u * 3, v * 3, 4, 4, 395));
    c = [c[0] * tone, c[1] * tone, c[2] * tone];
    const grain = noise(u * 160, v * 6, 160, 397);
    c = mix(c, [128, 86, 50], clamp01((grain - 0.55) * 1.6) * 0.5);
    c = mix(c, [214, 190, 150], clamp01((fbm(u, v, 3, 3, 399) - 0.62) * 3) * 0.4); // salt-bleached
    c = mix(c, [96, 64, 40], clamp01((fbm(u, v, 4, 4, 401) - 0.64) * 3) * 0.45); // wet-dark
    const nail = fv > 0.04 && fv < 0.075 && (fu < 0.2 || fu > 0.8);
    return nail ? [60, 52, 48] : c;
  }
  if (kind === 'subway') {
    const cols = 4;
    const rows = 8;
    const row = Math.floor(v * rows);
    const uu = u * cols + (row % 2 ? 0.5 : 0);
    const fu = uu % 1;
    const fv = (v * rows) % 1;
    if (fu < 0.04 || fu > 0.96 || fv < 0.06 || fv > 0.94) return [150, 160, 166];
    const t = 0.95 + hash(Math.floor(uu), row, 5) * 0.08;
    const bevel = fv < 0.2 ? 1.06 : fv > 0.8 ? 0.9 : 1;
    const gloss = clamp01(1 - fv * 3) * 0.2;
    return mix([236 * t * bevel, 242 * t * bevel, 244 * t * bevel], [255, 255, 255], gloss);
  }
  return null;
}

function shade(kind: DirtKind, u: number, v: number): Rgb {
  const tile = cleanTile(kind, u, v);
  if (tile) return tile;
  const dirty = dirtyShade(kind, u, v);
  const d = dirtiness(u, v);
  return mix(cleanShade(kind, u, v), dirty, d);
}

const cache = new Map<DirtKind, THREE.Texture>();

/** One tiling dirt texture (made once per kind). */
export function dirtTexture(kind: DirtKind): THREE.Texture | null {
  const cached = cache.get(kind);
  if (cached) return cached;
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext('2d');
  const image = ctx?.createImageData?.(SIZE, SIZE);
  if (!ctx || !image || !image.data) return null;
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const [r, g, b] = shade(kind, x / SIZE, y / SIZE);
      const i = (y * SIZE + x) * 4;
      image.data[i] = r;
      image.data[i + 1] = g;
      image.data[i + 2] = b;
      image.data[i + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 4;
  texture.magFilter = THREE.LinearFilter;
  cache.set(kind, texture);
  return texture;
}

/**
 * A box covered by a dirt texture. The texture is laid out in metres (`tile` metres per repeat) on every face, so
 * a long wall and a short one show the same grain. `box` is [x1, y1, z1, x2, y2, z2].
 */
export function dirtyBlock(parent: THREE.Object3D, kind: DirtKind, box: [number, number, number, number, number, number], tile = 1.2, fallback = 0x8a5134): THREE.Mesh {
  const [x1, y1, z1, x2, y2, z2] = box;
  const w = x2 - x1;
  const h = y2 - y1;
  const d = z2 - z1;
  const geometry = new THREE.BoxGeometry(w, h, d);
  // Face order of BoxGeometry: +x, −x, +y, −y, +z, −z; each has 4 vertices with uv in 0–1.
  const dims: [number, number][] = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  const uv = geometry.attributes.uv;
  for (let face = 0; face < 6; face++) {
    for (let k = 0; k < 4; k++) {
      const i = face * 4 + k;
      uv.setXY(i, (uv.getX(i) * dims[face][0]) / tile, (uv.getY(i) * dims[face][1]) / tile);
    }
  }
  const map = dirtTexture(kind);
  const material = new THREE.MeshLambertMaterial(map ? { map } : { color: fallback });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set((x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2);
  mesh.userData.surface = kind; // lets the tidy pass (tidy.ts) tell roads from lawns
  parent.add(mesh);
  return mesh;
}
