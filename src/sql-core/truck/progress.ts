/**
 * The progress page (owner, 10 Dec 2026): how far the player is in the game, what they have learnt, how they answer and how
 * fast, and which ways of playing (how they write SQL, how busy the days are) they have mastered. Worked out from the finished days
 * (like XP and mastery), so nothing extra is saved except the records (`records.ts`).
 */
import type { DayLog } from './day';
import { CONCEPTS, CONCEPT_WEEK, type ConceptId } from './concepts';
import { DIFFICULTIES, type Difficulty } from './difficulty';
import { PACES, type Pace } from './pace';
import { masteryFrom, MAX_LEVEL } from './repetition';
import { levelFor, totalXp, type LevelInfo } from './xp';
import { DAYS_PER_WEEK, LAST_WEEK } from './weeks';

/** The six weeks of five days: the game is "finished" after this many days. */
export const GAME_DAYS = LAST_WEEK * DAYS_PER_WEEK;
/** A way of playing counts as mastered after this many days at it, with at least this many stars an order on average. */
export const MASTER_DAYS = 3;
export const MASTER_STARS = 2;

export type SkillState = { concept: ConceptId; week: number; /** 0: not met yet; 1–5: how well it sticks. */ level: number };
export type ModeStat = { days: number; orders: number; stars: number; mastered: boolean };

export type Progress = {
  xp: number;
  level: LevelInfo;
  /** Finished days, and how much of the game that is (0–100). */
  days: number;
  percent: number;
  orders: number;
  perfect: number;
  /** Average stars an order (0 when none). */
  avgStars: number;
  avgSecs: number | null;
  fastestSecs: number | null;
  casesSolved: number;
  casesSkipped: number;
  skills: SkillState[];
  skillsMet: number;
  entries: Record<Difficulty, ModeStat>;
  paces: Record<Pace, ModeStat>;
};

const emptyMode = (): ModeStat => ({ days: 0, orders: 0, stars: 0, mastered: false });

export function progressOf(past: readonly DayLog[]): Progress {
  const xp = totalXp(past);
  const served = past.flatMap((d) => d.served);
  const stars = served.reduce((n, s) => n + s.stars, 0);
  const mastery = masteryFrom(past);
  const skills: SkillState[] = CONCEPTS.map((concept) => ({ concept, week: CONCEPT_WEEK[concept], level: Math.min(MAX_LEVEL, mastery[concept]?.level ?? 0) }));
  // A concept met once has level 0 in the mastery table; show it as 1 so "met" and "not met" differ.
  for (const s of skills) if (mastery[s.concept]) s.level = Math.max(1, s.level);
  const entries = Object.fromEntries(DIFFICULTIES.map((d) => [d, emptyMode()])) as Record<Difficulty, ModeStat>;
  const paces = Object.fromEntries(PACES.map((p) => [p, emptyMode()])) as Record<Pace, ModeStat>;
  for (const day of past) {
    const dayStars = day.served.reduce((n, s) => n + s.stars, 0);
    for (const stat of [day.entry ? entries[day.entry] : null, day.pace ? paces[day.pace] : null]) {
      if (!stat) continue;
      stat.days++;
      stat.orders += day.served.length;
      stat.stars += dayStars;
    }
  }
  for (const stat of [...Object.values(entries), ...Object.values(paces)]) stat.mastered = stat.days >= MASTER_DAYS && stat.orders > 0 && stat.stars / stat.orders >= MASTER_STARS;
  const secs = served.map((s) => s.secs).filter((n): n is number => typeof n === 'number' && n > 0);
  return {
    xp,
    level: levelFor(xp),
    days: past.length,
    percent: Math.min(100, Math.round((past.length / GAME_DAYS) * 100)),
    orders: served.length,
    perfect: served.filter((s) => s.stars === 3).length,
    avgStars: served.length ? stars / served.length : 0,
    avgSecs: secs.length ? secs.reduce((a, b) => a + b, 0) / secs.length : null,
    fastestSecs: secs.length ? Math.min(...secs) : null,
    casesSolved: past.filter((d) => d.manager && d.manager.stars > 0).length,
    casesSkipped: past.filter((d) => d.manager && d.manager.stars === 0).length,
    skills,
    skillsMet: skills.filter((s) => s.level > 0).length,
    entries,
    paces,
  };
}
