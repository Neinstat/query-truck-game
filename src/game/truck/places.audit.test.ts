import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { PLACES } from '../../sql-core/truck/places';
import { GROUND_Y } from './world';

beforeAll(() => {
  const ctx = new Proxy({}, { get: (_, key) => (key === 'measureText' ? () => ({ width: 10 }) : () => undefined), set: () => true });
  (globalThis as unknown as { document: unknown }).document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) };
});

describe('world-building audit: nothing floats or sinks in the other places', () => {
  for (const place of PLACES.filter((p) => p.id !== 'park')) {
    it(place.id, async () => {
      const { buildPlace } = await import('./scenery');
      const g = buildPlace(place.id);
      g.updateMatrixWorld(true);
      const bad: string[] = [];
      for (const child of g.children) {
        if (!(child as THREE.Group).isGroup || child.userData.noShadow) continue;
        const box = new THREE.Box3().setFromObject(child);
        if (box.isEmpty()) continue;
        const size = box.getSize(new THREE.Vector3());
        if (size.x > 100) continue;
        // Groups built at the origin are lamps' bulbs, bunting and flying birds. Boats sit in the water (harbour only) and
        // traffic rolls on the overpass, more than 2 m up: those are meant to be off the ground.
        if (child.position.x === 0 && child.position.z === 0) continue;
        const gap = box.min.y - GROUND_Y;
        const inWater = place.id === 'harbour' && gap < 0;
        if ((gap > 0.12 && gap < 2) || (gap < -0.8 && !inWater)) bad.push(`${child.type} at ${child.position.x.toFixed(1)}, ${child.position.z.toFixed(1)} box x ${box.min.x.toFixed(1)}..${box.max.x.toFixed(1)} z ${box.min.z.toFixed(1)}..${box.max.z.toFixed(1)} bottom ${gap.toFixed(2)} top ${(box.max.y - GROUND_Y).toFixed(1)}`);
      }
      expect(bad).toEqual([]);
    }, 60_000);
  }
});
