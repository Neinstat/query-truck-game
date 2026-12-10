import { describe, expect, it } from 'vitest';
import { newDay, serveOrder } from './day';
import { SHOP_GROUPS, bonusCoins, buy, dayBonuses, nextGoal, coinsForOrder, dayCoins, equip, newShop, parseShop, SHOP_ITEMS, SHOP_SLOTS, spent, totalCoins, truckLook } from './shop';

describe('coins', () => {
  it('pay 10 per star plus the tip, and 60 per star for a Manager case (a skipped case costs 50)', () => {
    expect(coinsForOrder(3, 1)).toBe(40);
    expect(coinsForOrder(1, 0)).toBe(10);
    let day = serveOrder(newDay('2026-11-02', ['a']), { orderId: 'a', at: 620, tip: 0.5, stars: 2 });
    expect(dayCoins(day)).toBe(25);
    day = { ...day, manager: { stars: 3 } };
    expect(dayCoins(day)).toBe(205);
    expect(dayCoins({ ...day, manager: { stars: 0 } })).toBe(0); // 25 - 50, never below zero
    // Both days are clean (every customer served): 85 + 30, then 85 + 30 + a 10-coin streak.
    expect(totalCoins([day, day])).toBe(205 + 30 + 205 + 30 + 10);
  });

  it('never pay twice for the same order', () => {
    const once = serveOrder(newDay('2026-11-02', ['a']), { orderId: 'a', at: 620, tip: 1, stars: 3 });
    const twice = serveOrder(once, { orderId: 'a', at: 700, tip: 1, stars: 3 });
    expect(dayCoins(twice)).toBe(dayCoins(once));
  });
});

describe('the shop', () => {
  it('starts plain: the starting items are owned and on the truck, and cost nothing', () => {
    const shop = newShop();
    expect(spent(shop)).toBe(0);
    expect(truckLook(shop)).toEqual({ bodywork: 0, sink: 0, fryer: 0, cabinets: 0, grinder: 0, counters: 0, storage: 0, rug: 0, floor: 0, walls: 0, lights: 0, paint: 'paperShade', awning: 'paperShade', machine: 0, till: 0, board: 0, wallPaint: 'paper', furniture: 'wood', counterTone: 'white', yardLights: 0 });
    for (const slot of SHOP_SLOTS) expect(SHOP_ITEMS.filter((i) => i.slot === slot && i.start)).toHaveLength(1);
  });

  it('has a price above zero for everything that is not a starting item, and tiers that grow', () => {
    for (const i of SHOP_ITEMS) expect(i.start ? i.price === 0 : i.price > 0, i.id).toBe(true);
    expect(SHOP_ITEMS.find((i) => i.id === 'machine-modern')!.price).toBeGreaterThan(SHOP_ITEMS.find((i) => i.id === 'machine-good')!.price);
  });

  it('buys only with enough coins, only once, and puts the item on the truck', () => {
    const shop = newShop();
    expect(buy(shop, 'paint-teal', 100)).toEqual({ ok: false, reason: 'poor' });
    expect(buy(shop, 'nope', 999)).toEqual({ ok: false, reason: 'unknown' });
    const bought = buy(shop, 'paint-teal', 300);
    expect(bought.ok).toBe(true);
    if (!bought.ok) return;
    expect(truckLook(bought.shop).paint).toBe('teal');
    expect(spent(bought.shop)).toBe(300);
    expect(buy(bought.shop, 'paint-teal', 999)).toEqual({ ok: false, reason: 'owned' });
    // Back to the faded paint, and to the teal again, without paying again.
    const faded = equip(bought.shop, 'paint-faded');
    expect(truckLook(faded).paint).toBe('paperShade');
    expect(truckLook(equip(faded, 'paint-teal')).paint).toBe('teal');
    // Something not owned cannot be put on.
    expect(equip(faded, 'paint-lilac')).toBe(faded);
  });

  it('reads a saved shop and drops what it does not know', () => {
    const bought = buy(newShop(), 'awning-red', 999);
    if (!bought.ok) throw new Error('should buy');
    expect(parseShop(JSON.stringify(bought.shop))).toEqual(bought.shop);
    expect(parseShop(null)).toEqual(newShop());
    expect(parseShop('{broken')).toEqual(newShop());
    // An unowned item cannot be slipped in as equipped, and a wrong slot is ignored.
    const cheat = parseShop(JSON.stringify({ owned: ['ghost'], equipped: { paint: 'paint-lilac', awning: 'machine-good' } }));
    expect(cheat).toEqual(newShop());
  });
});

describe('day bonuses', () => {
  const clean = (stars: number) => serveOrder(serveOrder(newDay('2026-11-02', ['a', 'b']), { orderId: 'a', at: 620, tip: 0, stars }), { orderId: 'b', at: 700, tip: 0, stars });
  it('pay a clean day, a streak of them and a sharp day, and only once per log', () => {
    expect(dayBonuses([], clean(3)).map((b) => b.id)).toEqual(['clean', 'sharp']);
    expect(dayBonuses([clean(1)], clean(1)).map((b) => [b.id, b.coins])).toEqual([['clean', 30], ['streak', 10]]);
    expect(bonusCoins([clean(1), clean(1), clean(1), clean(1), clean(1), clean(1)], clean(1))).toBe(30 + 40);
  });
  it('pay nothing for a day with a missed customer, and a missed day breaks the streak', () => {
    const missed = { ...serveOrder(newDay('2026-11-02', ['a', 'b']), { orderId: 'a', at: 620, tip: 0, stars: 3 }), missed: ['b'] };
    expect(dayBonuses([], missed)).toEqual([]);
    expect(dayBonuses([clean(1), missed], clean(1)).map((b) => b.id)).toEqual(['clean']);
  });
});

describe('the next goal', () => {
  it('is the cheapest upgrade not owned, with how many coins are missing', () => {
    const goal = nextGoal(newShop(), 100)!;
    expect(goal.item.price).toBe(Math.min(...SHOP_ITEMS.filter((i) => !i.start).map((i) => i.price)));
    expect(goal.missing).toBe(Math.max(0, goal.item.price - 100));
    expect(nextGoal(newShop(), 99999)!.missing).toBe(0);
  });
  it('is nothing once everything is owned', () => {
    expect(nextGoal({ ...newShop(), owned: SHOP_ITEMS.map((i) => i.id) }, 0)).toBeNull();
  });
});

describe('shop tabs', () => {
  it('show every slot exactly once, and every slot has a starting item and at least two upgrades', () => {
    const shown = Object.values(SHOP_GROUPS).flat();
    expect([...shown].sort()).toEqual([...SHOP_SLOTS].sort());
    for (const slot of SHOP_SLOTS) {
      const items = SHOP_ITEMS.filter((i) => i.slot === slot);
      expect(items.filter((i) => i.start), slot).toHaveLength(1);
      expect(items.filter((i) => !i.start).length, slot).toBeGreaterThanOrEqual(2);
      // Within a slot the tiers grow in price.
      const prices = ['floor', 'walls', 'lights', 'counters', 'storage', 'rug', 'sink', 'fryer', 'cabinets', 'grinder', 'till', 'board', 'machine', 'bodywork', 'yardLights'].includes(slot) ? items.map((i) => i.price) : [];
      expect(prices, slot).toEqual([...prices].sort((a, b) => a - b));
    }
  });
});
