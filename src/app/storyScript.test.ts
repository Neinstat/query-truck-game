import { describe, expect, it } from 'vitest';
import { ui } from '../i18n';
import { PORTRAIT_GRIDS, SIZE } from './pixel/portraits';
import { isPaletteKey } from './pixel/palette';
import { skipTarget, STORY, STORY_EN } from './storyScript';

describe('the opening story', () => {
  it('has the same beats in English and Indonesian', () => {
    const shape = (beats: typeof STORY_EN) => beats.map((b) => [b.kind, b.scene, b.who, b.kind === 'choice' ? b.replies.length : 0]);
    expect(shape(STORY.id)).toEqual(shape(STORY.en));
    for (const lang of ['en', 'id'] as const) for (const b of STORY[lang]) expect(b.text.trim(), lang).not.toBe('');
  });

  it('asks the name once, before any line uses it', () => {
    for (const lang of ['en', 'id'] as const) {
      const beats = STORY[lang];
      const nameAt = beats.findIndex((b) => b.kind === 'name');
      expect(beats.filter((b) => b.kind === 'name')).toHaveLength(1);
      const firstUse = beats.findIndex((b) => b.text.includes('{name}'));
      expect(firstUse, lang).toBeGreaterThan(nameAt);
    }
  });

  it('is about leaving the office for Grandpa’s truck, given (not bought) in the garage', () => {
    const text = STORY_EN.map((b) => b.text).join(' ');
    expect(text).toMatch(/nine-to-five/);
    expect(text).toMatch(/nothing to pay/);
    expect(text).not.toMatch(/savings|buy|price/i);
    expect(STORY_EN.at(-1)!.scene).toBe('garage');
    expect(STORY_EN.some((b) => b.who === 'manager')).toBe(true);
  });

  it('every scene has a place name in both languages', () => {
    for (const b of STORY_EN) for (const lang of ['en', 'id'] as const) expect(ui[lang].storyPlaces[b.scene]).toBeTruthy();
  });

  it('skips to the name first, then to the end', () => {
    const nameAt = STORY_EN.findIndex((b) => b.kind === 'name');
    expect(skipTarget(STORY_EN, 0, false)).toBe(nameAt);
    expect(skipTarget(STORY_EN, 0, true)).toBe(STORY_EN.length);
    expect(skipTarget(STORY_EN, nameAt + 1, true)).toBe(STORY_EN.length);
  });
});

describe('the pixel portraits', () => {
  it('are 64×64 grids in the palette, with no empty pixels', () => {
    for (const [who, grid] of Object.entries(PORTRAIT_GRIDS)) {
      const rows = grid();
      expect(rows, who).toHaveLength(SIZE);
      for (const row of rows) {
        expect(row).toHaveLength(SIZE);
        for (const ch of row) expect(isPaletteKey(ch), `${who}: ${ch}`).toBe(true);
      }
    }
  });
});
