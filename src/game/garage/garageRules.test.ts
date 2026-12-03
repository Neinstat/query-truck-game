import { describe, expect, it } from 'vitest';
import { FRONT_REACH } from '../truck/exterior';
import { TRUCK } from '../truck/world';
import { GARAGE, GARAGE_CAMERA, TRUCK_TOP, GRANDPA_SPOT, inGarage, lookAngles, MANAGER_SPOT } from './garageRules';

describe('the garage', () => {
  it('has a ceiling above the truck roof sign', () => {
    expect(GARAGE.height).toBeGreaterThan(TRUCK_TOP + 0.3);
  });

  it('holds the whole trailer and the car, nose to roller door with room to spare', () => {
    expect(FRONT_REACH).toBeGreaterThan(9);
    expect(GARAGE.minX).toBeLessThan(-FRONT_REACH - 0.5);
  });

  it('has the player, Grandpa and The Manager inside, clear of the truck', () => {
    for (const p of [GARAGE_CAMERA, GRANDPA_SPOT, MANAGER_SPOT]) {
      expect(inGarage(p)).toBe(true);
      expect(Math.abs(p.z) > TRUCK.depth / 2 + 0.4 || Math.abs(p.x) > TRUCK.length / 2 + 0.4).toBe(true);
    }
  });

  it('looks towards the truck (+z) and turns one way for Grandpa (by the car) and the other for The Manager', () => {
    const truck = lookAngles(GARAGE_CAMERA, 'truck');
    // yaw π looks along +z, where −x (the car, Grandpa) is on the right and a smaller yaw turns right.
    expect(Math.abs(Math.abs(truck.yaw) - Math.PI)).toBeLessThan(0.5);
    const g = lookAngles(GARAGE_CAMERA, 'grandpa');
    const m = lookAngles(GARAGE_CAMERA, 'manager');
    const rel = (a: number) => Math.atan2(Math.sin(a - truck.yaw), Math.cos(a - truck.yaw));
    expect(rel(g.yaw)).toBeLessThan(0);
    expect(rel(m.yaw)).toBeGreaterThan(0);
  });
});

import { DOOR, MANAGER_START, STAGES, standAt } from './garageRules';
import { STORY_EN } from '../../app/storyScript';

describe('the first meeting', () => {
  it('has Grandpa walk up to you, and The Manager come in through the side door from outside', () => {
    expect(standAt('grandpa', 'start')).not.toEqual(standAt('grandpa', 'greet'));
    expect(inGarage(standAt('grandpa', 'greet'))).toBe(true);
    expect(inGarage(MANAGER_START)).toBe(false);
    expect(inGarage(standAt('manager', 'meet'))).toBe(true);
    expect(DOOR.z).toBeGreaterThan(GARAGE.minZ);
    expect(DOOR.z).toBeLessThan(GARAGE.maxZ);
  });

  it('goes through the stages in order, never back, with the Manager only after the door', () => {
    const order = STORY_EN.filter((b) => b.scene === 'garage' && b.stage).map((b) => STAGES.indexOf(b.stage!));
    expect(order).toEqual([...order].sort((a, b) => a - b));
    const firstManager = STORY_EN.findIndex((b) => b.who === 'manager');
    const doorAt = STORY_EN.findIndex((b) => b.stage === 'door');
    expect(doorAt).toBeGreaterThan(-1);
    expect(firstManager).toBeGreaterThan(doorAt);
  });

  it('offers a look around before The Manager arrives', () => {
    const lookAt = STORY_EN.findIndex((b) => b.hint === 'look');
    expect(lookAt).toBeGreaterThan(-1);
    expect(lookAt).toBeLessThan(STORY_EN.findIndex((b) => b.stage === 'door'));
  });
});
