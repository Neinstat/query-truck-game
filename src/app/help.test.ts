import { describe, expect, it } from 'vitest';
import { HELP, HELP_TOPICS, AUTO_HELP, hasSpots, helpFor } from './help';
import { HELP_ID } from './locales/id/help';

describe('help cards', () => {
  it('has a card for every topic, with at least two points each', () => {
    for (const topic of HELP_TOPICS) {
      expect(HELP[topic].items.length, topic).toBeGreaterThanOrEqual(2);
      expect(HELP[topic].intro.length, topic).toBeGreaterThan(10);
    }
  });
  it('is translated with the same shape', () => {
    expect(Object.keys(HELP_ID).sort()).toEqual([...HELP_TOPICS].sort());
    for (const topic of HELP_TOPICS) {
      expect(HELP_ID[topic].items.length, topic).toBe(HELP[topic].items.length);
      expect(HELP_ID[topic].icon, topic).toBe(HELP[topic].icon);
    }
  });
  it('pops up by itself the first time for every feature, and there is no help for the plain truck', () => {
    expect([...AUTO_HELP].sort()).toEqual([...HELP_TOPICS].sort());
    expect(HELP_TOPICS as readonly string[]).not.toContain('truck');
  });
  it('points at real parts of the screen for the tablet and the shop, and keeps them in Indonesian', () => {
    expect(hasSpots('order')).toBe(true);
    expect(hasSpots('shop')).toBe(true);
    expect(helpFor('id').shop.items.filter((i) => i.selector).length).toBe(HELP.shop.items.filter((i) => i.selector).length);
  });
  it('uses no long dashes in the text (game text rule)', () => {
    const all = JSON.stringify([HELP, HELP_ID]);
    expect(all.includes('—')).toBe(false);
    expect(all.includes('–')).toBe(false);
  });
});

describe('explanations come back after a reset (owner, 10 Dec 2026: no tutorial on the first console)', () => {
  const store = new Map<string, string>();
  const fake = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
    key: (i: number) => [...store.keys()][i] ?? null,
    get length() {
      return store.size;
    },
    clear: () => store.clear(),
  };
  it('forgets which topics were shown, and "reset all progress" wipes that key too', async () => {
    (globalThis as unknown as { localStorage: unknown }).localStorage = new Proxy(fake, {
      ownKeys: () => [...store.keys()],
      getOwnPropertyDescriptor: () => ({ enumerable: true, configurable: true }),
    });
    const { clearHelpSeen, helpSeen, markHelpSeen } = await import('./help');
    const { savedKeys } = await import('./progress');
    markHelpSeen('order');
    expect(helpSeen()).toEqual(['order']);
    expect(savedKeys()).toContain('qt-help-seen');
    clearHelpSeen();
    expect(helpSeen()).toEqual([]);
  });
});
