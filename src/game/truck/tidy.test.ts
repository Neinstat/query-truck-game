import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { PLACES } from '../../sql-core/truck/places';
import { crownOf, isPlanted, roadBoxes, tallCells, treesOf, whyNot } from './tidy';

beforeAll(() => {
  const ctx = new Proxy({}, { get: (_, key) => (key === 'measureText' ? () => ({ width: 10 }) : () => undefined), set: () => true });
  (globalThis as unknown as { document: unknown }).document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) };
});

/** Owner, 9 Dec 2026: nothing may stand in a road, and no tree may grow through a building. */
describe('tidy: every place', () => {
  for (const place of PLACES) {
    it(`${place.id}: no tree on a road or in a building`, async () => {
      const { buildPlace } = await import('./scenery');
      const g = buildPlace(place.id);
      const roads = roadBoxes(g);
      const tall = tallCells(g);
      const bad = treesOf(g)
        .filter((t) => !isPlanted(t))
        .map((t) => ({ t, why: whyNot(t, roads, tall) }))
        .filter((x) => x.why)
        .map(({ t, why }) => `${why} at ${crownOf(t).x.toFixed(1)}, ${crownOf(t).z.toFixed(1)}`);
      expect(bad).toEqual([]);
    }, 60_000);

    it(`${place.id}: nothing the designers placed had to be taken off a road or out of a building`, async () => {
      const { buildPlace } = await import('./scenery');
      const g = buildPlace(place.id);
      const tidied = g.userData.tidied as { x: number; z: number; why: string; what: string }[];
      // Scattered trees may be dropped (they are a random belt); lamps, bushes, benches and the like are placed by hand.
      expect(tidied.filter((t) => t.what !== 'tree').map((t) => `${t.what} at ${t.x.toFixed(1)}, ${t.z.toFixed(1)}`)).toEqual([]);
    }, 60_000);
  }
});
