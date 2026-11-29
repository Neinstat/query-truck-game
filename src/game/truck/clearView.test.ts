import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { LAYOUT } from './world';

// Models draw into canvases; tests run without a browser (see overlaps.test.ts).
beforeAll(() => {
  const ctx = new Proxy({}, { get: (_, key) => (key === 'measureText' ? () => ({ width: 10 }) : () => undefined), set: () => true });
  (globalThis as unknown as { document: unknown }).document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) };
});

/**
 * Things the player can use must never be hidden by upgrades or decoration (owner, 29 Nov 2026: a new fryer hood
 * covered the calendar). For every object on a wall, the space in front of it (from the object out to 0.45 m,
 * towards the player) has to stay free of everything the truck is built from, with every upgrade bought.
 */
const WALL_OBJECTS: { name: string; box: THREE.Box3; towards: 'x-' | 'z-' | 'z+' }[] = (
  [
    ['calendar', LAYOUT.calendar, 'z-'],
    ['menuBoard', LAYOUT.menuBoard, 'z-'],
    ['recipeShelf', LAYOUT.recipeShelf, 'z-'],
    ['badgeBoard', LAYOUT.badgeBoard, 'z+'],
    ['door', LAYOUT.door, 'x-'],
  ] as const
).map(([name, b, towards]) => ({ name, towards, box: new THREE.Box3(new THREE.Vector3(b.min.x, b.min.y, b.min.z), new THREE.Vector3(b.max.x, b.max.y, b.max.z)) }));

describe('objects you can use stay in clear view', () => {
  it('with every upgrade bought', async () => {
    const { setTruckLook } = await import('./look');
    setTruckLook({ floor: 3, walls: 2, lights: 2, counters: 2, storage: 2, rug: 3, decor: 3, sink: 2, fryer: 2, cabinets: 2, grinder: 2, machine: 2, till: 2, board: 3, plants: 2 });
    try {
      const { buildTruck } = await import('./build');
      const truck = buildTruck();
      truck.updateMatrixWorld(true);
      const meshes: THREE.Box3[] = [];
      truck.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) meshes.push(new THREE.Box3().setFromObject(o));
      });
      const blockers: string[] = [];
      for (const { name, box, towards } of WALL_OBJECTS) {
        const slab = box.clone();
        const grow = 0.45;
        if (towards === 'z-') { slab.max.z = box.min.z - 0.12; slab.min.z = box.min.z - grow; }
        if (towards === 'z+') { slab.min.z = box.max.z + 0.12; slab.max.z = box.max.z + grow; }
        if (towards === 'x-') { slab.max.x = box.min.x - 0.12; slab.min.x = box.min.x - grow; }
        // Shrink the area a little so touching edges do not count.
        slab.expandByVector(new THREE.Vector3(-0.03, -0.03, -0.03));
        for (const m of meshes) {
          if (m.intersectsBox(slab)) {
            const c = m.getCenter(new THREE.Vector3());
            blockers.push(`${name} is hidden by something at (${c.x.toFixed(2)}, ${c.y.toFixed(2)}, ${c.z.toFixed(2)})`);
          }
        }
      }
      expect(blockers).toEqual([]);
    } finally {
      setTruckLook(undefined);
    }
  });
});
