import { describe, expect, it } from 'vitest';
import { GUIDE } from './guide';
import { ui } from '../i18n';

/** Every key the game listens for must be explained in the controls (owner, 8 Dec 2026: "I do not want anything unexplained"). */
describe('the controls', () => {
  // The source of every file that listens for keys, read as plain text.
  const sources = import.meta.glob(['../game/truck/TruckGame.ts', './TruckApp.tsx', './DatabaseBrowser.tsx', './HelpTour.tsx', './TalkBox.tsx'], { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
  const letters = new Set<string>();
  for (const text of Object.values(sources)) for (const m of text.matchAll(/code === 'Key([A-Z])'/g)) letters.add(m[1]);
  const documented = new Set(GUIDE.find((p) => p.id === 'controls')!.controls![0].rows.flatMap((r) => r.keys.map((k) => k.toUpperCase())));
  const documentedInSettings = new Set(ui.en.controlsList.flatMap(([keys]) => keys.toUpperCase().split(/[\s/]+/)));

  it('finds the files and keys (so the next test means something)', () => {
    expect(Object.keys(sources).length).toBe(5);
    expect([...letters]).toEqual(expect.arrayContaining(['E', 'B', 'G', 'H']));
    expect(letters.has('L')).toBe(false); // the Data Lens is gone
  });
  it('lists every letter key the game uses, except the developer panel key', () => {
    for (const letter of letters) {
      if (letter === 'T') continue; // the developer panel (?dev only)
      expect(documented.has(letter), `${letter} in the guide`).toBe(true);
      expect(documentedInSettings.has(letter), `${letter} in Settings`).toBe(true);
    }
  });
  it('explains H as a help for open windows and says where it works', () => {
    const row = GUIDE.find((p) => p.id === 'controls')!.controls![0].rows.find((r) => r.keys.includes('H'))!;
    expect(row.text).toMatch(/help/i);
    expect(row.text).toMatch(/\?/);
  });
  it('has the same controls in Indonesian', () => {
    expect(ui.id.controlsList.length).toBe(ui.en.controlsList.length);
  });
});
