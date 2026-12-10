import { useEffect, useMemo, useState } from 'react';
import type { CafeDatabase } from '../sql-core/db';
import { CONCEPTS, CONCEPT_WEEK, conceptLesson, conceptName, type ConceptId } from '../sql-core/truck/concepts';
import { LAST_WEEK, weekInfo } from '../sql-core/truck/weeks';
import type { DayLog } from '../sql-core/truck/day';
import { conceptStats, SEEN_FULL } from '../sql-core/truck/lessonStats';
import { Lesson } from './LevelParts';
import type { UiText } from '../i18n';

/**
 * Whether a lesson is open: the player has met it (an order of its concept was received), or a question they are on right now needs it
 * (`recommended`), or the game is in free play (owner, 11 Dec 2026: a later week alone does not open a lesson nobody has met).
 */
export const lessonUnlocked = (concept: ConceptId, seen: number, free: boolean, recommended: readonly ConceptId[] = []): boolean => free || seen > 0 || recommended.includes(concept);

/** The lesson to show first: the one asked for if it is open, else the newest open one (by the order of the course). */
export function firstLesson(open: (concept: ConceptId) => boolean, focus?: ConceptId): ConceptId {
  if (focus && open(focus)) return focus;
  const all = CONCEPTS.filter(open);
  return all[all.length - 1] ?? CONCEPTS[0];
}

/**
 * Every lesson of the game, open at any time like the help (owner, 9 Dec 2026: a lesson that has been taught once must stay
 * reachable): the weeks in a list at the left, what has been taught open and the rest locked with the week it opens in, and the
 * chosen lesson (explanation, example and its result) at the right.
 */
export function LessonsScreen({ lang, t, days, free, focus, recommended = [], db, onClose }: { lang: 'en' | 'id'; t: UiText; /** The finished days and today: what the player has met. */ days: readonly DayLog[]; free: boolean; focus?: ConceptId; /** The lessons the question the player is stuck on needs: marked with a star. */ recommended?: ConceptId[]; db: CafeDatabase | null; onClose: () => void }) {
  const stats = useMemo(() => conceptStats(days), [days]);
  const seenOf = (c: ConceptId): number => stats[c]?.seen ?? 0;
  const isOpen = (c: ConceptId): boolean => lessonUnlocked(c, seenOf(c), free, recommended);
  const [chosen, setChosen] = useState<ConceptId>(() => firstLesson(isOpen, focus));
  // Esc closes this window only (the one underneath keeps its own Esc).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      onClose();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);
  const weeks = useMemo(() => Array.from({ length: LAST_WEEK }, (_, i) => i + 1).filter((w) => CONCEPTS.some((c) => CONCEPT_WEEK[c] === w)), []);
  const lesson = isOpen(chosen) ? conceptLesson(chosen, lang) : undefined;
  return (
    <div className="lessons-screen" role="dialog" aria-label={t.lessonsTitle}>
      <div className="lessons-card wood-panel">
        <header className="lessons-head">
          <h2>📘 {t.lessonsTitle}</h2>
          <p className="lessons-progress">{t.lessonsProgress(CONCEPTS.filter(isOpen).length, CONCEPTS.length)}</p>
          <button className="close-button" onClick={onClose} aria-label={t.dialogueClose}>
            ✕
          </button>
        </header>
        <div className="lessons-body">
          <nav className="lessons-list" aria-label={t.lessonsTitle}>
            {weeks.map((w) => (
              <div key={w} className="lessons-week">
                <h3>
                  {t.lessonsWeek(w)} · {weekInfo(w, lang).name}
                </h3>
                {CONCEPTS.filter((c) => CONCEPT_WEEK[c] === w).map((c) => {
                  const open = isOpen(c);
                  return (
                    <button key={c} className={`${c === chosen ? 'lessons-item on' : open ? 'lessons-item' : 'lessons-item locked'}${recommended.includes(c) ? ' rec' : ''}`} onClick={() => setChosen(c)} aria-current={c === chosen}>
                      <span aria-hidden="true">{recommended.includes(c) ? '★' : open ? '📘' : '🔒'}</span> {conceptName(c, lang)}
                      {recommended.includes(c) && <em className="lessons-rec-tag">{t.lessonsFor}</em>}
                      {seenOf(c) > 0 && <b className="lessons-count">×{seenOf(c)}</b>}
                    </button>
                  );
                })}
              </div>
            ))}
          </nav>
          <section className="lessons-detail">
            {recommended.includes(chosen) && <p className="lessons-rec-banner">★ {t.lessonsHelps}</p>}
            {lesson ? (
              <>
                <div className="lessons-stats">
                  <div className="lessons-stats-row">
                    <span>{t.lessonsSeenLabel}</span>
                    <b>{t.lessonsSeen(seenOf(chosen))}</b>
                    <small>{t.lessonsPerfect(stats[chosen]?.perfect ?? 0)}</small>
                  </div>
                  <div className="lessons-bar" role="progressbar" aria-valuenow={Math.min(seenOf(chosen), SEEN_FULL)} aria-valuemin={0} aria-valuemax={SEEN_FULL}>
                    <i style={{ width: `${Math.min(100, (seenOf(chosen) / SEEN_FULL) * 100)}%` }} />
                  </div>
                </div>
                <Lesson lesson={lesson} db={db} t={t} />
              </>
            ) : (
              <div className="lessons-locked">
                <h3>🔒 {conceptName(chosen, lang)}</h3>
                <p>{t.lessonsLockedText}</p>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
