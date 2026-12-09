import { describe, expect, it } from 'vitest';
import { DAILY_CASES } from './managerCases';
import { CONCEPT_WEEK } from './concepts';
import { TEMPLATES } from './templates';
import { managerQueries } from './manager';
import { featuresIn, untaughtBy } from './taught';

describe('spotting SQL features', () => {
  it('finds what a query uses and ignores words inside quotes', () => {
    expect(featuresIn("SELECT name FROM menu_items WHERE category = 'Order By Hand'")).toEqual(['where']);
    expect(featuresIn('SELECT category, COUNT(*) FROM menu_items GROUP BY category HAVING COUNT(*) > 2')).toEqual(expect.arrayContaining(['count', 'group-by', 'having']));
    expect(featuresIn('SELECT * FROM a LEFT JOIN b ON a.id = b.id')).toEqual(expect.arrayContaining(['join', 'left-join']));
  });
  it('knows what is not taught yet', () => {
    expect(untaughtBy('SELECT name FROM menu_items WHERE price > 3', 1)).toEqual(['where']);
    expect(untaughtBy('SELECT name FROM menu_items WHERE price > 3', 2)).toEqual([]);
    expect(untaughtBy('SELECT CASE WHEN price > 3 THEN 1 END FROM menu_items', 6)).toEqual(['case']);
    expect(untaughtBy('SELECT MAX(price) FROM menu_items', 3)).toEqual(['min-max']);
  });
});

describe('every Manager case only asks for SQL that is taught by its week', () => {
  for (const c of DAILY_CASES.filter((x) => x.steps.length > 0)) {
    c.steps.forEach((step, i) => {
      it(`${c.id} (week ${c.week}), step ${i + 1}`, () => {
        // The query the player completes and the whole answer shown as evidence.
        expect(untaughtBy(step.solution, c.week), step.solution).toEqual([]);
        expect(untaughtBy(step.starter.replace('___', step.fill), c.week), step.starter).toEqual([]);
      });
    });
  }
});

describe('every order template only needs SQL that is taught by its concept week', () => {
  for (const t of TEMPLATES) {
    for (const v of t.variants) {
      it(`${t.id} / ${v.key} (${t.concept}, week ${CONCEPT_WEEK[t.concept]})`, () => {
        expect(untaughtBy(t.solution(v.params), CONCEPT_WEEK[t.concept]), t.solution(v.params)).toEqual([]);
      });
    }
  }
});

describe("the Manager's first knock only asks for SQL taught by week 4", () => {
  it('uses taught SQL in every query the player sees', () => {
    const q = managerQueries('2026-11-02');
    for (const sql of [q.orders, q.orderIds, q.revenue, q.bestChannel]) expect(untaughtBy(sql, 4), sql).toEqual([]);
  });
});
