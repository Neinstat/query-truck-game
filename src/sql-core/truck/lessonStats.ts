/**
 * What the journal knows about each lesson (owner, 11 Dec 2026: a lesson opens when the player has really met it, not when its week
 * comes, and it shows how often the question came): per concept, how many orders were received (served or given up on) and how many
 * of those were answered perfectly. Worked out from the days, like mastery; nothing extra is saved.
 */
import type { DayLog } from './day';
import type { ConceptId } from './concepts';
import { parseOrderId } from './orders';

export type ConceptStat = { seen: number; served: number; missed: number; perfect: number };

export function conceptStats(days: readonly DayLog[]): Partial<Record<ConceptId, ConceptStat>> {
  const stats: Partial<Record<ConceptId, ConceptStat>> = {};
  const bump = (id: string, served: boolean, perfect: boolean) => {
    const found = parseOrderId(id);
    if (!found) return;
    const stat = (stats[found.template.concept] ??= { seen: 0, served: 0, missed: 0, perfect: 0 });
    stat.seen++;
    if (served) stat.served++;
    else stat.missed++;
    if (perfect) stat.perfect++;
  };
  for (const day of days) {
    for (const s of day.served) bump(s.orderId, true, s.stars === 3);
    for (const id of day.missed) bump(id, false, false);
  }
  return stats;
}

