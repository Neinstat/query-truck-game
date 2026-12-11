import { describe, expect, it } from 'vitest';
import { caseHints, toolsOf } from './caseHints';
import { DAILY_CASES } from './managerCases';
import { untaughtBy } from './taught';

const solution = "SELECT COUNT(DISTINCT order_id) AS orders FROM sales WHERE channel = 'truck' AND sold_at::date = '2026-11-02';";
const starter = "SELECT COUNT(DISTINCT order_id) AS orders\nFROM sales\nWHERE channel = ___\n  AND sold_at::date = '2026-11-02';";
const authorHints = ["The blank is which channel to count.", "Replace ___ with 'truck'.", `The whole query: ${solution}`];

describe('hints for a guided step', () => {
  it('names the tools first, and only the last hint shows the whole query', () => {
    const hints = caseHints({ solution, starter, authorHints, gaps: true, lang: 'en' });
    expect(hints.length).toBeGreaterThanOrEqual(3);
    expect(hints.length).toBeLessThanOrEqual(4);
    expect(hints[0]).toContain('COUNT');
    expect(hints[0]).toContain('WHERE');
    for (const h of hints.slice(0, -1)) expect(h).not.toContain(solution);
    expect(hints[hints.length - 1]).toContain(solution);
  });
  it('points at the blank when the player fills gaps, and at the start and end when they write it all', () => {
    expect(caseHints({ solution, starter, authorHints, gaps: true, lang: 'en' }).join('\n')).toContain('channel =');
    const written = caseHints({ solution, starter, authorHints, gaps: false, lang: 'en' });
    expect(written[1]).toContain('SELECT COUNT(DISTINCT order_id)');
    expect(written.join('\n')).not.toContain('Replace ___');
  });
  it('speaks Indonesian when asked', () => {
    const hints = caseHints({ solution, starter, authorHints, gaps: true, lang: 'id' });
    expect(hints[0]).toContain('Kamu akan memakai');
    expect(hints[hints.length - 1]).toContain('Query lengkapnya');
  });
  it('lists only SQL that is taught (the tools are what the lesson covers)', () => {
    expect(toolsOf(solution)).toEqual(expect.arrayContaining(['SELECT', 'FROM', 'WHERE', 'COUNT', 'DISTINCT']));
  });
  it('gives every Manager step at least three and at most four hints, the answer last', () => {
    for (const c of DAILY_CASES.filter((x) => x.steps.length > 0)) {
      for (const step of c.steps) {
        const hints = caseHints({ solution: step.solution, starter: step.starter, authorHints: step.en.hints, gaps: true, lang: 'en' });
        expect(hints.length, `${c.id}`).toBeGreaterThanOrEqual(3);
        expect(hints.length, `${c.id}`).toBeLessThanOrEqual(4);
        expect(hints[hints.length - 1]).toContain(step.solution);
        expect(untaughtBy(step.solution, c.week)).toEqual([]);
      }
    }
  });
});

describe('hints for an order or a chapter request', () => {
  it('always has four, the answer last, in both languages', async () => {
    const { TEMPLATES } = await import('./templates');
    const { orderLevel, orderFromId, orderId } = await import('./orders');
    const { requestHints } = await import('./caseHints');
    for (const t of TEMPLATES) {
      const order = orderFromId(orderId(t, t.variants[0]))!;
      for (const lang of ['en', 'id'] as const) {
        const level = orderLevel(order, lang);
        const hints = requestHints(level, lang);
        expect(hints, t.id).toHaveLength(4);
        expect(hints[3], t.id).toContain(level.solution);
        for (const h of hints.slice(0, 3)) expect(h, t.id).not.toContain(level.solution);
      }
    }
  });
});
