import * as THREE from 'three';
import type { Box3 } from './world';

/**
 * A white outline that follows the shape of what it points at (owner, 3 Dec 2026: a box or brackets looked wrong; the tour and the
 * hints should outline the customer, or the fridge, itself). It is the classic "inverted hull": every part of the object is
 * drawn again a little larger, in white, facing inwards, so only a rim around the silhouette shows and nothing is ever drawn
 * across the object. Depth-tested like everything else, so a lamp in front still hides it.
 */
export class Outline {
  readonly group = new THREE.Group();
  private pairs: { src: THREE.Mesh; hull: THREE.Mesh; mask: THREE.Mesh; size: THREE.Vector3; centre: THREE.Vector3 }[] = [];
  private readonly material = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.BackSide, fog: false, depthWrite: false,
    // Only outside the silhouette: the masks below write 1 into the stencil where the object is, the rim draws where it is not.
    stencilWrite: true, stencilRef: 1, stencilFunc: THREE.NotEqualStencilFunc, stencilFail: THREE.KeepStencilOp, stencilZFail: THREE.KeepStencilOp, stencilZPass: THREE.KeepStencilOp });
  private readonly maskMaterial = new THREE.MeshBasicMaterial({
    colorWrite: false, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    stencilWrite: true, stencilRef: 1, stencilFunc: THREE.AlwaysStencilFunc, stencilZPass: THREE.ReplaceStencilOp, stencilFail: THREE.KeepStencilOp, stencilZFail: THREE.KeepStencilOp });
  private readonly world = new THREE.Matrix4();
  private readonly scale = new THREE.Vector3();
  private readonly quat = new THREE.Quaternion();
  private readonly pos = new THREE.Vector3();
  /** How thick the rim is (m). */
  thickness = 0.025;

  constructor() {
    this.group.renderOrder = 5;
  }

  /** Outline these parts (an empty list clears it). */
  set(meshes: THREE.Mesh[]): void {
    for (const p of this.pairs) { this.group.remove(p.hull); this.group.remove(p.mask); }
    this.pairs = meshes.map((src) => {
      src.geometry.computeBoundingBox();
      const bb = src.geometry.boundingBox ?? new THREE.Box3();
      const hull = new THREE.Mesh(src.geometry, this.material);
      hull.matrixAutoUpdate = false;
      hull.frustumCulled = false;
      hull.renderOrder = 6;
      const mask = new THREE.Mesh(src.geometry, this.maskMaterial);
      mask.matrixAutoUpdate = false;
      mask.frustumCulled = false;
      mask.renderOrder = 5;
      this.group.add(mask, hull);
      return { src, hull, mask, size: bb.getSize(new THREE.Vector3()), centre: bb.getCenter(new THREE.Vector3()) };
    });
    this.group.visible = this.pairs.length > 0;
  }

  get active(): boolean {
    return this.pairs.length > 0;
  }

  /** Follow the parts (people walk) and pulse a little. */
  update(time: number): void {
    if (!this.pairs.length) return;
    void time;
    for (const { src, hull, mask, size, centre } of this.pairs) {
      src.updateWorldMatrix(true, false);
      src.matrixWorld.decompose(this.pos, this.quat, this.scale);
      const k = (extent: number, s: number) => Math.min(1.7, 1 + (2 * this.thickness) / Math.max(0.02, extent * Math.abs(s)));
      const grow = new THREE.Vector3(k(size.x, this.scale.x), k(size.y, this.scale.y), k(size.z, this.scale.z));
      // Scale about the middle of the part (in its own axes), then place it where the part is.
      this.world
        .copy(src.matrixWorld)
        .multiply(new THREE.Matrix4().makeTranslation(centre.x, centre.y, centre.z))
        .multiply(new THREE.Matrix4().makeScale(grow.x, grow.y, grow.z))
        .multiply(new THREE.Matrix4().makeTranslation(-centre.x, -centre.y, -centre.z));
      hull.matrix.copy(this.world);
      hull.matrixWorldNeedsUpdate = true;
      mask.matrix.copy(src.matrixWorld);
      mask.matrixWorldNeedsUpdate = true;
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
