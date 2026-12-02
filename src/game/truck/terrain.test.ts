import { describe, expect, it, vi } from 'vitest';
import { PLACES } from '../../sql-core/truck/places';
import { FLAT, PARK_PATHS, PARK_PLAZA, PATH_HALF, clearOfPaths, distanceFromFlat, distanceToWalks, groundHeight, parkHeight } from './terrain';
import { PLACE_PROPS, PLACE_ROUTES, TRUCK } from './world';

describe('the park terrain', () => {
  it('is exactly flat on the patch the truck, the car, the queue and the seats use', () => {
    for (let x = FLAT.x1; x <= FLAT.x2; x += 1) for (let z = FLAT.z1; z <= FLAT.z2; z += 1) expect(parkHeight(x, z)).toBe(0);
    for (const point of PLACE_ROUTES.park) expect(distanceFromFlat(point.x, point.z)).toBe(0);
    expect(distanceFromFlat(-TRUCK.length / 2 - 7, 0)).toBe(0); // the car's nose
  });
  it('rises round it, never goes below the flat level and has real hills far away', () => {
    let max = 0;
    for (let x = -80; x <= 80; x += 2) {
      for (let z = -100; z <= 40; z += 2) {
        const h = parkHeight(x, z);
        expect(h).toBeGreaterThanOrEqual(0);
        max = Math.max(max, h);
      }
    }
    expect(max).toBeGreaterThan(2);
    expect(max).toBeLessThan(8);
    expect(parkHeight(-20, -45)).toBeGreaterThan(0.3); // already rolling a little behind the first row of trees
  });
  it('changes gently: no step bigger than 0.8 m over a metre (the thin terraces are ledges, not walls)', () => {
    for (let x = -80; x < 80; x += 1) for (let z = -100; z < 40; z += 1) {
      expect(Math.abs(parkHeight(x + 1, z) - parkHeight(x, z))).toBeLessThan(0.8);
      expect(Math.abs(parkHeight(x, z + 1) - parkHeight(x, z))).toBeLessThan(0.8);
    }
  });
  it('leaves the other places flat, and keeps every prop of the park on the patch or on gentle ground', () => {
    for (const place of PLACES) if (place.id !== 'park') expect(groundHeight(place.id, 20, -30)).toBe(0);
    for (const p of PLACE_PROPS.park) expect(parkHeight(p.x, p.z), `${p.kind} at ${p.x}, ${p.z}`).toBeLessThan(1.5);
  });

  it('has terraces: the ground is stepped, flat in between, not a smooth slope', () => {
    // Along a line out into the lawn, count how many metres are almost level while the height is still rising overall.
    let level = 0;
    let samples = 0;
    for (let z = -30; z > -90; z -= 0.25) {
      const a = parkHeight(40, z);
      const b = parkHeight(40, z - 0.25);
      samples++;
      if (Math.abs(a - b) < 0.01) level++;
    }
    expect(level / samples).toBeGreaterThan(0.25);
  });

  it('has winding, perfectly level walks and a plaza, with no tree, table or bench on them', () => {
    expect(PARK_PATHS.length).toBeGreaterThanOrEqual(2);
    for (const line of PARK_PATHS) {
      expect(line.length, 'a winding walk has many points').toBeGreaterThan(10);
      for (let i = 1; i < line.length; i++) {
        const [ax, az] = line[i - 1];
        const [bx, bz] = line[i];
        const len = Math.hypot(bx - ax, bz - az);
        expect(len, 'pieces are short, so the walk bends smoothly').toBeLessThan(2.5);
        for (const side of [-PATH_HALF, 0, PATH_HALF]) {
          const px = ax - ((bz - az) / len) * side;
          const pz = az + ((bx - ax) / len) * side;
          expect(parkHeight(px, pz), `the walk at ${px.toFixed(1)}, ${pz.toFixed(1)} is level`).toBe(0);
        }
      }
    }
    expect(parkHeight(PARK_PLAZA.x + PARK_PLAZA.r - 0.2, PARK_PLAZA.z)).toBe(0);
    for (const p of PLACE_PROPS.park) {
      if (!['tree', 'picnicTable', 'bench', 'bistroSet'].includes(p.kind)) continue;
      expect(clearOfPaths(p.x, p.z, 0.5), `${p.kind} at ${p.x}, ${p.z}`).toBe(true);
    }
  });

  it('keeps every tree, bush and prop of the park off the walks (the park is built and scanned)', async () => {
    const beforeAll = globalThis as unknown as { document?: unknown };
    beforeAll.document = { createElement: () => ({ width: 0, height: 0, getContext: () => new Proxy({}, { get: () => () => undefined, set: () => true }) }) };
    const THREE = await import('three');
    const { buildPlace } = await import('./scenery');
    const { GROUND_Y } = await import('./world');
    const warn = vi.spyOn(console, 'error').mockImplementation(() => {});
    const park = buildPlace('park');
    expect(warn).not.toHaveBeenCalled(); // e.g. merged geometries with mixed attributes come back null
    warn.mockRestore();
    park.traverse((o) => {
      const mesh = o as import('three').Mesh;
      if (mesh.isMesh) expect(mesh.geometry).toBeTruthy();
    });
    park.updateMatrixWorld(true);
    const standing: string[] = [];
    park.traverse((o) => {
      const mesh = o as import('three').Mesh;
      if (!mesh.isMesh || (mesh as unknown as { isInstancedMesh?: boolean }).isInstancedMesh || mesh.userData.path || mesh.userData.ground) return;
      const box = new THREE.Box3().setFromObject(mesh);
      const size = box.getSize(new THREE.Vector3());
      if (size.y > 60 || size.x > 30 || size.z > 30) return; // the sky, the skyline and the long strips
      if (box.min.y > GROUND_Y + 3.5) return; // string lights, treetops high above
      if (box.max.y < GROUND_Y + 0.3) return; // flat patches
      const cx = (box.min.x + box.max.x) / 2;
      const cz = (box.min.z + box.max.z) / 2;
      if (distanceToWalks(cx, cz) < PATH_HALF - 0.1 && cz < -9) standing.push(`${cx.toFixed(1)}, ${cz.toFixed(1)} (${size.x.toFixed(1)} x ${size.y.toFixed(1)})`);
    });
    expect(standing, 'things standing on a walk').toEqual([]);
    // Nothing floats (owner, 2 Dec 2026: a trailer hung in the air): every prop, tree and trailer rests on the ground under it.
    const floating: string[] = [];
    for (const child of park.children) {
      if (!(child as import('three').Group).isGroup || child.userData.noShadow) continue;
      const box = new THREE.Box3().setFromObject(child);
      if (box.isEmpty()) continue;
      const ground = GROUND_Y + parkHeight(child.position.x, child.position.z);
      const base = ground;
      if (child.position.x === 0 && child.position.z === 0) continue; // the festoon bulbs hang from their wires
      if (box.min.y - base > 0.12 || box.min.y - ground < -0.8) floating.push(`${child.position.x.toFixed(1)}, ${child.position.z.toFixed(1)} (${child.children.length} parts, box ${box.min.x.toFixed(1)}..${box.max.x.toFixed(1)} x ${box.min.z.toFixed(1)}..${box.max.z.toFixed(1)}) bottom ${(box.min.y - base).toFixed(2)} m over the ground`);
    }
    expect(floating, 'things floating or sunk').toEqual([]);
  }, 120_000); // building the whole park takes a few seconds, more on a slow CI machine
});
