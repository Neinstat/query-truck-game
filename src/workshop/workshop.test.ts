import { describe, expect, it } from 'vitest';
import { CHARACTERS, FIGURE_SPOT, PLACE_GAP, LOOK_SLOTS, SECTIONS, cameraFor, placeSpot, sectionById, stepSeed, tierLook } from './workshop';
import { DEFAULT_LOOK } from '../game/truck/look';
import { SHOP_SLOTS } from '../sql-core/truck/shop';

describe('workshop', () => {
  it('has one section per id and the curriculum has no 3D focus', () => {
    expect(new Set(SECTIONS.map((s) => s.id)).size).toBe(SECTIONS.length);
    expect(sectionById('curriculum').focus).toBeNull();
  });
  it('lists every truck upgrade slot of the shop that changes the truck', () => {
    const ours = LOOK_SLOTS.map((s) => s.key as string);
    for (const slot of SHOP_SLOTS) if (!['paint', 'awning', 'wallPaint', 'furniture', 'counterTone'].includes(slot)) expect(ours).toContain(slot === 'machine' ? 'machine' : slot);
    for (const key of ours) expect(key in DEFAULT_LOOK).toBe(true);
  });
  it('tiers stay within what the default look allows to be set', () => {
    expect(Object.values(tierLook(false)).every((v) => v === 0)).toBe(true);
    expect(Object.values(tierLook(true)).every((v) => (v as number) >= 2)).toBe(true);
  });
  it('keeps the patches of the world apart', () => {
    expect(FIGURE_SPOT.customers.z).not.toBe(FIGURE_SPOT.characters.z);
    expect(Math.abs(FIGURE_SPOT.customers.z)).toBeGreaterThan(200); // nothing else behind a figure
    expect(placeSpot(1).x - placeSpot(0).x).toBe(PLACE_GAP);
    expect(cameraFor(sectionById('trucks')).pos[2]).toBeGreaterThan(0);
  });
  it('steps through customer seeds and never goes below 1', () => {
    expect(stepSeed(5, 1)).toBe(6);
    expect(stepSeed(5, -1)).toBe(4);
    expect(stepSeed(1, -1)).toBe(1);
  });
  it('has two story characters with distinct ids', () => {
    expect(new Set(CHARACTERS.map((c) => c.id)).size).toBe(2);
  });
  it('every order template shows its text on the curriculum page', async () => {
    const { TEMPLATES } = await import('../sql-core/truck/templates');
    for (const t of TEMPLATES) {
      const p = t.variants[0].params;
      expect(t.text.title(p), t.id).toBeTruthy();
      expect(t.solution(p), t.id).toMatch(/;\s*$/);
      for (const l of t.text.lines) expect(l(p), t.id).toBeTruthy();
    }
  });
});
