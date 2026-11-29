import { useCallback, useState } from 'react';
import { buy, equip, parseShop, SHOP_ITEMS, spent, truckLook, type ShopState } from '../sql-core/truck/shop';

const KEY = 'query-truck.shop';
/** Set before the reload that repaints the truck, so the next page can say what is new. */
export const NEW_ITEM_KEY = 'query-truck.new-item';

const load = (): ShopState => {
  try {
    return parseShop(localStorage.getItem(KEY));
  } catch {
    return parseShop(null);
  }
};

const save = (shop: ShopState): void => {
  try {
    localStorage.setItem(KEY, JSON.stringify(shop));
  } catch {
    // Private windows may refuse storage: the upgrade just isn't kept.
  }
};

/**
 * The truck's upgrades (9.20): saved in this browser and applied at once. `onChange` is told what happened so the
 * game can rebuild the truck in place, play a sound and say what is new, with no reload (owner, 29 Nov 2026).
 */
export function useShop(earned: number, onChange: (look: ReturnType<typeof truckLook>, what: 'buy' | 'equip' | 'all', id?: string) => void) {
  const [shop, setShop] = useState<ShopState>(load);
  const balanceNow = earned - spent(shop);
  const apply = useCallback(
    (next: ShopState, what: 'buy' | 'equip' | 'all', id?: string) => {
      save(next);
      setShop(next);
      onChange(truckLook(next), what, id);
    },
    [onChange],
  );
  const purchase = useCallback(
    (id: string) => {
      const result = buy(shop, id, balanceNow);
      if (result.ok) apply(result.shop, 'buy', id);
    },
    [shop, balanceNow, apply],
  );
  const putOn = useCallback((id: string) => apply(equip(shop, id), 'equip', id), [shop, apply]);
  /** Developer cheat: own every item (what is on the truck stays). */
  const ownAll = useCallback(() => apply({ ...shop, owned: SHOP_ITEMS.map((i) => i.id) }, 'all'), [shop, apply]);
  return { shop, balance: Math.max(0, balanceNow), look: truckLook(shop), purchase, putOn, ownAll };
}
