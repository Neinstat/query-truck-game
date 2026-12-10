import * as THREE from 'three';

/**
 * Where a place is really solid (owner, 11 Dec 2026: people still walked through a bike rack): measured from the built models, not from
 * a list, so everything that stands there counts: props, racks, bins, trees, fences, walls. Taken before the static meshes are merged.
 * Anything low (paint, paths, grass), overhead (awnings, canopies) or as big as the ground is not an obstacle.
 */
const CELL = 0.4;
const key = (ix: number, iz: number): number => (ix + 2048) * 4096 + (iz + 2048);

export type Solids = (x: number, z: number, margin?: number) => boolean;

export function solidsOf(root: THREE.Object3D, groundAt: (x: number, z: number) => number): Solids {
  root.updateMatrixWorld(true);
  const cells = new Set<number>();
  const box = new THREE.Box3();
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || !mesh.visible || !mesh.geometry) return;
    for (let p: THREE.Object3D | null = mesh; p && p !== root.parent; p = p.parent) if (!p.visible) return;
    box.setFromObject(mesh);
    const sx = box.max.x - box.min.x;
    const sz = box.max.z - box.min.z;
    if (!Number.isFinite(sx) || sx > 40 || sz > 40) return;
    const ground = groundAt((box.min.x + box.max.x) / 2, (box.min.z + box.max.z) / 2);
    if (box.max.y < ground + 0.45 || box.min.y > ground + 1.5) return; // low, or overhead
    if (box.max.y - box.min.y < 0.3) return; // a flat sheet
    for (let ix = Math.floor(box.min.x / CELL); ix <= Math.floor(box.max.x / CELL); ix++) {
      for (let iz = Math.floor(box.min.z / CELL); iz <= Math.floor(box.max.z / CELL); iz++) cells.add(key(ix, iz));
    }
  });
  return (x, z, margin = 0.3) => {
    const r = Math.ceil(margin / CELL);
    const cx = Math.floor(x / CELL);
    const cz = Math.floor(z / CELL);
    for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) if (cells.has(key(cx + i, cz + j))) return true;
    return false;
  };
}
