import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { PLACES } from '../../sql-core/truck/places';
import { mergeStatic } from './mergeStatic';

beforeAll(() => {
  const ctx = new Proxy({}, { get: (_, key) => (key === 'measureText' ? () => ({ width: 10 }) : () => undefined), set: () => true });
  (globalThis as unknown as { document: unknown }).document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) };
});

const triangles = (root: THREE.Object3D) => {
  let n = 0;
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) n += (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3;
  });
  return n;
};
const drawn = (root: THREE.Object3D) => {
  let n = 0;
  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh && o.visible) n++;
  });
  return n;
};

describe('mergeStatic: fewer drawing jobs, the same picture', () => {
  for (const place of PLACES) {
    it(`${place.id}: far fewer meshes, the same triangles and the same size, and what moves still moves`, async () => {
      const { buildPlace } = await import('./scenery');
      const g = buildPlace(place.id);
      const update = g.userData.update as (t: number, r: number) => void;
      update(0, 0); // cars start where the first frame puts them
      const box = new THREE.Box3().setFromObject(g);
      const beforeTris = triangles(g);
      const result = mergeStatic(g, update);
      expect(result.after).toBeLessThan(result.before * 0.55);
      expect(drawn(g)).toBe(result.after);
      expect(triangles(g)).toBeCloseTo(beforeTris, -1);
      const after = new THREE.Box3().setFromObject(g);
      for (const k of ['x', 'y', 'z'] as const) {
        expect(after.min[k]).toBeCloseTo(box.min[k], 1);
        expect(after.max[k]).toBeCloseTo(box.max[k], 1);
      }
      // The moving things were left alone: animating again still changes something.
      g.updateMatrixWorld(true);
      const snapshot = new Map<THREE.Object3D, string>();
      g.traverse((o) => snapshot.set(o, o.matrixWorld.elements.join(',')));
      update(2.3, 0.5);
      g.updateMatrixWorld(true);
      let moved = 0;
      g.traverse((o) => {
        if (snapshot.get(o) !== o.matrixWorld.elements.join(',')) moved++;
      });
      expect(moved).toBeGreaterThan(0);
    });
  }
});
