/**
 * Which lessons a query needs (owner, 10 Dec 2026: when a player is stuck, the journal should know what they are working on).
 * Read from the question's solution SQL: each SQL feature that appears points to the lesson that teaches it. Newest lessons come
 * first (the one just learnt is the likeliest to be the one that is missing), and at most `max` are returned.
 */
import { CONCEPT_WEEK, type ConceptId } from './concepts';

const RULES: [RegExp, ConceptId][] = [
  [/\bselect\s+\*/i, 'select-all'],
  [/\bselect\s+(?:distinct\s+)?[\w.]+\s*,\s*[\w.(]/i, 'select-columns'],
  [/\bwhere\b[^;]*?(?:<|>|<=|>=)/i, 'where-compare'],
  [/\bwhere\b[^;]*?=\s*'/i, 'where-text'],
  [/\b(?:and|or)\b/i, 'and'],
  [/\bin\s*\(/i, 'in'],
  [/\blike\b/i, 'like'],
  [/\bis\s+(?:not\s+)?null\b/i, 'is-null'],
  [/\border\s+by\b/i, 'order-by'],
  [/\blimit\b/i, 'limit'],
  [/\bdistinct\b/i, 'distinct'],
  [/\bas\s+\w+/i, 'alias'],
  [/\border\s+by\b[^;]*\bdesc\b[^;]*|\bis\s+not\s+null\b[^;]*\border\s+by\b/i, 'sort-nulls'],
  [/\bcount\s*\(/i, 'count'],
  [/\bsum\s*\(/i, 'sum'],
  [/\b(?:avg|round)\s*\(/i, 'avg-round'],
  [/\bgroup\s+by\b/i, 'group-by'],
  [/\bhaving\b/i, 'having'],
  [/\b(?:date_trunc|extract)\s*\(/i, 'dates'],
  [/\bjoin\b/i, 'join'],
  [/\bleft\s+join\b/i, 'left-join'],
];

export function conceptsInSql(sql: string, max = 3): ConceptId[] {
  const found = new Set<ConceptId>();
  for (const [pattern, concept] of RULES) if (pattern.test(sql)) found.add(concept);
  if (found.has('join') && found.has('group-by')) found.add('join-group');
  return [...found].sort((a, b) => CONCEPT_WEEK[b] - CONCEPT_WEEK[a]).slice(0, max);
}
