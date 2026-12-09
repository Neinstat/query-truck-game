import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useKeyNav } from './keyNav';
import { dayCoins, bonusCoins, type DayBonus } from '../sql-core/truck/shop';
import { cash } from '../sql-core/truck/money';
import { PixelIcon } from './pixel/icons';
import { PixelStreet } from './PixelStreet';
import type { UiText } from '../i18n';
import { runQuery, type CafeDatabase } from '../sql-core/db';
import type { Lang } from '../sql-core/feedback';
import { conceptName } from '../sql-core/truck/concepts';
import { revenueSql, type DayLog } from '../sql-core/truck/day';
import { dayProgress, MAX_LEVEL } from '../sql-core/truck/repetition';
import { BADGES, badgeName } from '../sql-core/truck/badges';

const money = (n: number) => `$${n.toFixed(2)}`;

const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);

/**
 * The end-of-day summary (GAME_DESIGN.md §4): orders served and missed, revenue, tips and stars,
 * and how each concept practised today moved (it decides when it comes back). Sales come from a real
 * query on today's sales (not shown: a new player has not learnt such a query yet).
 */
export function DaySummary({
  weekLabel,
  db,
  day,
  past,
  dateLabel,
  lang,
  t,
  onNewDay,
  onReplay,
  bonuses = [],
  goalText = null,
  practice = false,
  badges = [],
  onCredits,
}: {
  /** "Week 2 · Day 3" */
  weekLabel: string;
  db: CafeDatabase | null;
  day: DayLog;
  past: readonly DayLog[];
  dateLabel: string;
  lang: Lang;
  t: UiText;
  onNewDay: () => void;
  /** Coins for a clean day, a streak and a sharp day (9.19). */
  bonuses?: readonly DayBonus[];
  /** The next upgrade to save for, in words (9.19). */
  goalText?: string | null;
  onReplay: () => void;
  /** A practice run (Days screen): nothing here is kept, and the buttons go back or practise again. */
  practice?: boolean;
  /** Ids of the badges this day brought (7.3). */
  badges?: readonly string[];
  /** Roll the credits (offered after the Analysis Case). */
  onCredits?: () => void;
}) {
  const [askReplay, setAskReplay] = useState(false);
  const progress = dayProgress(past, day);
  const sql = revenueSql(day.date);
  const [revenue, setRevenue] = useState<number | null>(null);
  useEffect(() => {
    if (!db) return;
    let cancelled = false;
    // Run like a player would on the tablet, so the number is exactly what the query gives.
    runQuery(db, sql, 'cash-register').then((r) => {
      if (!cancelled && r.ok) setRevenue(Number(r.rows[0][1] ?? 0));
    });
    return () => {
      cancelled = true;
    };
  }, [db, sql, day.served.length]);

  // Everything the player earns is dollars: tips (what happy, quick customers add) and the pay for right answers, bonuses included.
  const tipCoins = day.served.reduce((sum, s) => sum + Math.round(s.tip * 10), 0);
  const earned = dayCoins(day) + bonusCoins(past, day);
  const stars = day.served.reduce((sum, s) => sum + s.stars, 0);

  // A few big pages with Next, never one tall page to scroll (owner, 7 and 8 Dec 2026).
  const [page, setPage] = useState(0);
  const panel = useRef<HTMLDivElement>(null);
  const pages: ReactNode[] = [
    <div key="today" className="summary-page summary-today">
      <div className="summary-hero">
        {practice ? (
          <p className="summary-hero-note">{t.summaryPracticeNote}</p>
        ) : (
          <>
            <span className="summary-hero-label">{t.summaryCoins}</span>
            <span className="summary-hero-value">{cash(earned)}</span>
            {tipCoins > 0 && <span className="summary-hero-sub">{t.summaryTips} +{cash(tipCoins)}</span>}
          </>
        )}
      </div>
      <dl className="day-summary-stats">
        <div>
          <dt>{t.summaryServed}</dt>
          <dd>
            {day.served.length}/{day.orders.length}
          </dd>
        </div>
        <div>
          <dt>{t.summaryMissed}</dt>
          <dd>{day.missed.length}</dd>
        </div>
        <div>
          <dt>{t.summaryRevenue}</dt>
          <dd>{revenue === null ? '…' : money(revenue)}</dd>
        </div>
        <div>
          <dt>{t.summaryStars}</dt>
          <dd>
            <PixelIcon name="star" size={26} /> {stars}/{day.orders.length * 3}
          </dd>
        </div>
        <div>
          <dt>{t.summaryManager}</dt>
          <dd>{day.manager ? `✓ ${'★'.repeat(day.manager.stars)}` : t.summaryManagerMissed}</dd>
        </div>
      </dl>
      {!practice && goalText && <p className="day-summary-goal">🎯 {goalText}</p>}
    </div>,
  ];
  if (!practice && (bonuses.length > 0 || progress.length > 0)) {
    pages.push(
      <div key="practised" className="summary-page">
        {bonuses.length > 0 && (
          <>
            <p className="day-summary-label">🎁 {t.bonusTitle}</p>
            <ul className="day-summary-concepts">
              {bonuses.map((b) => (
                <li key={b.id}>
                  <span className="concept-name">{b.id === 'clean' ? t.bonusClean : b.id === 'streak' ? t.bonusStreak(b.run ?? 2) : t.bonusSharp}</span>
                  <span className="concept-level">+{cash(b.coins)}</span>
                </li>
              ))}
            </ul>
          </>
        )}
        {progress.length > 0 && (
          <>
            <p className="day-summary-label">📈 {t.summaryPractised}</p>
            <ul className="day-summary-concepts">
              {progress.map((p) => (
                <li key={p.concept}>
                  <span className="concept-name">{conceptName(p.concept, lang)}</span>
                  <span className="concept-level" title={t.summaryLevel(p.after)}>
                    {p.before === null && <em className="concept-new">{t.summaryNewConcept}</em>}
                    {p.before !== null && p.after > p.before && <span className="concept-up">▲</span>}
                    {p.before !== null && p.after < p.before && <span className="concept-down">▼</span>}
                    <span aria-label={t.summaryLevel(p.after)}>
                      {'●'.repeat(p.after)}
                      {'○'.repeat(MAX_LEVEL - p.after)}
                    </span>
                  </span>
                  <span className="concept-due">{t.summaryBackIn(daysBetween(day.date, p.due))}</span>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>,
    );
  }
  if (!practice && badges.length > 0) {
    pages.push(
      <div key="badges" className="summary-page">
        <p className="day-summary-label">🏅 {t.summaryBadges}</p>
        <ul className="day-summary-concepts">
          {badges.map((id) => {
            const b = BADGES.find((x) => x.id === id);
            return b ? (
              <li key={id}>
                <span className="concept-name">
                  {b.icon} {badgeName(b, lang)}
                </span>
              </li>
            ) : null;
          })}
        </ul>
      </div>,
    );
  }
  const lastPage = page === pages.length - 1;

  // Space or Enter goes on; arrows and W A S D choose a button (owner, 9 Dec 2026).
  useKeyNav(panel, () => (lastPage ? onNewDay() : setPage((p) => p + 1)));

  return (
    <div className="day-summary-screen">
      <PixelStreet tone="dusk" windowLit truck="parked" />
      <div ref={panel} className="day-summary wood-panel" role="dialog" aria-label={t.summaryTitle(dateLabel)}>
        <p className="day-summary-title">
          🌇 {t.summaryTitle(dateLabel)} <span className="day-summary-week">· {weekLabel}</span>
        </p>
        {page === 0 && <p className="summary-cursor-note">{t.summaryCursorNote}</p>}
        {pages[page]}
        {pages.length > 1 && (
          <div className="summary-nav">
            {page > 0 ? (
              <button className="link-button" onClick={() => setPage(page - 1)}>
                ◂ {t.summaryBack}
              </button>
            ) : (
              <span />
            )}
            <span className="summary-dots" aria-label={`${page + 1} / ${pages.length}`}>
              {pages.map((_, i) => (
                <i key={i} className={i === page ? 'on' : ''} />
              ))}
            </span>
            {!lastPage && (
              <button className="wood-button summary-next" onClick={() => setPage(page + 1)} autoFocus>
                {t.summaryNextPage} ▸
              </button>
            )}
          </div>
        )}
        {lastPage && (
          <div className="day-summary-buttons">
            <button className="wood-button" onClick={onNewDay} autoFocus={pages.length === 1}>
              {practice ? t.daysBack(dayAfter(past)) : t.newDay}
            </button>
            {onCredits && (
              <button className="link-button" onClick={onCredits}>
                {t.creditsRoll}
              </button>
            )}
            {askReplay ? (
              <span className="summary-sure">
                <b>{practice ? t.practiceAgainAsk : t.replayConfirm}</b>
                <button className="summary-danger-yes" onClick={onReplay}>
                  {practice ? t.practiceAgainYes : t.replayYes}
                </button>
                <button className="link-button" onClick={() => setAskReplay(false)}>
                  {t.cancelLabel}
                </button>
              </span>
            ) : (
              <button className="summary-danger" onClick={() => setAskReplay(true)}>
                {practice ? t.practiceAgain : t.replayDay}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

const dayAfter = (past: readonly DayLog[]) => past.length + 1;
