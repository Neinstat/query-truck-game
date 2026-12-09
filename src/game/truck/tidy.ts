/**
 * The tidy pass (owner, 9 Dec 2026: no tree, lamp or bush in the middle of a road, no tree growing through a building).
 * Run once at the end of building a place: it looks at what was actually built (roads by their surface, buildings by their
 * roofs and walls) and takes away every tree that stands on a road or whose crown reaches into a building.
 * The same measurements feed `tidy.test.ts`, which checks every place.
 */
import * as THREE from 'three';
import { GROUND_Y } from './world';

/** A road: a vehicle road (asphalt) that is not a yard, or a footpath that is marked as a walkway. */
export function roadBoxes(root: THREE.Object3D): THREE.Box3[] {
  root.updateMatrixWorld(true);
  const found: THREE.Box3[] = [];
  root.traverse((o) => {
    if ((o.userData.surface === 'asphalt' && !o.userData.yard) || o.userData.walkway) found.push(new THREE.Box3().setFromObject(o));
  });
  return found;
}

export const isTree = (o: THREE.Object3D): boolean => Array.isArray(o.userData.pieces);

export function treesOf(root: THREE.Object3D): THREE.Object3D[] {
  const out: THREE.Object3D[] = [];
  root.traverse((o) => {
    if (isTree(o)) out.push(o);
  });
  return out;
}

/** The crown's radius (m) and the trunk's centre, from the tree's world box. */
export function crownOf(t: THREE.Object3D): { x: number; z: number; r: number; top: number } {
  const b = new THREE.Box3().setFromObject(t);
  const p = new THREE.Vector3();
  t.getWorldPosition(p);
  return { x: p.x, z: p.z, r: Math.max(0.6, Math.min(b.max.x - b.min.x, b.max.z - b.min.z) / 2), top: b.max.y };
}

const CELL = 1;
const key = (ix: number, iz: number) => ix * 4096 + iz;

/** One-metre cells covered by the top of anything taller than 2.4 m that is not a tree (roofs, walls, signs, masts). */
export function tallCells(root: THREE.Object3D): Set<number> {
  root.updateMatrixWorld(true);
  const cells = new Set<number>();
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const visit = (o: THREE.Object3D) => {
    if (isTree(o) || o.userData.noShadow) return;
    const mesh = o as THREE.Mesh;
    if (mesh.isMesh && mesh.geometry && !(o.userData.surface)) {
      const pos = mesh.geometry.attributes.position;
      const index = mesh.geometry.index;
      const count = index ? index.count : pos.count;
      const get = (i: number, v: THREE.Vector3) => v.fromBufferAttribute(pos, index ? index.getX(i) : i).applyMatrix4(mesh.matrixWorld);
      for (let i = 0; i + 2 < count; i += 3) {
        get(i, a);
        get(i + 1, b);
        get(i + 2, c);
        const top = Math.max(a.y, b.y, c.y);
        if (top < GROUND_Y + 2.4 || top > GROUND_Y + 60) continue;
        // Up-facing (a roof or a wall's top), by the winding of the triangle seen from above.
        const nx = (b.y - a.y) * (c.z - a.z) - (b.z - a.z) * (c.y - a.y);
        const ny = (b.z - a.z) * (c.x - a.x) - (b.x - a.x) * (c.z - a.z);
        const nz = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
        const len = Math.hypot(nx, ny, nz) || 1;
        if (ny / len < 0.3) continue;
        const edge = Math.max(Math.hypot(b.x - a.x, b.z - a.z), Math.hypot(c.x - a.x, c.z - a.z), Math.hypot(c.x - b.x, c.z - b.z));
        const n = Math.max(1, Math.ceil(edge / 0.4));
        for (let u = 0; u <= n; u++) {
          for (let v = 0; v <= n - u; v++) {
            const x = a.x + ((b.x - a.x) * u + (c.x - a.x) * v) / n;
            const z = a.z + ((b.z - a.z) * u + (c.z - a.z) * v) / n;
            cells.add(key(Math.floor(x / CELL), Math.floor(z / CELL)));
          }
        }
      }
    }
    for (const child of o.children) visit(child);
  };
  visit(root);
  return cells;
}

export type Reason = 'road' | 'building';

/** Why this tree must go, or null when it stands fine. */
export function whyNot(t: THREE.Object3D, roads: THREE.Box3[], tall: Set<number>): Reason | null {
  const { x, z, r } = crownOf(t);
  // A trunk on a road, or a crown that covers more than the road's verge.
  const reach = 0.7 + r * 0.45;
  for (const box of roads) if (x > box.min.x - reach && x < box.max.x + reach && z > box.min.z - reach && z < box.max.z + reach) return 'road';
  const crown = r * 0.85;
  for (let ix = Math.floor((x - crown) / CELL); ix <= Math.floor((x + crown) / CELL); ix++) {
    for (let iz = Math.floor((z - crown) / CELL); iz <= Math.floor((z + crown) / CELL); iz++) {
      if (!tall.has(key(ix, iz))) continue;
      const cx = (ix + 0.5) * CELL;
      const cz = (iz + 0.5) * CELL;
      if (Math.hypot(cx - x, cz - z) < crown + 0.5) return 'building';
    }
  }
  return null;
}

/** A tree planted on purpose in a bed or a tree pit (a group above it says so). */
export function isPlanted(t: THREE.Object3D): boolean {
  for (let o: THREE.Object3D | null = t; o; o = o.parent) if (o.userData.planted) return true;
  return false;
}

/** Takes away every tree that stands on a road or reaches into a building; returns what was taken (for tests). */
export function tidyTrees(root: THREE.Object3D): { x: number; z: number; why: Reason; what: string }[] {
  const roads = roadBoxes(root);
  const tall = tallCells(root);
  const removed: { x: number; z: number; why: Reason; what: string }[] = [];
  for (const t of treesOf(root)) {
    if (isPlanted(t)) continue;
    const why = whyNot(t, roads, tall);
    if (!why) continue;
    const { x, z } = crownOf(t);
    removed.push({ x, z, why, what: 'tree' });
    t.parent?.remove(t);
  }
  // Lamps, bushes, benches and the like never stand in the middle of a road either.
  for (const o of [...root.children]) {
    if (!o.userData.decor) continue;
    const p = new THREE.Vector3();
    o.getWorldPosition(p);
    if (roads.some((r) => p.x > r.min.x - 0.2 && p.x < r.max.x + 0.2 && p.z > r.min.z - 0.2 && p.z < r.max.z + 0.2)) {
      removed.push({ x: p.x, z: p.z, why: 'road', what: String(o.userData.decor) });
      root.remove(o);
    }
  }
  return removed;
}

/**
 * One-metre cells where something stands or lies that is not lawn: paved surfaces, building roofs, and any prop up to 12 m across.
 * Grass, flowers and shrubs are only planted outside them (owner, 9 Dec 2026: a bare flat lawn looked empty).
 */
export function coveredCells(root: THREE.Object3D): Set<number> {
  const cells = tallCells(root);
  root.updateMatrixWorld(true);
  const box = new THREE.Box3();
  const add = (b: THREE.Box3, pad: number) => {
    for (let ix = Math.floor((b.min.x - pad) / CELL); ix <= Math.floor((b.max.x + pad) / CELL); ix++) for (let iz = Math.floor((b.min.z - pad) / CELL); iz <= Math.floor((b.max.z + pad) / CELL); iz++) cells.add(key(ix, iz));
  };
  const visit = (o: THREE.Object3D) => {
    if (o.userData.noShadow) return;
    const mesh = o as THREE.Mesh;
    if (mesh.isMesh) {
      box.setFromObject(o);
      if (box.isEmpty()) return;
      const w = box.max.x - box.min.x;
      const d = box.max.z - box.min.z;
      const h = box.max.y - box.min.y;
      if (o.userData.surface && o.userData.surface !== 'lawn') add(box, 0.2);
      else if (w <= 12 && d <= 12 && h > 0.3) add(box, 0.4);
      else if (o.userData.surface === undefined && w < 100 && d < 100 && h <= 0.3 && w * d > 1 && w > 0.5 && d > 0.5 && box.min.y > GROUND_Y + 0.003) add(box, 0.2); // painted patches, rugs, slabs
      return;
    }
    for (const c of o.children) visit(c);
  };
  visit(root);
  return cells;
}

export const isCovered = (cells: Set<number>, x: number, z: number): boolean => cells.has(key(Math.floor(x / CELL), Math.floor(z / CELL)));
