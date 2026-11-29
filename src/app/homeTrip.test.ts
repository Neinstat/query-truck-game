import { describe, expect, it } from 'vitest';
import { ui } from '../i18n';
import { phaseAt, TRIP_ORDER, tripDuration } from './homeTrip';

describe('the trip home', () => {
  it('goes drive → arrive → sleep → morning and then ends', () => {
    const seen: string[] = [];
    for (let t = 0; t < tripDuration(false); t += 50) {
      const p = phaseAt(t, false);
      if (p && seen[seen.length - 1] !== p) seen.push(p);
    }
    expect(seen).toEqual([...TRIP_ORDER]);
    expect(phaseAt(tripDuration(false), false)).toBeNull();
  });
  it('is much shorter with reduced motion but has the same phases', () => {
    expect(tripDuration(true)).toBeLessThan(tripDuration(false) / 2);
    expect(phaseAt(0, true)).toBe('drive');
    expect(phaseAt(tripDuration(true) - 1, true)).toBe('morning');
  });
  it('has the same dream lines in English and Indonesian, and the SQL words stay in English', () => {
    expect(ui.id.tripDreams).toHaveLength(ui.en.tripDreams.length);
    expect(ui.en.tripDreams.length).toBeGreaterThanOrEqual(5);
    ui.en.tripDreams.forEach((line, i) => {
      for (const word of line.match(/\b[A-Z]{3,}\b/g) ?? []) expect(ui.id.tripDreams[i], line).toContain(word);
    });
  });
});
