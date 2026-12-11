import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useKeyNav } from './keyNav';
import { dayCoins, bonusCoins, coinsForCase, CASE_PENALTY_COINS, type DayBonus } from '../sql-core/truck/shop';
import { CASE_XP_PER_STAR } from '../sql-core/truck/xp';
import { NO_RECORDS, durationText, performanceOf, settleRecords, type RecordKind, type RecordsView } from '../sql-core/truck/records';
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
 * The end-of-day summary (docs/GAME_DESIGN.md §4): orders served and missed, revenue, tips and stars,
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
  managerDue = true,
}: {
  /** "Week 2 · Day 3" */
  weekLabel: string;
  db: CafeDatabase | null;
  day: DayLog;
  past: readonly DayLog[];
  dateLabel: string;
  lang: Lang;
  t: UiText;
  /** The Manager visits today (Fridays); on other days his row is left out. */
  managerDue?: boolean;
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
  const weakest = progress.length ? progress.reduce((w, p) => (p.after < w.after ? p : w)) : null;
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

  // Speed: how fast the orders and the Manager's case were answered, against the personal records (a practice run keeps none).
  const perf = performanceOf(day);
  const [view] = useState<RecordsView>(() => (practice ? { before: NO_RECORDS, after: NO_RECORDS, broken: [], set: [] } : settleRecords(perf, day.date)));
  const hasSpeed = perf.timed > 0 || perf.caseSecs !== null;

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
        {(managerDue || day.manager) && <div>
          <dt>{t.summaryManager}</dt>
          <dd>{day.manager ? (day.manager.stars > 0 ? `✓ ${'★'.repeat(day.manager.stars)}  +${cash(coinsForCase(day.manager.stars))} · +${day.manager.stars * CASE_XP_PER_STAR} XP` : `✗ −${cash(CASE_PENALTY_COINS)} · −${CASE_XP_PER_STAR} XP`) : t.summaryManagerMissed}</dd>
        </div>}
      </dl>
      {!practice && goalText && <p className="day-summary-goal">🎯 {goalText}</p>}
    </div>,
  ];
  if (hasSpeed) {
    const rows: { kind: RecordKind | null; label: string; hint: string; value: string; best: number | null }[] = [];
    if (perf.avgSecs !== null) rows.push({ kind: perf.timed >= 3 ? 'bestAverage' : null, label: t.speedAvg, hint: t.speedAvgHint(perf.timed), value: durationText(perf.avgSecs), best: view.after.bestAverage });
    if (perf.fastestSecs !== null && perf.timed > 1) rows.push({ kind: 'fastestOrder', label: t.speedFastest, hint: t.speedFastestHint, value: durationText(perf.fastestSecs), best: view.after.fastestOrder });
    if (perf.avgPatienceLeft !== null) rows.push({ kind: null, label: t.speedPatience, hint: t.speedPatienceHint, value: t.speedPatienceValue(Math.round(perf.avgPatienceLeft * 100)), best: null });
    if (perf.caseSecs !== null) rows.push({ kind: 'fastestCase', label: t.speedCase, hint: t.speedCaseHint, value: durationText(perf.caseSecs), best: view.after.fastestCase });
    pages.push(
      <div key="speed" className="summary-page summary-speed">
        <p className="day-summary-label">{t.speedTitle}</p>
        <ul className="speed-list">
          {rows.map((r) => {
            const fresh = r.kind !== null && view.broken.includes(r.kind);
            const first = r.kind !== null && view.set.includes(r.kind);
            return (
              <li key={r.label} className={fresh ? 'speed-row speed-new' : 'speed-row'}>
                <span className="speed-label">
                  {r.label}
                  <small>{r.hint}</small>
                </span>
                <span className="speed-value">{r.value}</span>
                {!practice && r.kind !== null && r.best !== null && (
                  <span className="speed-best">
                    {fresh ? t.speedNew : first ? t.speedFirst : t.speedRecord(durationText(r.best))}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
        {!practice && <p className="speed-note">{t.speedNote}</p>}
      </div>,
    );
  }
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
            <p className="practised-help">{t.summaryPractisedHelp}</p>
            <ul className="day-summary-concepts practised-list">
              {progress.map((p) => {
                const change = p.before === null ? 'new' : p.after > p.before ? 'up' : p.after < p.before ? 'down' : 'same';
                return (
                  <li key={p.concept}>
                    <span className="concept-name">
                      {conceptName(p.concept, lang)}
                      <small>{t.summaryReview(daysBetween(day.date, p.due))}</small>
                    </span>
                    <span className="concept-level" title={t.summaryLevelOf(p.after)}>
                      <span className="concept-pips" aria-label={t.summaryLevelOf(p.after)}>
                        {Array.from({ length: MAX_LEVEL }, (_, i) => (
                          <i key={i} className={i < p.after ? 'on' : ''} />
                        ))}
                      </span>
                      <small>{t.summaryLevelOf(p.after)}</small>
                    </span>
                    <span className={`concept-change change-${change}`}>{change === 'new' ? t.summaryNewConcept : change === 'up' ? `▲ ${t.summaryUp}` : change === 'down' ? `▼ ${t.summaryDown}` : t.summarySame}</span>
                  </li>
                );
              })}
            </ul>
            {weakest && weakest.after < MAX_LEVEL && <p className="practised-next">🎯 {t.summaryWeakest(conceptName(weakest.concept, lang), t.summaryReview(daysBetween(day.date, weakest.due)))}</p>}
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
        <div className="summary-nav">
          {page > 0 ? (
            <button className="link-button summary-back" onClick={() => setPage(page - 1)}>
              ◂ {t.summaryBack}
            </button>
          ) : (
            <span />
          )}
          <span className="summary-dots" aria-label={`${page + 1} / ${pages.length}`}>
            {pages.length > 1 && pages.map((_, i) => <i key={i} className={i === page ? 'on' : ''} />)}
          </span>
          {lastPage ? (
            <button className="wood-button summary-next" onClick={onNewDay} autoFocus>
              {practice ? t.daysBack(dayAfter(past)) : t.newDay}
            </button>
          ) : (
            <button className="wood-button summary-next" onClick={() => setPage(page + 1)} autoFocus>
              {t.summaryNextPage} ▸
            </button>
          )}
        </div>
        {lastPage && (
          <div className="summary-extras">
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
              <button className="link-button summary-replay" onClick={() => setAskReplay(true)}>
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
