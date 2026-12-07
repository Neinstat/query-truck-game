import { describe, expect, it } from 'vitest';
import { HELP, HELP_TOPICS, AUTO_HELP } from './help';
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
  it('only pops up by itself for features, never the plain truck', () => {
    expect(AUTO_HELP).not.toContain('truck');
    expect(AUTO_HELP).not.toContain('order');
  });
  it('uses no long dashes in the text (game text rule)', () => {
    const all = JSON.stringify([HELP, HELP_ID]);
    expect(all.includes('—')).toBe(false);
    expect(all.includes('–')).toBe(false);
  });
});
