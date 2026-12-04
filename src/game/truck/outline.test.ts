import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { meshesInBox } from './outline';
import { INTERACTABLE_BOXES } from './world';

beforeAll(() => {
  const ctx = new Proxy({}, { get: (_, key) => (key === 'measureText' ? () => ({ width: 10 }) : () => undefined), set: () => true });
  (globalThis as unknown as { document: unknown }).document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) };
});

describe('the outline round what the tour and the hints point at', () => {
  it('finds the parts of every object in the truck, and never the walls or the floor', async () => {
    const { buildTruck } = await import('./build');
    const truck = buildTruck();
    for (const { id, box } of INTERACTABLE_BOXES) {
      const parts = meshesInBox([truck], box);
      expect(parts.length, id).toBeGreaterThan(0);
      for (const m of parts) {
        const size = new THREE.Box3().setFromObject(m).getSize(new THREE.Vector3());
        expect(Math.max(size.x, size.y, size.z), id).toBeLessThan(2.2);
      }
    }
  });
});
