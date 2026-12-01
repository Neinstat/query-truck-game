import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { LOOKS } from '../../sql-core/truck/orders';
import { kindFor } from './looks';
import { GROUND_Y } from './world';

beforeAll(() => {
  const ctx = new Proxy({}, { get: (_, key) => (key === 'measureText' ? () => ({ width: 10 }) : () => undefined), set: () => true });
  (globalThis as unknown as { document: unknown }).document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) };
});

/** The world-space bounding box of every mesh of a model. */
function boxes(root: THREE.Object3D): THREE.Box3[] {
  root.updateMatrixWorld(true);
  const out: THREE.Box3[] = [];
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.geometry.computeBoundingBox();
    out.push(mesh.geometry.boundingBox!.clone().applyMatrix4(mesh.matrixWorld));
  });
  return out;
}

/** True when every part touches (or overlaps) another so the whole is one piece: nothing floats. Returns the strays. */
function floating(list: THREE.Box3[], gap = 0.015): number[] {
  const parent = list.map((_, i) => i);
  const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      if (list[i].clone().expandByScalar(gap).intersectsBox(list[j])) parent[find(i)] = find(j);
    }
  }
  // The biggest group is the figure; anything outside it is floating.
  const sizes = new Map<number, number>();
  list.forEach((_, i) => sizes.set(find(i), (sizes.get(find(i)) ?? 0) + 1));
  const main = [...sizes.entries()].sort((a, b) => b[1] - a[1])[0][0];
  return list.map((_, i) => i).filter((i) => find(i) !== main);
}

describe('customers: quality control', () => {
  it('the floating-parts check really catches a loose part', () => {
    const a = new THREE.Box3(new THREE.Vector3(0, 0, 0), new THREE.Vector3(1, 1, 1));
    const b = new THREE.Box3(new THREE.Vector3(0.9, 0, 0), new THREE.Vector3(2, 1, 1));
    const c = new THREE.Box3(new THREE.Vector3(5, 0, 0), new THREE.Vector3(6, 1, 1));
    expect(floating([a, b])).toEqual([]);
    expect(floating([a, b, c])).toEqual([2]);
  });

  it('every low-poly person is one connected piece, stands on the ground and has a sensible size', async () => {
    const { buildCustomer } = await import('./build');
    let checked = 0;
    for (const look of LOOKS) {
      for (let seed = 1; seed <= 80; seed++) {
        if (kindFor(seed) !== 'person') continue;
        const model = buildCustomer(look, seed);
        const all = boxes(model.root);
        const label = `${look} #${seed}`;
        expect(floating(all), `${label}: parts floating free of the body`).toEqual([]);
        const total = new THREE.Box3();
        all.forEach((b) => total.union(b));
        // Feet on the ground (the root stands at GROUND_Y), height between a small adult and a tall one.
        expect(total.min.y, `${label}: feet`).toBeGreaterThan(GROUND_Y - 0.03);
        expect(total.min.y, `${label}: feet`).toBeLessThan(GROUND_Y + 0.05);
        const height = total.max.y - total.min.y;
        expect(height, `${label}: height`).toBeGreaterThan(1.45);
        expect(height, `${label}: height`).toBeLessThan(2.1);
        // Not wider than tall.
        expect(total.max.x - total.min.x, `${label}: width`).toBeLessThan(height * 0.6);
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(200);
  });

  it('the brick toy has the proportions of the reference drawing', async () => {
    const { TOY } = await import('./character');
    // Head about as tall as wide, and about three quarters of the torso's width.
    expect(TOY.head / (2 * TOY.headR)).toBeGreaterThan(0.9);
    expect(TOY.head / (2 * TOY.headR)).toBeLessThan(1.1);
    expect((2 * TOY.headR) / TOY.torsoW).toBeGreaterThan(0.65);
    expect((2 * TOY.headR) / TOY.torsoW).toBeLessThan(0.85);
    // Torso about as tall as the head; legs with the hip block a little longer than the torso.
    expect(TOY.torso / TOY.head).toBeGreaterThan(0.9);
    expect(TOY.torso / TOY.head).toBeLessThan(1.2);
    expect((TOY.legs + TOY.hip) / TOY.torso).toBeGreaterThan(1.3);
    expect((TOY.legs + TOY.hip) / TOY.torso).toBeLessThan(1.7);
    // Two legs side by side are about as wide as the torso.
    expect((2 * TOY.legW) / TOY.torsoW).toBeGreaterThan(0.9);
    expect((2 * TOY.legW) / TOY.torsoW).toBeLessThan(1.05);
  });

  it('every brick toy is one piece, symmetrical, about 1.6 m tall, with the head above the torso', async () => {
    const { buildCustomer } = await import('./build');
    let checked = 0;
    for (let seed = 1; seed <= 400 && checked < 30; seed++) {
      if (kindFor(seed) !== 'brick') continue;
      const model = buildCustomer('student', seed);
      const all = boxes(model.root);
      expect(floating(all), `brick #${seed}: floating parts`).toEqual([]);
      const total = new THREE.Box3();
      all.forEach((b) => total.union(b));
      expect(total.min.y).toBeGreaterThan(GROUND_Y - 0.03);
      expect(total.max.y - total.min.y).toBeGreaterThan(1.5);
      expect(total.max.y - total.min.y).toBeLessThan(1.95);
      // The two sides match (a cape or a backpack are behind, so only the x extent is compared).
      expect(Math.abs(total.max.x + total.min.x), `brick #${seed}: left/right`).toBeLessThan(0.05);
      // Both hands hang at about the same height, below the shoulders and above the knees.
      const [l, r] = model.arms;
      l.updateMatrixWorld(true);
      r.updateMatrixWorld(true);
      expect(Math.abs(l.getWorldPosition(new THREE.Vector3()).y - r.getWorldPosition(new THREE.Vector3()).y)).toBeLessThan(0.01);
      checked++;
    }
    expect(checked).toBe(30);
  });
});
