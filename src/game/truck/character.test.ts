import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { LOOKS } from '../../sql-core/truck/orders';
import { kindFor } from './looks';
import { GROUND_Y } from './world';

beforeAll(() => {
  const ctx = new Proxy({}, { get: (_, key) => (key === 'measureText' ? () => ({ width: 10 }) : () => undefined), set: () => true });
  (globalThis as unknown as { document: unknown }).document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) };
});

/** The world-space bounding box of every mesh of a model. */
function boxes(root: THREE.Object3D): THREE.Box3[] {
  root.updateMatrixWorld(true);
  const out: THREE.Box3[] = [];
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.geometry.computeBoundingBox();
    out.push(mesh.geometry.boundingBox!.clone().applyMatrix4(mesh.matrixWorld));
  });
  return out;
}

/** True when every part touches (or overlaps) another so the whole is one piece: nothing floats. Returns the strays. */
function floating(list: THREE.Box3[], gap = 0.015): number[] {
  const parent = list.map((_, i) => i);
  const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      if (list[i].clone().expandByScalar(gap).intersectsBox(list[j])) parent[find(i)] = find(j);
    }
  }
  // The biggest group is the figure; anything outside it is floating.
  const sizes = new Map<number, number>();
  list.forEach((_, i) => sizes.set(find(i), (sizes.get(find(i)) ?? 0) + 1));
  const main = [...sizes.entries()].sort((a, b) => b[1] - a[1])[0][0];
  return list.map((_, i) => i).filter((i) => find(i) !== main);
}

/**
 * The parts of a figure that hang in the air: a part is attached when at least one of its points touches (or sinks
 * into) another part. Boxes around parts cannot tell (a tie in front of the chest is inside the torso's box), so this
 * looks at the real surfaces: from sample points of each part, short rays in the six axis directions must hit another
 * part within 2 cm. Returns what floats (owner, 2 Dec 2026: "I do not want anything floating").
 */
function hanging(root: THREE.Object3D, reach = 0.02): string[] {
  root.updateMatrixWorld(true);
  const meshes: THREE.Mesh[] = [];
  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh);
  });
  // Rays must see both sides of every surface (a point inside a part still touches it).
  const sides = meshes.map((m) => (m.material as THREE.Material).side);
  meshes.forEach((m) => ((m.material as THREE.Material).side = THREE.DoubleSide));
  const ray = new THREE.Raycaster();
  ray.near = 0;
  ray.far = reach;
  const dirs = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, -1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 0, -1)];
  // Which parts touch which: a graph, then the biggest connected group is the body; anything outside it hangs in the air.
  const parent = meshes.map((_, i) => i);
  const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  meshes.forEach((mesh, index) => {
    const others = meshes.filter((m) => m !== mesh);
    const position = mesh.geometry.attributes.position;
    const stride = Math.max(1, Math.ceil(position.count / 120));
    const v = new THREE.Vector3();
    for (let i = 0; i < position.count; i += stride) {
      v.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld);
      for (const d of dirs) {
        ray.set(v, d);
        const hit = ray.intersectObjects(others, false)[0];
        if (hit) parent[find(index)] = find(meshes.indexOf(hit.object as THREE.Mesh));
      }
    }
  });
  const mainOf = () => {
    const weight = new Map<number, number>();
    meshes.forEach((m, i) => weight.set(find(i), (weight.get(find(i)) ?? 0) + m.geometry.attributes.position.count));
    return [...weight.entries()].sort((a, b) => b[1] - a[1])[0][0];
  };
  // A part that is still loose may be buried inside another one (a leg's top inside the hips): a point of it that lies
  // inside another part (an odd number of crossings along a ray) attaches it.
  const main0 = mainOf();
  meshes.forEach((mesh, index) => {
    if (find(index) === main0) return;
    const position = mesh.geometry.attributes.position;
    const v = new THREE.Vector3();
    for (let i = 0; i < position.count; i += Math.max(1, Math.ceil(position.count / 12))) {
      v.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld);
      const long = new THREE.Raycaster(v, new THREE.Vector3(1, 0.001, 0.001).normalize(), 0, 3);
      for (const other of meshes) if (other !== mesh && long.intersectObject(other, false).length % 2 === 1) parent[find(index)] = find(meshes.indexOf(other));
    }
  });
  meshes.forEach((m, i) => ((m.material as THREE.Material).side = sides[i]));
  const main = mainOf();
  return meshes.map((m, i) => ({ m, i })).filter(({ i }) => find(i) !== main).map(({ m, i }) => `${m.geometry.type} #${i}`);
}

describe('customers: quality control', () => {
  it('the hanging-parts check catches a plate floating in front of a body', () => {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial()));
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.5, 0.02), new THREE.MeshLambertMaterial());
    plate.position.set(0, 0, -0.6);
    g.add(plate);
    expect(hanging(g)).toEqual(['BoxGeometry #1']);
    plate.position.z = -0.51;
    expect(hanging(g)).toEqual([]);
  });

  it('the floating-parts check really catches a loose part', () => {
    const a = new THREE.Box3(new THREE.Vector3(0, 0, 0), new THREE.Vector3(1, 1, 1));
    const b = new THREE.Box3(new THREE.Vector3(0.9, 0, 0), new THREE.Vector3(2, 1, 1));
    const c = new THREE.Box3(new THREE.Vector3(5, 0, 0), new THREE.Vector3(6, 1, 1));
    expect(floating([a, b])).toEqual([]);
    expect(floating([a, b, c])).toEqual([2]);
  });

  it('every low-poly person is one connected piece, stands on the ground and has a sensible size', { timeout: 120_000 }, async () => {
    const { buildCustomer } = await import('./build');
    let checked = 0;
    for (const look of LOOKS) {
      for (let seed = 1; seed <= 80; seed++) {
        if (kindFor(seed) !== 'person') continue;
        const model = buildCustomer(look, seed);
        const all = boxes(model.root);
        const label = `${look} #${seed}`;
        expect(floating(all), `${label}: parts floating free of the body`).toEqual([]);
        if (seed <= 16) expect(hanging(model.root).join(', '), `${label}: parts hanging in the air`).toBe('');
        const total = new THREE.Box3();
        all.forEach((b) => total.union(b));
        // Feet on the ground (the root stands at GROUND_Y), height between a small adult and a tall one.
        expect(total.min.y, `${label}: feet`).toBeGreaterThan(GROUND_Y - 0.03);
        expect(total.min.y, `${label}: feet`).toBeLessThan(GROUND_Y + 0.05);
        const height = total.max.y - total.min.y;
        expect(height, `${label}: height`).toBeGreaterThan(1.45);
        expect(height, `${label}: height`).toBeLessThan(2.2); // the tallest people with a beanie and its bobble
        // Not wider than tall.
        expect(total.max.x - total.min.x, `${label}: width`).toBeLessThan(height * 0.6);
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(200);
  });

  it('The Manager carries nothing, hangs his arms slightly forward (never back) and wears a solid tie', async () => {
    const { buildManager } = await import('./character');
    const m = buildManager();
    m.updateMatrixWorld(true);
    // Each arm is the shoulder ball, the upper sleeve and an elbow (a joint ball, the forearm sleeve, the cuff and the hand): nothing is held (the old report tablet was removed).
    const armGroups = m.children.filter((c) => c.type === 'Group' && c.children.length > 0 && Math.abs(c.position.x) > 0.2);
    expect(armGroups.length).toBe(2);
    for (const arm of armGroups) {
      expect(arm.children.length, 'shoulder, upper sleeve, elbow').toBe(3);
      expect(arm.children.find((c) => c.type === 'Group')!.children.length, 'nothing in the hand').toBe(4);
      // Hanging forward: the hand (at the bottom of the arm) is at or in front of the shoulder (z grows backwards).
      const hand = new THREE.Vector3(0, -0.57, 0).applyMatrix4(arm.matrix);
      expect(hand.z, 'the hand does not point backwards').toBeLessThanOrEqual(arm.position.z + 1e-6);
    }
    const all = boxes(m);
    expect(floating(all), 'parts floating free of the body').toEqual([]);
    expect(hanging(m), 'The Manager: parts hanging in the air').toEqual([]);
  });
});
