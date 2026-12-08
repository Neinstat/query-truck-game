import { describe, expect, it } from 'vitest';
import { dropBlock, insertAt } from './blockMoves';

describe('dropBlock', () => {
  it('inserts a new block at a gap', () => {
    expect(dropBlock([0, 2], 1, 1)).toEqual([0, 1, 2]);
    expect(dropBlock([0, 2], 1, 0)).toEqual([1, 0, 2]);
    expect(dropBlock([0, 2], 1, 2)).toEqual([0, 2, 1]);
  });
  it('moves a placed block instead of doubling it', () => {
    expect(dropBlock([0, 1, 2], 0, 3)).toEqual([1, 2, 0]);
    expect(dropBlock([0, 1, 2], 2, 0)).toEqual([2, 0, 1]);
    expect(dropBlock([0, 1, 2], 1, 1)).toEqual([0, 1, 2]);
  });
  it('clamps a gap that is out of range', () => {
    expect(dropBlock([], 4, 9)).toEqual([4]);
  });
});

import { nearestGap } from "./blockMoves";
describe("nearestGap", () => {
  const row = [
    { left: 0, right: 40, top: 0, bottom: 30 },
    { left: 50, right: 90, top: 0, bottom: 30 },
    { left: 0, right: 40, top: 40, bottom: 70 },
  ];
  it("is 0 with no cards", () => expect(nearestGap([], 5, 5)).toBe(0));
  it("splits a card in halves", () => {
    expect(nearestGap(row, 10, 10)).toBe(0);
    expect(nearestGap(row, 35, 10)).toBe(1);
    expect(nearestGap(row, 60, 10)).toBe(1);
    expect(nearestGap(row, 85, 10)).toBe(2);
  });
  it("works between rows and outside the cards", () => {
    expect(nearestGap(row, 10, 38)).toBe(2);
    expect(nearestGap(row, 300, 10)).toBe(2);
    expect(nearestGap(row, 300, 60)).toBe(3);
  });
});

describe('insertAt', () => {
  it('puts a card among the cards that stay, and clamps the gap', () => {
    expect(insertAt([0, 2], 1, 1)).toEqual([0, 1, 2]);
    expect(insertAt([0, 2], 1, 0)).toEqual([1, 0, 2]);
    expect(insertAt([0, 2], 1, 9)).toEqual([0, 2, 1]);
    expect(insertAt([], 3, 0)).toEqual([3]);
  });
  it('does not change the list it is given', () => {
    const rest = [4, 5];
    insertAt(rest, 6, 1);
    expect(rest).toEqual([4, 5]);
  });
});
