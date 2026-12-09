import { describe, expect, it } from 'vitest';
import { CONCEPTS, CONCEPT_WEEK } from '../sql-core/truck/concepts';
import { LAST_WEEK } from '../sql-core/truck/weeks';
import { firstLesson, lessonUnlocked } from './LessonsScreen';

/** Owner, 9 Dec 2026: a lesson that has been taught stays reachable, and the rest shows when it opens. */
describe('the lessons window', () => {
  it('opens the lessons of the weeks that have come, and locks the rest', () => {
    expect(lessonUnlocked('select-all', 1, false)).toBe(true);
    expect(lessonUnlocked('where-compare', 1, false)).toBe(false);
    expect(lessonUnlocked('where-compare', 2, false)).toBe(true);
    expect(lessonUnlocked('join', 3, false)).toBe(false);
  });
  it('opens everything in free play', () => {
    for (const c of CONCEPTS) expect(lessonUnlocked(c, 1, true)).toBe(true);
  });
  it('starts on the asked lesson, or on the newest one taught', () => {
    expect(firstLesson(1, false, 'select-column')).toBe('select-column');
    expect(firstLesson(1, false, 'join')).toBe('select-columns'); // locked: falls back to the newest taught
    expect(firstLesson(2, false)).toBe('is-null');
  });
  it('every lesson belongs to a real week', () => {
    for (const c of CONCEPTS) {
      expect(CONCEPT_WEEK[c]).toBeGreaterThanOrEqual(1);
      expect(CONCEPT_WEEK[c]).toBeLessThanOrEqual(LAST_WEEK);
    }
  });
});
