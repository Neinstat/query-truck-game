import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { TREE_KINDS, tree } from './scenery';

/**
 * Quality control for trees (owner, 2 Dec 2026: crowns floated above their trunks): every tree, of every kind and many
 * seeds and sizes, must be all in one piece (every part touches another, so trunk, limbs and crown are one connected body),
 * must stand on the ground, and must be taller than a person.
 */
describe('trees', () => {
  const touches = (a: THREE.Box3, b: THREE.Box3) => a.clone().expandByScalar(0.03).intersectsBox(b);

  it('are one connected body standing on the ground, taller than a person, in every kind', () => {
    for (const kind of TREE_KINDS) {
      for (let seed = 1; seed <= 60; seed++) {
        const size = 0.7 + (seed % 7) * 0.2;
        const g = new THREE.Group();
        tree(g, size, seed * 17, kind);
        const pieces = g.userData.pieces as THREE.Box3[];
        expect(pieces.length, `${kind} ${seed}`).toBeGreaterThan(3);
        // Union of parts that touch.
        const group = pieces.map((_, i) => i);
        const find = (i: number): number => (group[i] === i ? i : (group[i] = find(group[i])));
        for (let i = 0; i < pieces.length; i++) for (let j = i + 1; j < pieces.length; j++) if (touches(pieces[i], pieces[j])) group[find(i)] = find(j);
        const roots = new Set(pieces.map((_, i) => find(i)));
        expect(roots.size, `${kind} seed ${seed} size ${size}: parts that do not touch the rest`).toBe(1);
        const all = new THREE.Box3();
        for (const b of pieces) all.union(b);
        expect(all.min.y, `${kind} ${seed} stands on the ground`).toBeLessThan(0.05);
        expect(all.min.y, `${kind} ${seed} is not sunk`).toBeGreaterThan(-0.3);
        expect(all.max.y, `${kind} ${seed} is taller than a person`).toBeGreaterThan(3.5 * Math.min(size, 1));
      }
    }
  });

  it('never has red or pink leaves', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const g = new THREE.Group();
      tree(g, 1, seed * 31);
      g.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh) return;
        const hex = (mesh.material as THREE.MeshLambertMaterial).color.getHex();
        const [r, gr, b] = [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
        // Dark green … orange … yellow only: a red leaf has a strong red and little green; a pink one has a lot of blue.
        expect(r > 170 && gr < 120, `red leaf #${hex.toString(16)}`).toBe(false);
        expect(r > 200 && b > 130 && gr < 200, `pink leaf #${hex.toString(16)}`).toBe(false);
      });
    }
  });
});

describe('string lights between lamps', () => {
  it('strings every place with at least one run, and never strings a lone lamp', async () => {
    const { lampRuns } = await import('./scenery');
    const { PLACE_PROPS, BACK_PROPS } = await import('./world');
    expect(lampRuns([{ x: 0, z: 0 }])).toEqual([]);
    expect(lampRuns([{ x: 0, z: 0 }, { x: 8, z: 0 }, { x: 30, z: 0 }]).map((r) => r.length)).toEqual([2]);
    for (const id of ['park', 'skatepark', 'school', 'harbour', 'square'] as const) {
      const lamps = [...PLACE_PROPS[id], ...BACK_PROPS[id]].filter((p) => p.kind === 'lamp');
      expect(lampRuns(lamps).length, id).toBeGreaterThan(0);
    }
  });
  it('never strings a run of lights through the truck or its car', async () => {
    const { lampRuns, crossesTruck } = await import('./scenery');
    const { PLACE_PROPS, BACK_PROPS } = await import('./world');
    for (const id of ['park', 'skatepark', 'school', 'harbour', 'square'] as const) {
      const lamps = [...PLACE_PROPS[id], ...BACK_PROPS[id]].filter((p) => p.kind === 'lamp');
      for (const run of lampRuns(lamps, 12, crossesTruck)) {
        for (let i = 1; i < run.length; i++) expect(crossesTruck(run[i - 1], run[i]), `${id}: ${run[i - 1].x},${run[i - 1].z} to ${run[i].x},${run[i].z}`).toBe(false);
      }
    }
    // A run that would pass over the truck is cut in two.
    expect(crossesTruck({ x: 0, z: -4 }, { x: 0, z: 4.8 })).toBe(true);
    expect(crossesTruck({ x: -10, z: -4 }, { x: 10, z: -4 })).toBe(false);
  });
});
