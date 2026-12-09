/**
 * What SQL has been taught by which week (owner, 8 Dec 2026: a case may only use SQL the player has learnt). Each feature is
 * spotted in a query by a pattern and belongs to the week whose lesson introduces it (`weeks.ts` says what each week teaches).
 * The audit in `taught.test.ts` checks every Manager case and order template against it, so a query nobody has learnt yet
 * can never reach the player. Advanced tips (the "tip" lines that go beyond the lesson) are shown as tips, never asked.
 */
export type SqlFeature =
  | 'where' | 'and-or' | 'in' | 'like' | 'is-null' | 'not'
  | 'order-by' | 'limit' | 'distinct' | 'alias' | 'arithmetic'
  | 'count' | 'sum' | 'avg' | 'round' | 'group-by' | 'having' | 'dates'
  | 'join' | 'left-join'
  | 'min-max' | 'coalesce' | 'between' | 'case' | 'subquery' | 'cte' | 'union' | 'window';

/** The week whose lesson teaches the feature (99: not taught in the six weeks, so never asked). */
export const FEATURE_WEEK: Record<SqlFeature, number> = {
  where: 2, 'and-or': 2, in: 2, like: 2, 'is-null': 2, not: 2,
  'order-by': 3, limit: 3, distinct: 3, alias: 3, arithmetic: 3,
  count: 4, sum: 4, avg: 4, round: 4, 'group-by': 4, having: 4, dates: 4,
  join: 5, 'left-join': 5,
  'min-max': 4, coalesce: 99, between: 99, case: 99, subquery: 99, cte: 99, union: 99, window: 99,
};

/** A query with its string literals blanked, so words inside quotes are not mistaken for SQL. */
const bare = (sql: string): string =>
  sql
    .replace(/'(?:[^']|'')*'/g, "''")
    // A star that is not a multiplication: SELECT *, COUNT(*), t.*
    .replace(/(\bSELECT|\(|,|\.)\s*\*/gi, '$1 ALL');

const PATTERNS: [SqlFeature, RegExp][] = [
  ['where', /\bWHERE\b/i],
  ['and-or', /\b(AND|OR)\b/i],
  ['in', /\bIN\s*\(/i],
  ['like', /\bI?LIKE\b/i],
  ['is-null', /\bIS\s+(NOT\s+)?NULL\b/i],
  ['not', /\bNOT\b/i],
  ['order-by', /\bORDER\s+BY\b/i],
  ['limit', /\bLIMIT\b/i],
  ['distinct', /\bDISTINCT\b/i],
  ['alias', /\bAS\s+\w+/i],
  ['arithmetic', /\w\s*[*/+-]\s*[\w(]/],
  ['count', /\bCOUNT\s*\(/i],
  ['sum', /\bSUM\s*\(/i],
  ['avg', /\bAVG\s*\(/i],
  ['round', /\bROUND\s*\(/i],
  ['group-by', /\bGROUP\s+BY\b/i],
  ['having', /\bHAVING\b/i],
  ['dates', /\b(EXTRACT|DATE_TRUNC|TO_CHAR|CURRENT_DATE|INTERVAL)\b|::\s*date|\bDATE\s*'/i],
  ['join', /\bJOIN\b/i],
  ['left-join', /\bLEFT\s+(OUTER\s+)?JOIN\b/i],
  ['min-max', /\b(MIN|MAX)\s*\(/i],
  ['coalesce', /\b(COALESCE|NULLIF)\s*\(/i],
  ['between', /\bBETWEEN\b/i],
  ['case', /\bCASE\b/i],
  ['subquery', /\(\s*SELECT\b/i],
  ['cte', /^\s*WITH\b/i],
  ['union', /\bUNION\b/i],
  ['window', /\bOVER\s*\(/i],
];

/** The features a query uses. */
export function featuresIn(sql: string): SqlFeature[] {
  const text = bare(sql);
  return PATTERNS.filter(([, pattern]) => pattern.test(text)).map(([feature]) => feature);
}

/** The features of a query that have not been taught by the given week. */
export const untaughtBy = (sql: string, week: number): SqlFeature[] => featuresIn(sql).filter((f) => FEATURE_WEEK[f] > week);
