import { useEffect, useRef, useState } from 'react';
import type { UiText } from '../i18n';
import type { Lang } from '../sql-core/feedback';
import { conceptName } from '../sql-core/truck/concepts';
import { OPENING, type DayLog } from '../sql-core/truck/day';
import { placeForDay } from '../sql-core/truck/places';
import { dayConcepts } from '../sql-core/truck/repetition';
import type { Practice, PracticeMode } from './useTruckShift';
import { HelpButton } from './HelpContext';

/**
 * The Days screen (docs/GAME_DESIGN.md §5, owner's idea 23 Nov 2026), from the pause menu: every day
 * played so far — where the truck stood, the SQL it practised, how it went — and today. Any day
 * can be practised again, with its very orders or with the same topics in new cases: a query is
 * learnt by writing it again and again. Practice runs never change progress (useTruckShift).
 * Today can also be started again from 10:00 (that one is for real). Esc closes it (TruckApp).
 */
export function DaysScreen({
  past,
  today,
  practice,
  lang,
  t,
  onRestartToday,
  onPractise,
  onEndPractice,
  onClose,
}: {
  past: readonly DayLog[];
  today: DayLog;
  practice: Practice | null;
  lang: Lang;
  t: UiText;
  onRestartToday: () => void;
  onPractise: (from: number, mode: PracticeMode) => void;
  onEndPractice: () => void;
  onClose: () => void;
}) {
  // One question at a time, in its own small window over a darker screen: nothing is lost by a slip (owner, 8 Dec 2026).
  type Ask = { kind: 'practise'; n: number; mode: PracticeMode } | { kind: 'restart' };
  const [ask, setAsk] = useState<Ask | null>(null);
  const todayNumber = past.length + 1;
  const days = [...past, today];
  // "Scroll for more" only while there is more below.
  const bodyRef = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState(false);
  const measure = () => {
    const el = bodyRef.current;
    if (el) setMore(el.scrollHeight - el.scrollTop - el.clientHeight > 12);
  };
  useEffect(measure, [days.length, ask]);

  return (
    <div className="menu-screen days-screen" role="dialog" aria-label={t.daysTitle}>
      <div className="days-window wood-panel">
        <header className="shop-head">
          <div>
            <h2 className="shop-title">{t.daysTitle}</h2>
            <p className="shop-intro">{practice ? t.daysPractising(practice.from) : t.daysIntro(todayNumber)}</p>
          </div>
          <HelpButton topic="days" />
          <button type="button" className="shop-close wood-button" onClick={onClose} aria-label={t.dialogueClose}>
            ✕
          </button>
        </header>
        <div className="days-body" ref={bodyRef} onScroll={measure}>
          <ol className="days-list">
            {days
              .map((day, i) => ({ day, n: i + 1 }))
              .reverse()
              .map(({ day, n }) => {
                const isToday = n === todayNumber;
                const place = placeForDay(n);
                const stars = day.served.reduce((sum, s) => sum + s.stars, 0);
                const started = day.clock > OPENING || day.served.length > 0;
                const practising = practice?.from === n;
                return (
                  <li key={day.date} className={['days-row', isToday ? 'days-row-today' : '', practising ? 'days-row-practising' : ''].join(' ').trim()}>
                    <div className="days-row-head">
                      <span className="days-row-day">{isToday ? t.daysToday : t.daysDay(n)}</span>
                      <span className="days-row-place">
                        {place.icon} {place.name[lang]} · {t.dateLabel(day.date)}
                      </span>
                      <span className="days-row-score">
                        {started ? (
                          <>
                            {t.daysServed(day.served.length, day.orders.length)} · ⭐ {stars}/{day.orders.length * 3}
                          </>
                        ) : (
                          t.daysNothingYet
                        )}
                      </span>
                    </div>
                    <ul className="days-topics">
                      {dayConcepts(day.orders).map((c) => (
                        <li key={c}>{conceptName(c, lang)}</li>
                      ))}
                    </ul>
                    <div className="days-actions">
                      {isToday && practice && (
                        <button className="wood-button" onClick={onEndPractice}>
                          {t.daysBack(todayNumber)}
                        </button>
                      )}
                      {isToday && !practice && started && (
                        <button className="days-danger" onClick={() => setAsk({ kind: 'restart' })}>
                          {t.daysRestart}
                        </button>
                      )}
                      {!isToday && (
                        <button className="wood-button" onClick={() => setAsk({ kind: 'practise', n, mode: 'replay' })}>
                          {t.daysReplay}
                        </button>
                      )}
                      <button className="wood-button days-main" onClick={() => setAsk({ kind: 'practise', n, mode: 'fresh' })}>
                        {t.daysFresh}
                      </button>
                    </div>
                  </li>
                );
              })}
          </ol>
          {more && (
            <p className="days-more" aria-hidden="true">
              {lang === 'id' ? 'Gulir untuk hari sebelumnya' : 'Scroll for earlier days'} ▾
            </p>
          )}
        </div>
      </div>
      {ask && (
        <div className="days-ask" role="alertdialog">
          <div className={`days-ask-card wood-panel${ask.kind === 'restart' ? ' days-ask-red' : ''}`}>
            <p className="days-ask-text">{ask.kind === 'restart' ? t.restartConfirm : t.practiceConfirm(ask.n)}</p>
            <div className="days-ask-buttons">
              <button className="wood-button" onClick={() => setAsk(null)} autoFocus>
                {t.cancelLabel}
              </button>
              <button
                className={ask.kind === 'restart' ? 'summary-danger-yes' : 'wood-button days-main'}
                onClick={() => (ask.kind === 'restart' ? onRestartToday() : onPractise(ask.n, ask.mode))}
              >
                {ask.kind === 'restart' ? t.daysRestart : t.practiceYes}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
