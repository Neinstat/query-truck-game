import { describe, expect, it } from 'vitest';
import { aimedInteractable, DOORWAY, HX, pushFromDoor, walkable } from './world';

const unit = (x: number, y: number, z: number) => {
  const l = Math.hypot(x, y, z);
  return { x: x / l, y: y / l, z: z / l };
};

/** Owner, 9 Dec 2026: the back door is used by aiming at the door leaf itself, shut or open, never at the empty place it left. */
describe('aiming at the back door', () => {
  it('hits the leaf when it is shut', () => {
    expect(aimedInteractable({ x: HX - 0.8, y: 1.3, z: 0 }, { x: 1, y: 0, z: 0 }, 0)).toBe('back-door');
  });
  it('does not hit the doorway once the leaf has swung out of it', () => {
    expect(aimedInteractable({ x: HX - 0.8, y: 1.3, z: 0 }, { x: 1, y: 0, z: 0 }, 1)).toBeNull();
  });
  it('hits the open leaf where it hangs', () => {
    const eye = { x: HX + 0.5, y: 1.5, z: 0.5 };
    expect(aimedInteractable(eye, unit(0.075, -0.3, -1.208), 1)).toBe('back-door');
  });
});

describe('a door that shuts or swings onto the player', () => {
  it('moves someone standing in the doorway to the nearer side when it shuts', () => {
    const inside = pushFromDoor({ x: HX - 0.2, z: 0 }, 0.3);
    expect(inside.x).toBeLessThan(DOORWAY.minX);
    expect(walkable(inside.x, inside.z, 'park', false)).toBe(true);
    const outside = pushFromDoor({ x: HX + 0.3, z: 0 }, 0.3);
    expect(outside.x).toBeGreaterThan(DOORWAY.maxX);
    expect(walkable(outside.x, outside.z, 'park', false)).toBe(true);
  });
  it('leaves someone alone who is clear of the door', () => {
    const at = { x: HX + 2, z: 2 };
    expect(pushFromDoor(at, 0.5)).toBe(at);
    expect(pushFromDoor({ x: 0, z: 0 }, 1)).toEqual({ x: 0, z: 0 });
  });
  it('pushes someone ahead of the swinging leaf instead of letting it pass through them', () => {
    // Half open (1 rad): the leaf stands about 0.5 m out from the pin and 0.8 m along; a player right on it is moved off it.
    const on = { x: HX + 0.12 + 0.55, z: -0.5 + 0.4 };
    const moved = pushFromDoor(on, 0.5);
    expect(Math.hypot(moved.x - on.x, moved.z - on.z)).toBeGreaterThan(0.1);
  });
});
