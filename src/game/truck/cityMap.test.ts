import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { buildCityMap, mapCamera, ROADS, spotOnPicture, STOP_AT, type MapStop } from './cityMap';

describe('the 3D city map', () => {
  it('builds a model with something at every stop', () => {
    const city = buildCityMap();
    expect(city.children.length).toBeGreaterThan(100);
    const box = new THREE.Box3();
    city.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (mesh.isMesh) box.expandByObject(mesh);
    });
    for (const p of Object.values(STOP_AT)) {
      expect(p.x > box.min.x && p.x < box.max.x && p.z > box.min.z && p.z < box.max.z).toBe(true);
    }
  });
  it('puts every stop inside the picture, apart from each other, and the roads join known stops', () => {
    const camera = mapCamera(1.6);
    const spots = (Object.keys(STOP_AT) as MapStop[]).map((s) => ({ s, ...spotOnPicture(s, camera) }));
    for (const p of spots) {
      expect(p.x, p.s).toBeGreaterThan(8);
      expect(p.x, p.s).toBeLessThan(92);
      expect(p.y, p.s).toBeGreaterThan(10);
      expect(p.y, p.s).toBeLessThan(90);
    }
    for (const a of spots) for (const b of spots) if (a.s < b.s) expect(Math.hypot(a.x - b.x, (a.y - b.y) * 1.6), `${a.s} ${b.s}`).toBeGreaterThan(12);
    for (const [a, b] of ROADS) expect(STOP_AT[a] && STOP_AT[b]).toBeTruthy();
  });
});
