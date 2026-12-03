import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { TourMarker } from './tourMarker';
import { INTERACTABLE_BOXES, TRUCK } from './world';

/**
 * The tour's arrow (owner, 3 Dec 2026: it went through the roof at the calendar): for every object, seen from where the
 * tour looks at it, the arrow must stand inside the truck (under the ceiling, above the floor, within the walls).
 */
describe('the tour arrow', () => {
  it('stays inside the truck for every object, from the front and from the side', () => {
    for (const { id, box } of INTERACTABLE_BOXES) {
      for (const from of [[0, 1.5, -0.6], [0, 1.5, 0.6], [-1.8, 1.5, 0], [1.8, 1.5, 0]] as const) {
        const marker = new TourMarker();
        marker.show(box);
        const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 50);
        camera.position.set(from[0], from[1], from[2]);
        const c = new THREE.Vector3((box.min.x + box.max.x) / 2, (box.min.y + box.max.y) / 2, (box.min.z + box.max.z) / 2);
        camera.lookAt(c);
        camera.updateMatrixWorld(true);
        marker.update(1, true, camera);
        const p = marker.group.children[1].position;
        expect(p.y, `${id} floor`).toBeGreaterThan(0.1);
        expect(p.y, `${id} ceiling`).toBeLessThan(TRUCK.height - 0.1);
        expect(Math.abs(p.x), `${id} x`).toBeLessThan(TRUCK.length / 2);
        expect(Math.abs(p.z), `${id} z`).toBeLessThan(TRUCK.depth / 2);
      }
    }
  });
});
