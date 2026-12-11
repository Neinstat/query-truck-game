import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { setTruckLook, type TruckLookInput } from './look';

beforeAll(() => {
  const ctx = new Proxy({}, { get: (_, key) => (key === 'measureText' ? () => ({ width: 10 }) : () => undefined), set: () => true });
  (globalThis as unknown as { document: unknown }).document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) };
});

/** The shape of a truck: every mesh's size and place, with no colour in it. */
async function shape(look: TruckLookInput): Promise<string> {
  setTruckLook(look);
  try {
    const { buildTruck } = await import('./build');
    const root = buildTruck();
    root.updateMatrixWorld(true);
    const boxes: string[] = [];
    root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      const b = new THREE.Box3().setFromObject(m);
      boxes.push([b.min.x, b.min.y, b.min.z, b.max.x, b.max.y, b.max.z].map((v) => v.toFixed(2)).join(','));
    });
    return boxes.sort().join('|');
  } finally {
    setTruckLook(undefined);
  }
}

// Upgrade slots and their tiers (docs/GAME_DESIGN.md §9, owner O7: a tier differs in shape or make, never only in colour).
const SLOTS: [keyof TruckLookInput, number[]][] = [
  ['sink', [0, 1, 2]],
  ['fryer', [0, 1, 2]],
  ['cabinets', [0, 1, 2]],
  ['grinder', [0, 1, 2]],
  ['counters', [0, 1, 2]],
  ['storage', [0, 1, 2]],
  ['rug', [0, 1, 2, 3]],
  ['floor', [0, 1, 2, 3]],
  ['walls', [0, 1, 2]],
  ['lights', [0, 1, 2]],
  ['machine', [0, 1, 2]],
  ['till', [0, 1, 2]],
  ['board', [0, 1, 2, 3]],
];

describe('upgrade tiers differ in shape', () => {
  for (const [slot, tiers] of SLOTS) {
    it(`${slot}: every tier has its own shape`, async () => {
      const shapes = new Map<string, number>();
      for (const t of tiers) shapes.set(await shape({ [slot]: t } as TruckLookInput), t);
      expect(shapes.size, `${slot} tiers sharing a shape`).toBe(tiers.length);
    });
  }
});
