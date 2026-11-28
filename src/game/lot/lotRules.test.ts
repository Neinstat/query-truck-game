import { describe, expect, it } from 'vitest';
import { canTalk, LOT_BOUNDS, LOT_START, resolveWalk, SELLER, sideOf, SIDES, stageFor } from './lotRules';
import { TRUCK } from '../truck/world';

describe('truck lot rules', () => {
  it('names the side of the truck you stand at, and nothing when far away', () => {
    expect(sideOf({ x: 0, z: -TRUCK.depth / 2 - 1.5 })).toBe('front');
    expect(sideOf({ x: 0, z: TRUCK.depth / 2 + 1.5 })).toBe('back');
    expect(sideOf({ x: -TRUCK.length / 2 - 1.5, z: 0 })).toBe('left');
    expect(sideOf({ x: TRUCK.length / 2 + 1.5, z: 0 })).toBe('right');
    expect(sideOf({ x: LOT_START.x, z: LOT_START.z })).toBeNull();
    expect(new Set(SIDES).size).toBe(4);
  });
  it('never lets you walk into the truck, the seller or out of the lot', () => {
    const inTruck = resolveWalk({ x: 0.2, z: 0.1 });
    expect(Math.abs(inTruck.x) >= TRUCK.length / 2 || Math.abs(inTruck.z) >= TRUCK.depth / 2).toBe(true);
    const onSeller = resolveWalk({ x: SELLER.x, z: SELLER.z });
    expect(Math.hypot(onSeller.x - SELLER.x, onSeller.z - SELLER.z)).toBeGreaterThanOrEqual(0.69);
    const far = resolveWalk({ x: 99, z: -99 });
    expect(far.x).toBe(LOT_BOUNDS.maxX);
    expect(far.z).toBe(LOT_BOUNDS.minZ);
  });
  it('the start is on the lot, outside the truck, and the seller is out of reach until you walk up', () => {
    expect(resolveWalk({ x: LOT_START.x, z: LOT_START.z })).toEqual({ x: LOT_START.x, z: LOT_START.z });
    expect(canTalk({ x: LOT_START.x, z: LOT_START.z }, LOT_START.yaw)).toBe(false);
  });
  it('you can talk to the seller when near and facing them, not with your back turned', () => {
    const p = { x: SELLER.x, z: SELLER.z - 1.6 };
    expect(canTalk(p, Math.PI)).toBe(true);
    expect(canTalk(p, 0)).toBe(false);
  });
  it('the talk moves from greeting to browsing to the offer to the sale', () => {
    expect(stageFor(false, 0, false)).toBe('greet');
    expect(stageFor(true, 2, false)).toBe('browse');
    expect(stageFor(true, 4, false)).toBe('offer');
    expect(stageFor(true, 4, true)).toBe('sold');
  });
});
