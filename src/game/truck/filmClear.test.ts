import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { SHOTS, filmAt } from './cinematic';

beforeAll(() => {
  const ctx = new Proxy({}, { get: (_, key) => (key === 'measureText' ? () => ({ width: 10 }) : () => undefined), set: () => true });
  (globalThis as unknown as { document: unknown }).document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) };
});

/**
 * Quality control for the title film (owner, 3 Dec 2026: one shot began inside a tree, another had a big bush on the footpath):
 * along every shot the camera must not be inside or right against a tree, a bush or a prop, and the straight line to
 * what it looks at must not run through the leaves of a tree. (The truck and the car are not in the place's group, so the
 * line may end on them; everything else in the park counts.)
 */
describe('the title film is never blocked', () => {
  it('keeps every shot clear of trees, bushes and props', async () => {
    const { buildPlace } = await import('./scenery');
    const park = buildPlace('park');
    park.updateMatrixWorld(true);
    const solids: THREE.Mesh[] = [];
    park.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || m.userData.path) return;
      const b = new THREE.Box3().setFromObject(m);
      if (b.max.y - b.min.y < 0.35 || b.max.y < 0.4 || b.max.x - b.min.x > 30) return; // the ground, walks and kerbs
      solids.push(m);
    });
    const ray = new THREE.Raycaster();
    const AROUND = [-1, 0, 1].flatMap((x) => [-1, 0, 1].flatMap((y) => [-1, 0, 1].map((z) => new THREE.Vector3(x, y, z)))).filter((d) => d.lengthSq() > 0).map((d) => d.normalize());
    const problems: string[] = [];
    for (const shot of SHOTS) {
      for (let k = 1; k <= 9; k++) {
        const t = SHOTS.slice(0, SHOTS.indexOf(shot)).reduce((s, x) => s + x.seconds, 0) + (shot.seconds * k) / 10;
        const { at, look } = filmAt(t);
        const cam = new THREE.Vector3(at.x, at.y, at.z);
        const target = new THREE.Vector3(look.x, look.y, look.z);
        const label = `${shot.name} ${k}/10 at (${at.x.toFixed(1)}, ${at.y.toFixed(1)}, ${at.z.toFixed(1)})`;
        // The camera itself: nothing within 1 m in any direction (a leaf a hand's width from the lens fills the screen).
        ray.far = 1;
        const against = AROUND.some((d) => {
          ray.set(cam, d);
          return ray.intersectObjects(solids, false).length > 0;
        });
        if (against) problems.push(`${label} is right against something`);
        // The line of sight: stop at the target; a hit in the first 70 % is a blocked view.
        const dir = target.clone().sub(cam);
        const len = dir.length();
        ray.set(cam, dir.normalize());
        ray.far = len * 0.7;
        const hit = ray.intersectObjects(solids, false)[0];
        if (hit) problems.push(`${label} looks through something at ${hit.distance.toFixed(1)} m`);
      }
    }
    expect(problems).toEqual([]);
  });
});
