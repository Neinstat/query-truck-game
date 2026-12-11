import { describe, expect, it } from 'vitest';
import { CONCEPTS, CONCEPT_WEEK } from '../sql-core/truck/concepts';
import { LAST_WEEK } from '../sql-core/truck/weeks';
import { firstLesson, lessonUnlocked } from './LessonsScreen';

/** Owner, 11 Dec 2026: a lesson opens when the player has met it, whatever the week. */
describe('the lessons window', () => {
  it('opens a lesson only after an order of it was received, or when the question at hand needs it', () => {
    expect(lessonUnlocked('select-all', 0, false)).toBe(false);
    expect(lessonUnlocked('select-all', 1, false)).toBe(true);
    expect(lessonUnlocked('where-compare', 0, false, ['where-compare'])).toBe(true);
    expect(lessonUnlocked('join', 0, false, ['where-compare'])).toBe(false);
  });
  it('opens everything in free play', () => {
    for (const c of CONCEPTS) expect(lessonUnlocked(c, 0, true)).toBe(true);
  });
  it('starts on the asked lesson if it is open, or on the newest open one', () => {
    const open = (c: string) => c === 'select-all' || c === 'select-column';
    expect(firstLesson(open, 'select-all')).toBe('select-all');
    expect(firstLesson(open, 'join')).toBe('select-column'); // not open: falls back to the newest open one
    expect(firstLesson(() => false)).toBe(CONCEPTS[0]);
  });
  it('every lesson belongs to a real week', () => {
    for (const c of CONCEPTS) {
      expect(CONCEPT_WEEK[c]).toBeGreaterThanOrEqual(1);
      expect(CONCEPT_WEEK[c]).toBeLessThanOrEqual(LAST_WEEK);
    }
  });
});
