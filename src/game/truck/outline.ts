import * as THREE from 'three';
import type { Box3 } from './world';

/**
 * What the tour and the hints point at (owner, 3 Dec 2026: the outline follows the shape of the customer or the fridge itself).
 * This only keeps the shapes: a copy of every part that draws its depth, nothing else. `LookPass` renders them into a picture of
 * their own and draws the white rim in screen space, a few pixels wide round the outside of the whole silhouette. That way the
 * rim is one clean line (no stray dark strokes where a hair spike or a handle pokes out of it), is never drawn inside the
 * object, and is hidden where something stands in front.
 */
export class Outline {
  readonly group = new THREE.Group();
  private pairs: { src: THREE.Mesh; mask: THREE.Mesh }[] = [];
  private readonly material = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide });

  /** Outline these parts (an empty list clears it). */
  set(meshes: THREE.Mesh[]): void {
    for (const p of this.pairs) this.group.remove(p.mask);
    this.pairs = meshes.map((src) => {
      // A flat cartoon is a card with see-through corners: its mask must cut out the same pixels, or the outline is a rectangle.
      const srcMat = src.material as THREE.MeshBasicMaterial;
      const cutout = !!srcMat.map && srcMat.alphaTest > 0;
      const mask = new THREE.Mesh(src.geometry, cutout ? new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide, map: srcMat.map, alphaTest: srcMat.alphaTest }) : this.material);
      mask.matrixAutoUpdate = false;
      mask.frustumCulled = false;
      this.group.add(mask);
      return { src, mask };
    });
  }

  get active(): boolean {
    return this.pairs.length > 0;
  }

  /** Follow the parts (people walk). */
  update(_time: number): void {
    for (const { src, mask } of this.pairs) {
      src.updateWorldMatrix(true, false);
      mask.matrix.copy(src.matrixWorld);
      mask.matrixWorldNeedsUpdate = true;
      // The card steps between two walking frames: the cut-out follows.
      const own = mask.material as THREE.MeshBasicMaterial;
      const srcMap = (src.material as THREE.MeshBasicMaterial).map;
      if (own !== this.material && own.map !== srcMap) {
        own.map = srcMap;
        own.needsUpdate = true;
      }
    }
  }
}

/** The small parts of `roots` that lie inside an object's box (the fridge's doors and handles, not the wall behind it). */
export function meshesInBox(roots: THREE.Object3D[], box: Box3, pad = 0.08): THREE.Mesh[] {
  const inside = new THREE.Box3(new THREE.Vector3(box.min.x - pad, box.min.y - pad, box.min.z - pad), new THREE.Vector3(box.max.x + pad, box.max.y + pad, box.max.z + pad));
  const found: THREE.Mesh[] = [];
  const b = new THREE.Box3();
  const size = new THREE.Vector3();
  for (const root of roots) {
    root.updateMatrixWorld(true);
    root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || !m.visible) return;
      b.setFromObject(m);
      b.getSize(size);
      if (Math.max(size.x, size.y, size.z) > 2.2) return;
      if (inside.containsBox(b)) found.push(m);
    });
  }
  return found;
}

/** Every visible part of a figure (a customer). */
export function meshesOf(root: THREE.Object3D): THREE.Mesh[] {
  const found: THREE.Mesh[] = [];
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh && m.visible) found.push(m);
  });
  return found;
}
