import { describe, expect, it } from 'vitest';
import { conceptsInSql } from './sqlConcepts';

describe('conceptsInSql', () => {
  it('points a sorted top list at the lessons that teach it, newest first', () => {
    const c = conceptsInSql('SELECT name, price - cost AS margin FROM menu_items WHERE price IS NOT NULL AND cost IS NOT NULL ORDER BY margin DESC LIMIT 3;', 8);
    expect(c).toContain('order-by');
    expect(c).toContain('limit');
    expect(c).toContain('is-null');
  });
  it('finds counting, grouping and joins', () => {
    expect(conceptsInSql('SELECT c.name, COUNT(*) FROM sales s JOIN customers c ON c.customer_id = s.customer_id GROUP BY c.name;', 6)).toEqual(expect.arrayContaining(['join', 'group-by', 'count']));
    expect(conceptsInSql('SELECT * FROM menu_items;')).toEqual(['select-all']);
  });
  it('returns at most the number asked for', () => {
    expect(conceptsInSql('SELECT name FROM menu_items WHERE price < 3 AND available ORDER BY name LIMIT 2;', 2).length).toBeLessThanOrEqual(2);
  });
});
