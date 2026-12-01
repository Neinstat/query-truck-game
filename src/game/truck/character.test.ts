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
        expect(height, `${label}: height`).toBeLessThan(2.2); // the tallest people with a beanie and its bobble
        // Not wider than tall.
        expect(total.max.x - total.min.x, `${label}: width`).toBeLessThan(height * 0.6);
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(200);
  });
});
