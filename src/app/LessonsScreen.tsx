import { useEffect, useMemo, useState } from 'react';
import type { CafeDatabase } from '../sql-core/db';
import { CONCEPTS, CONCEPT_WEEK, conceptLesson, conceptName, type ConceptId } from '../sql-core/truck/concepts';
import { LAST_WEEK, weekInfo } from '../sql-core/truck/weeks';
import { Lesson } from './LevelParts';
import type { UiText } from '../i18n';

/** Whether a concept has been taught yet: its week has come (or the game is in free play, where everything is open). */
export const lessonUnlocked = (concept: ConceptId, week: number, free: boolean): boolean => free || CONCEPT_WEEK[concept] <= week;

/** The lesson to show first: the one asked for, else the newest one already taught. */
export function firstLesson(week: number, free: boolean, focus?: ConceptId): ConceptId {
  if (focus && lessonUnlocked(focus, week, free)) return focus;
  const open = CONCEPTS.filter((c) => lessonUnlocked(c, week, free));
  return open[open.length - 1] ?? CONCEPTS[0];
}

/**
 * Every lesson of the game, open at any time like the help (owner, 9 Dec 2026: a lesson that has been taught once must stay
 * reachable): the weeks in a list at the left, what has been taught open and the rest locked with the week it opens in, and the
 * chosen lesson (explanation, example and its result) at the right.
 */
export function LessonsScreen({ lang, t, week, free, focus, recommended = [], db, onClose }: { lang: 'en' | 'id'; t: UiText; week: number; free: boolean; focus?: ConceptId; /** The lessons the question the player is stuck on needs: marked with a star. */ recommended?: ConceptId[]; db: CafeDatabase | null; onClose: () => void }) {
  const [chosen, setChosen] = useState<ConceptId>(() => firstLesson(week, free, focus));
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
  const lesson = lessonUnlocked(chosen, week, free) ? conceptLesson(chosen, lang) : undefined;
  return (
    <div className="lessons-screen" role="dialog" aria-label={t.lessonsTitle}>
      <div className="lessons-card wood-panel">
        <header className="lessons-head">
          <h2>📘 {t.lessonsTitle}</h2>
          <p className="lessons-progress">{t.lessonsProgress(CONCEPTS.filter((c) => lessonUnlocked(c, week, free)).length, CONCEPTS.length)}</p>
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
                  const open = lessonUnlocked(c, week, free);
                  return (
                    <button key={c} className={`${c === chosen ? 'lessons-item on' : open ? 'lessons-item' : 'lessons-item locked'}${recommended.includes(c) ? ' rec' : ''}`} onClick={() => setChosen(c)} aria-current={c === chosen}>
                      <span aria-hidden="true">{recommended.includes(c) ? '★' : open ? '📘' : '🔒'}</span> {conceptName(c, lang)}
                      {recommended.includes(c) && <em className="lessons-rec-tag">{t.lessonsFor}</em>}
                    </button>
                  );
                })}
              </div>
            ))}
          </nav>
          <section className="lessons-detail">
            {recommended.includes(chosen) && <p className="lessons-rec-banner">★ {t.lessonsHelps}</p>}
            {lesson ? (
              <Lesson lesson={lesson} db={db} t={t} />
            ) : (
              <div className="lessons-locked">
                <h3>🔒 {conceptName(chosen, lang)}</h3>
                <p>{t.lessonsOpensIn(CONCEPT_WEEK[chosen], weekInfo(CONCEPT_WEEK[chosen], lang).name)}</p>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
