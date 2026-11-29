import * as THREE from 'three';

/**
 * Dirt you can see (9.20, owner: the grimy truck must look like real dirty textures, not blocky shapes). Textures are
 * painted at start-up from layered noise (our own, no files, no licence): stains, grease, drips, scuffs and rust.
 * Without a browser (tests) the textures stay empty, so models can still be built.
 */
export type DirtKind = 'floor' | 'wall' | 'wallLow' | 'counter' | 'rust';

const SIZE = 256;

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
function shade(kind: DirtKind, u: number, v: number): Rgb {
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
  }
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
  parent.add(mesh);
  return mesh;
}
