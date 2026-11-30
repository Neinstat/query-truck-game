import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { PLACES } from '../../sql-core/truck/places';
import { CAR } from './car';
import { PLACE_PROPS, propRadius, GROUND_Y, TRUCK } from './world';

beforeAll(() => {
  const ctx = new Proxy({}, { get: (_, key) => (key === 'measureText' ? () => ({ width: 10 }) : () => undefined), set: () => true });
  (globalThis as unknown as { document: unknown }).document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) };
});

describe('the tow car and the trailer', () => {
  it('is a minivan about 5 m long, 2 m wide and 1.75 m high, standing on the ground', async () => {
    const { buildCar } = await import('./car');
    const box = new THREE.Box3().setFromObject(buildCar());
    expect(box.max.x - box.min.x).toBeGreaterThan(CAR.length - 0.2);
    expect(box.max.x - box.min.x).toBeLessThan(CAR.length + 0.8); // the tow ball sticks out behind
    expect(box.max.z - box.min.z).toBeGreaterThan(CAR.width - 0.1);
    expect(box.max.z - box.min.z).toBeLessThan(CAR.width + 0.7); // the mirrors
    expect(box.max.y - GROUND_Y).toBeGreaterThan(1.7);
    expect(box.max.y - GROUND_Y).toBeLessThan(1.95);
    expect(box.min.y).toBeCloseTo(GROUND_Y, 1);
  });

  it('has no sign standing on the roof: the whole rig stays low (the logo is a plaque on the wall)', async () => {
    const { buildExterior, SIGN_TOP } = await import('./exterior');
    const box = new THREE.Box3().setFromObject(buildExterior());
    expect(box.max.y).toBeLessThan(TRUCK.height + 0.7);
    expect(SIGN_TOP).toBeLessThan(TRUCK.height + 0.7);
  });

  it('hitches on: the car stands in front of the trailer, nose out, and nothing is behind the trailer', async () => {
    const { buildExterior, COUPLER_X, CAR_X, FRONT_REACH } = await import('./exterior');
    expect(CAR_X + CAR.towBall).toBeCloseTo(COUPLER_X, 5);
    expect(COUPLER_X).toBeLessThan(-TRUCK.length / 2);
    expect(FRONT_REACH).toBeGreaterThan(9);
    const box = new THREE.Box3().setFromObject(buildExterior());
    expect(box.min.x).toBeCloseTo(-FRONT_REACH, 0);
    expect(box.max.x).toBeLessThan(TRUCK.length / 2 + 1);
  });

  for (const place of PLACES) {
    it(`leaves the car's row clear of things in ${place.id}`, async () => {
      const { FRONT_REACH } = await import('./exterior');
      for (const p of PLACE_PROPS[place.id]) {
        // The car's footprint: from its nose to the trailer, a little wider than the car.
        const dx = Math.max(-FRONT_REACH - p.x, 0, p.x - -TRUCK.length / 2);
        const dz = Math.max(Math.abs(p.z) - 1.2, 0);
        expect(Math.hypot(dx, dz), `${p.kind} at ${p.x}, ${p.z}`).toBeGreaterThanOrEqual(propRadius(p) * 0.8);
      }
    });
  }
});
