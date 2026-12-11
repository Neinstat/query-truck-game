/**
 * Hints for one step of a guided case (owner, 8 Dec 2026: the hints must help from the very first one, and only the third or
 * fourth may give the answer away). Four rungs, each a little closer:
 *   1. the tools: which parts of SQL the query uses;
 *   2. the shape: where the gap is (or how the query starts and ends, when the player writes it all);
 *   3. the step's own hint (what to put in the gap, in words);
 *   4. the whole query.
 * Pure text, English and Indonesian; SQL stays as it is.
 */
import type { Lang } from '../feedback';
import { BLANK } from '../levels';
import { featuresIn, type SqlFeature } from './taught';

export type CaseHintInput = {
  /** The whole query that answers the step. */
  solution: string;
  /** The query the step starts with (may contain `___`). */
  starter: string;
  /** The step's own hints, simplest first (any "whole query" line at the end is replaced by rung 4). */
  authorHints: readonly string[];
  /** The player fills gaps (true) or builds or writes the whole query (false). */
  gaps: boolean;
  lang: Lang;
};

const TOOL_NAMES: Partial<Record<SqlFeature, string>> = {
  where: 'WHERE', 'and-or': 'AND / OR', in: 'IN', like: 'LIKE', 'is-null': 'IS NULL', not: 'NOT', 'order-by': 'ORDER BY', limit: 'LIMIT',
  distinct: 'DISTINCT', count: 'COUNT', sum: 'SUM', avg: 'AVG', round: 'ROUND', 'group-by': 'GROUP BY', having: 'HAVING', dates: 'dates (::date, EXTRACT…)',
  join: 'JOIN', 'left-join': 'LEFT JOIN', 'min-max': 'MIN / MAX',
};

/** The parts of SQL the solution uses, as a list in words. */
export function toolsOf(solution: string): string[] {
  const names = ['SELECT', 'FROM'];
  for (const feature of featuresIn(solution)) {
    const name = TOOL_NAMES[feature];
    if (name && !names.includes(name)) names.push(name);
  }
  return names;
}

/** The first words of a query, for "it starts like this". */
const startOf = (sql: string, words = 3) => sql.replace(/\s+/g, ' ').trim().split(' ').slice(0, words).join(' ');
const endOf = (sql: string, words = 3) => sql.replace(/\s+/g, ' ').trim().split(' ').slice(-words).join(' ');

/** Hints that already show the whole query are dropped: the last rung does that on its own. */
const isWholeQuery = (hint: string) => /(whole query|query lengkapnya)\s*:/i.test(hint);

export function caseHints(input: CaseHintInput): string[] {
  const { solution, starter, authorHints, gaps, lang } = input;
  const id = lang === 'id';
  const own = authorHints.filter((h) => !isWholeQuery(h));
  const out: string[] = [];

  // 1. The tools.
  const tools = toolsOf(solution).join(', ');
  out.push(id ? `Kamu akan memakai: ${tools}.` : `You will use: ${tools}.`);

  // 2. The shape.
  const blankLine = starter.split('\n').find((line) => line.includes(BLANK));
  if (gaps && blankLine) {
    const before = blankLine.slice(0, blankLine.indexOf(BLANK)).trim();
    out.push(id ? `Bagian kosong (___) ada tepat setelah: ${before || 'awal baris'}` : `The blank (___) comes right after: ${before || 'the start of the line'}`);
  } else if (!gaps) {
    out.push(id ? `Query-nya dimulai seperti ini: ${startOf(solution)} … dan diakhiri dengan: ${endOf(solution)}` : `The query starts like this: ${startOf(solution)} … and ends with: ${endOf(solution)}`);
  }

  // 3. The step's own words (what goes in the gap). Without gaps, drop the ones that talk about the blank.
  for (const h of own) if (gaps || !h.includes(BLANK)) out.push(h);

  // 4. The answer. With gaps it says what fills the blank as well.
  const whole = id ? 'Query lengkapnya' : 'The whole query';
  out.push(`${whole}: ${solution}`);
  // Keep four at most: tools, shape, the step's most helpful hint, the answer.
  while (out.length > 4) out.splice(2, 1);
  return out;
}

/**
 * The four hints of a request (an order or a chapter level; owner, 11 Dec 2026: always four, the last one the answer, and each
 * one really helps): the tools, then the author's two explaining hints, then the whole query (the author's third hint, a code
 * snippet, is replaced by it).
 */
export function requestHints(level: { solution: string; hints: readonly string[] }, lang: Lang): string[] {
  const id = lang === 'id';
  const tools = toolsOf(level.solution).join(', ');
  const [direction, clause] = level.hints.filter((h) => !isWholeQuery(h));
  const out = [id ? `Kamu akan memakai: ${tools}.` : `You will use: ${tools}.`];
  if (direction) out.push(direction);
  if (clause) out.push(clause);
  out.push(`${id ? 'Query lengkapnya' : 'The whole query'}: ${level.solution}`);
  return out;
}
