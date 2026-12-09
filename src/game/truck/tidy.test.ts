import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { PLACES } from '../../sql-core/truck/places';
import { crownOf, isPlanted, isTree, roadBoxes, tallCells, treesOf, whyNot } from './tidy';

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

/** Owner, 9 Dec 2026: before handing over, nothing in any place may collide with anything else. */
describe('collisions in every place', () => {
  for (const place of PLACES) {
    it(`${place.id}: no two props overlap, and no trunk stands in a prop`, async () => {
      const { buildPlace } = await import('./scenery');
      const g = buildPlace(place.id);
      g.updateMatrixWorld(true);
      type Item = { name: string; box: THREE.Box3; tree: boolean; kind: string };
      const items: Item[] = [];
      for (const o of g.children) {
        const tree = isTree(o);
        if (!tree && !o.userData.decor) continue;
        const box = new THREE.Box3().setFromObject(o);
        if (box.isEmpty()) continue;
        items.push({ name: `${tree ? 'tree' : o.userData.decor} at ${((box.min.x + box.max.x) / 2).toFixed(1)}, ${((box.min.z + box.max.z) / 2).toFixed(1)}`, box, tree, kind: tree ? 'tree' : String(o.userData.decor) });
      }
      const shrink = (b: THREE.Box3, by: number) => b.clone().expandByVector(new THREE.Vector3(-by, 0, -by));
      const bad: string[] = [];
      for (let i = 0; i < items.length; i++) {
        for (let j = i + 1; j < items.length; j++) {
          const a = items[i];
          const b = items[j];
          if (a.kind === 'bush' && b.kind === 'bush') continue; // hedges and shrub beds touch by design
          if ((a.kind === 'bush' || b.kind === 'bush') && (a.tree || b.tree)) continue; // a shrub under a crown
          if (a.tree && b.tree) {
            continue;
          }
          if (a.tree || b.tree) {
            // A trunk (about 0.5 m round, at the middle of the tree's box) must not stand inside another prop.
            const t = a.tree ? a : b;
            const o = a.tree ? b : a;
            const c = t.box.getCenter(new THREE.Vector3());
            if (c.x > o.box.min.x - 0.4 && c.x < o.box.max.x + 0.4 && c.z > o.box.min.z - 0.4 && c.z < o.box.max.z + 0.4 && o.box.min.y < t.box.min.y + 2) bad.push(`${t.name} in ${o.name}`);
            continue;
          }
          if (shrink(a.box, 0.15).intersectsBox(shrink(b.box, 0.15))) bad.push(`${a.name} overlaps ${b.name}`);
        }
      }
      expect(bad).toEqual([]);
    }, 60_000);
  }
});
