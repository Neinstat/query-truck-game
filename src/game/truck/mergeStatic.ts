import * as THREE from 'three';

/**
 * Fewer drawing jobs (owner, 10 Dec 2026: 30 fps on an M1 Air with 2280 draw calls but only 114k triangles: the processor, not the
 * graphics, was the limit). A place is built from a thousand small boxes and shapes, each one a separate job for the graphics card.
 * Everything that never moves is merged into a few big meshes, one per material and per patch of ground (so the camera can still skip
 * the patches it does not see). What moves is found by asking the place to animate at a few moments and seeing which objects
 * moved; those, hidden things, see-through things and anything marked `userData.noMerge` stay as they are. The look is identical.
 */
const CELL = 14;

type Probe = (time: number, rain: number) => void;

const key = (o: THREE.Object3D): string => `${o.visible ? 1 : 0}|${o.matrixWorld.elements.map((v) => v.toFixed(4)).join(',')}`;

/** Merge the static meshes under `root` in place. Returns how many meshes there were and how many remain, for tests and the dev panel. */
export function mergeStatic(root: THREE.Object3D, animate?: Probe): { before: number; after: number } {
  root.updateMatrixWorld(true);
  const all: THREE.Object3D[] = [];
  root.traverse((o) => all.push(o));
  // Which objects move? Ask the place to animate at different moments, with and without rain.
  const animated = new Set<THREE.Object3D>();
  if (animate) {
    const before = new Map(all.map((o) => [o, key(o)]));
    for (const [t, rain] of [[1.7, 0], [3.9, 0.8], [7.3, 0.3], [11.1, 0]] as const) {
      animate(t, rain);
      root.updateMatrixWorld(true);
      for (const o of all) if (before.get(o) !== key(o)) animated.add(o);
    }
    animate(0, 0);
    root.updateMatrixWorld(true);
  }
  const buckets = new Map<string, { meshes: THREE.Mesh[]; material: THREE.Material }>();
  const rootInverse = new THREE.Matrix4().copy(root.matrixWorld).invert();
  let before = 0;
  const moving = (o: THREE.Object3D): boolean => {
    for (let p: THREE.Object3D | null = o; p && p !== root.parent; p = p.parent) if (animated.has(p) || p.userData.noMerge || !p.visible) return true;
    return false;
  };
  const centre = new THREE.Vector3();
  for (const o of all) {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) continue;
    before++;
    const material = mesh.material;
    const geometry = mesh.geometry as THREE.BufferGeometry;
    if (Array.isArray(material) || !geometry || (mesh as unknown as { isInstancedMesh?: boolean }).isInstancedMesh || (mesh as unknown as { isSkinnedMesh?: boolean }).isSkinnedMesh) continue;
    if (material.transparent || material.depthWrite === false || moving(mesh)) continue;
    if (mesh.onBeforeRender !== THREE.Object3D.prototype.onBeforeRender || mesh.customDepthMaterial || mesh.userData.noMerge) continue;
    if (!geometry.attributes.position || !geometry.attributes.normal) continue;
    if (!geometry.boundingSphere) geometry.computeBoundingSphere();
    centre.copy(geometry.boundingSphere!.center).applyMatrix4(mesh.matrixWorld);
    const attrs = Object.keys(geometry.attributes).sort().join(',');
    const id = [material.uuid, attrs, mesh.castShadow ? 1 : 0, mesh.receiveShadow ? 1 : 0, mesh.renderOrder, Math.floor(centre.x / CELL), Math.floor(centre.z / CELL)].join('|');
    let bucket = buckets.get(id);
    if (!bucket) buckets.set(id, (bucket = { meshes: [], material }));
    bucket.meshes.push(mesh);
  }
  let after = before;
  const local = new THREE.Matrix4();
  for (const { meshes, material } of buckets.values()) {
    if (meshes.length < 2) continue;
    const parts: THREE.BufferGeometry[] = [];
    for (const mesh of meshes) {
      let g = (mesh.geometry as THREE.BufferGeometry).clone();
      if (g.index) g = g.toNonIndexed();
      for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal' && name !== 'uv' && name !== 'color') g.deleteAttribute(name);
      local.multiplyMatrices(rootInverse, mesh.matrixWorld);
      g.applyMatrix4(local);
      // A mirrored mesh (a negative scale) turns its triangles inside out: put them back.
      if (local.determinant() < 0) {
        for (const name of Object.keys(g.attributes)) {
          const a = g.attributes[name] as THREE.BufferAttribute;
          const n = a.itemSize;
          for (let i = 0; i + 2 < a.count; i += 3) {
            for (let k = 0; k < n; k++) {
              const x = a.getComponent(i + 1, k);
              a.setComponent(i + 1, k, a.getComponent(i + 2, k));
              a.setComponent(i + 2, k, x);
            }
          }
        }
      }
      parts.push(g);
    }
    const merged = mergeGeometries(parts);
    if (!merged) continue;
    const out = new THREE.Mesh(merged, material);
    out.castShadow = meshes[0].castShadow;
    out.receiveShadow = meshes[0].receiveShadow;
    out.renderOrder = meshes[0].renderOrder;
    out.matrixAutoUpdate = false;
    out.name = 'merged';
    root.add(out);
    for (const mesh of meshes) mesh.removeFromParent();
    after -= meshes.length - 1;
  }
  return { before, after };
}

/** Join geometries that have the same attributes (all non-indexed here) into one. */
function mergeGeometries(list: THREE.BufferGeometry[]): THREE.BufferGeometry | null {
  if (list.length === 0) return null;
  const names = Object.keys(list[0].attributes);
  const out = new THREE.BufferGeometry();
  for (const name of names) {
    const first = list[0].attributes[name] as THREE.BufferAttribute;
    const total = list.reduce((n, g) => n + g.attributes[name].count, 0);
    const array = new Float32Array(total * first.itemSize);
    let at = 0;
    for (const g of list) {
      const a = g.attributes[name] as THREE.BufferAttribute;
      for (let i = 0; i < a.count; i++) for (let k = 0; k < a.itemSize; k++) array[at++] = a.getComponent(i, k);
    }
    out.setAttribute(name, new THREE.BufferAttribute(array, first.itemSize));
  }
  out.computeBoundingSphere();
  out.computeBoundingBox();
  return out;
}
