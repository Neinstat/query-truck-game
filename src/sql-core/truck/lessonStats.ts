/**
 * What the journal knows about each lesson (owner, 11 Dec 2026: a lesson opens when the player has really met it, not when its week
 * comes, and it shows how often the question came): per concept, how many orders were received (served or given up on) and how many
 * of those were answered perfectly. Worked out from the days, like mastery; nothing extra is saved.
 */
import type { DayLog } from './day';
import type { ConceptId } from './concepts';
import { parseOrderId } from './orders';

export type ConceptStat = { seen: number; perfect: number };

export function conceptStats(days: readonly DayLog[]): Partial<Record<ConceptId, ConceptStat>> {
  const stats: Partial<Record<ConceptId, ConceptStat>> = {};
  const bump = (id: string, perfect: boolean) => {
    const found = parseOrderId(id);
    if (!found) return;
    const stat = (stats[found.template.concept] ??= { seen: 0, perfect: 0 });
    stat.seen++;
    if (perfect) stat.perfect++;
  };
  for (const day of days) {
    for (const s of day.served) bump(s.orderId, s.stars === 3);
    for (const id of day.missed) bump(id, false);
  }
  return stats;
}

/** Bar full at this many received orders: a lesson met this often is well known. */
export const SEEN_FULL = 8;
