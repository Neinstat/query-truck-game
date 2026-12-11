import { useEffect, useRef, useState } from 'react';
import { cash } from '../sql-core/truck/money';
import type { Lang } from '../sql-core/feedback';
import { itemName, itemText, SHOP_GROUPS, SHOP_ITEMS, type ShopGroup, type ShopItem, type ShopSlot, type ShopState } from '../sql-core/truck/shop';
import type { UiText } from '../i18n';
import { RISO } from '../game/art/riso';
import { PixelIcon } from './pixel/icons';
import { HelpButton } from './HelpContext';
import { ShopIcon } from './pixel/shopIcons';

/** The kinds of item that are a colour, not a make: they show a swatch and no level. */
const COLOUR_SLOTS: readonly ShopSlot[] = ['paint', 'awning', 'wallPaint', 'furniture', 'counterTone'];

const hexOf = (item: ShopItem): string | undefined => (COLOUR_SLOTS.includes(item.slot) ? ((RISO as Record<string, string>)[item.value] ?? undefined) : undefined);

/**
 * The truck shop (docs/GAME_DESIGN.md §10, 7.2), opened from the phone: money buys upgrades that change how the truck looks.
 * Laid out like a real shop (owner, 7 Dec 2026): a title bar, tabs, and a card for every item with its picture, what it does, its
 * level and its price. Your cash sits in the top-left corner like everywhere else, not inside the shop.
 */
export function ShopScreen({
  shop,
  balance,
  lang,
  t,
  onBuy,
  onEquip,
  onClose,
}: {
  shop: ShopState;
  balance: number;
  lang: Lang;
  t: UiText;
  onBuy: (id: string) => void;
  onEquip: (id: string) => void;
  onClose: () => void;
}) {
  const [group, setGroup] = useState<ShopGroup>('inside');
  const bodyRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  useEffect(() => {
    bodyRef.current?.scrollTo({ top: 0 });
  }, [group]);
  return (
    <div className="menu-screen shop-screen" role="dialog" aria-label={t.shopTitle}>
      {/* Your money, where it always is. */}
      <div className="hud-xp shop-cash" aria-label={`${t.coinsLabel}: ${cash(balance)}`}>
        <span className="hud-xp-star">
          <PixelIcon name="coin" size={22} />
        </span>
        <span className="hud-xp-label">{t.coinsLabel}</span>
        <span className="hud-xp-value">{cash(balance)}</span>
      </div>
      <div className="shop-window wood-panel">
        <header className="shop-head">
          <div>
            <h2 className="shop-title">{t.shopTitle}</h2>
            <p className="shop-intro">{t.shopIntro}</p>
          </div>
          <HelpButton topic="shop" />
          <button type="button" className="shop-close wood-button" onClick={onClose} aria-label={t.shopClose}>
            ✕
          </button>
        </header>
        <div className="shop-tabs" role="tablist">
          {(Object.keys(SHOP_GROUPS) as ShopGroup[]).map((g) => {
            const ready = SHOP_GROUPS[g].some((slot) => SHOP_ITEMS.some((i) => i.slot === slot && !shop.owned.includes(i.id) && i.price <= balance));
            return (
              <button key={g} role="tab" aria-selected={group === g} className={`shop-tab${group === g ? ' on' : ''}`} onClick={() => setGroup(g)}>
                {t.shopGroups[g]}
                {ready && <span className="shop-tab-dot" title={t.shopAffordable} />}
              </button>
            );
          })}
        </div>
        <div className="shop-body" ref={bodyRef}>
          {SHOP_GROUPS[group].map((slot) => {
            const items = SHOP_ITEMS.filter((i) => i.slot === slot);
            const sorted = [...items].sort((a, b) => a.price - b.price);
            return (
              <section key={slot} className="shop-slot">
                <h3 className="shop-slot-title">
                  <ShopIcon slot={slot} tier={2} colour={COLOUR_SLOTS.includes(slot) ? RISO.mustard : undefined} size={22} />
                  {t.shopSlots[slot]}
                </h3>
                <div className="shop-items">
                  {items.map((item) => {
                    const owned = shop.owned.includes(item.id);
                    const on = shop.equipped[slot] === item.id;
                    const can = !owned && item.price <= balance;
                    const colour = hexOf(item);
                    const level = sorted.findIndex((i) => i.id === item.id);
                    return (
                      <article key={item.id} className={`shop-item${on ? ' shop-item-on' : ''}${can ? ' shop-item-can' : ''}${owned ? ' shop-item-owned' : ''}`}>
                        <div className="shop-thumb" style={colour ? { background: `linear-gradient(180deg, ${colour}33, ${colour}11)` } : undefined}>
                          <ShopIcon slot={slot} tier={colour ? 1 : Number(item.value)} colour={colour} size={64} />
                          {on && <span className="shop-ribbon">✔</span>}
                        </div>
                        <div className="shop-info">
                          <strong className="shop-name">{itemName(item, lang)}</strong>
                          <span className="shop-text">{itemText(item, lang)}</span>
                          {!colour && sorted.length > 1 && (
                            <span className="shop-level" aria-label={`${level + 1} / ${sorted.length}`}>
                              {sorted.map((_, i) => (
                                <i key={i} className={i <= level ? 'on' : ''} />
                              ))}
                            </span>
                          )}
                        </div>
                        <div className="shop-action">
                          {on ? (
                            <span className="shop-state">✔ {t.shopOnTruck}</span>
                          ) : owned ? (
                            <button className="wood-button shop-buy" onClick={() => onEquip(item.id)}>
                              {t.shopPutOn}
                            </button>
                          ) : (
                            <button className={`wood-button shop-buy${can ? ' shop-buy-can' : ''}`} disabled={!can} onClick={() => onBuy(item.id)}>
                              <span className="shop-price">{cash(item.price)}</span>
                              <span>{t.shopBuy}</span>
                            </button>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
}
