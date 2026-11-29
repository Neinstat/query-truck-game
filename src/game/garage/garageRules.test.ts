import { describe, expect, it } from 'vitest';
import { TRUCK } from '../truck/world';
import { GARAGE, GARAGE_CAMERA, TRUCK_TOP, GRANDPA_SPOT, inGarage, lookAngles, MANAGER_SPOT } from './garageRules';

describe('the garage', () => {
  it('has a ceiling above the truck roof sign', () => {
    expect(GARAGE.height).toBeGreaterThan(TRUCK_TOP + 0.3);
  });

  it('has the player, Grandpa and The Manager inside, clear of the truck', () => {
    for (const p of [GARAGE_CAMERA, GRANDPA_SPOT, MANAGER_SPOT]) {
      expect(inGarage(p)).toBe(true);
      expect(Math.abs(p.z) > TRUCK.depth / 2 + 0.4 || Math.abs(p.x) > TRUCK.length / 2 + 0.4).toBe(true);
    }
  });

  it('looks towards the truck (+z) and turns one way for Grandpa (by the cab) and the other for The Manager', () => {
    const truck = lookAngles(GARAGE_CAMERA, 'truck');
    // yaw π looks along +z, where −x (the cab, Grandpa) is on the right and a smaller yaw turns right.
    expect(Math.abs(Math.abs(truck.yaw) - Math.PI)).toBeLessThan(0.5);
    const g = lookAngles(GARAGE_CAMERA, 'grandpa');
    const m = lookAngles(GARAGE_CAMERA, 'manager');
    const rel = (a: number) => Math.atan2(Math.sin(a - truck.yaw), Math.cos(a - truck.yaw));
    expect(rel(g.yaw)).toBeLessThan(0);
    expect(rel(m.yaw)).toBeGreaterThan(0);
  });
});
