import { describe, expect, it } from 'vitest';
import { cash } from './money';
import { coinsForOrder } from './shop';

describe('the game has one currency: dollars', () => {
  it('writes tenths of a dollar as dollars and cents', () => {
    expect(cash(0)).toBe('$0.00');
    expect(cash(5)).toBe('$0.50');
    expect(cash(150)).toBe('$15.00');
  });
  it('a right answer pays $1 a star and a tip is added at its real value', () => {
    expect(cash(coinsForOrder(3, 0))).toBe('$3.00');
    expect(cash(coinsForOrder(3, 1))).toBe('$4.00');
    expect(cash(coinsForOrder(2, 0.5))).toBe('$2.50');
  });
});
