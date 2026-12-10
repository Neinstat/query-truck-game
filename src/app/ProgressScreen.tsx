import { useEffect, useMemo, useState } from 'react';
import type { UiText } from '../i18n';
import type { Lang } from '../sql-core/feedback';
import type { DayLog } from '../sql-core/truck/day';
import { conceptName } from '../sql-core/truck/concepts';
import { DIFFICULTIES } from '../sql-core/truck/difficulty';
import { PACES } from '../sql-core/truck/pace';
import { MAX_LEVEL } from '../sql-core/truck/repetition';
import { GAME_DAYS, MASTER_DAYS, MASTER_STARS, progressOf, type ModeStat } from '../sql-core/truck/progress';
import { clockText, loadRecords } from '../sql-core/truck/records';
import { weekInfo } from '../sql-core/truck/weeks';

/**
 * My progress (owner, 10 Dec 2026): from the pause menu and the title screen. How far through the game, level and XP, what was
 * answered and how fast, the personal records, every SQL skill met so far, and which ways of playing are mastered.
 */
export function ProgressScreen({ past, lang, t, onClose }: { past: readonly DayLog[]; lang: Lang; t: UiText; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  const p = useMemo(() => progressOf(past), [past]);
  const [records] = useState(loadRecords);
  const lv = p.level;
  const title = lang === 'id' ? lv.title.id : lv.title.en;
  const weeks = [1, 2, 3, 4, 5, 6];
  const mode = (name: string, stat: ModeStat) => (
    <li key={name} className={stat.mastered ? 'prog-mode prog-mode-on' : 'prog-mode'}>
      <b>{name}</b>
      <span>{stat.days > 0 ? t.progDaysAt(stat.days) : '–'}</span>
      {stat.mastered && <em>{t.progMastered}</em>}
    </li>
  );
  return (
    <div className="menu-screen shop-screen" role="dialog" aria-label={t.progTitle}>
      <div className="shop-window wood-panel prog-window">
        <header className="shop-head">
          <h2 className="shop-title">{t.progTitle}</h2>
          <button type="button" className="shop-close wood-button" onClick={onClose} aria-label={t.shopClose}>
            ✕
          </button>
        </header>
        <div className="shop-body prog-body">
          <section className="prog-hero">
            <div className="prog-hero-level">
              <span className="prog-kicker">{t.levelShort(lv.level, title)}</span>
              <div className="prog-bar" role="img" aria-label={`${lv.into}/${lv.span}`}>
                <i style={{ width: lv.next ? `${Math.round((lv.into / lv.span) * 100)}%` : '100%' }} />
              </div>
              <span className="prog-sub">{lv.next ? t.progToNext(lv.span - lv.into, lang === 'id' ? lv.next.id : lv.next.en) : t.progTop}</span>
            </div>
            <div className="prog-hero-game">
              <span className="prog-big">{p.percent}%</span>
              <span className="prog-sub">{t.progGame(p.days, GAME_DAYS)}</span>
            </div>
          </section>

          <section className="prog-stats">
            <div><span>{t.progOrders}</span><b>{p.orders}</b></div>
            <div><span>{t.progPerfect}</span><b>{p.orders ? `${Math.round((p.perfect / p.orders) * 100)}%` : '–'}</b></div>
            <div><span>{t.progAvgTime}</span><b>{p.avgSecs !== null ? clockText(p.avgSecs) : '–'}</b><small>{records.bestAverage !== null ? t.speedRecord(clockText(records.bestAverage)) : ''}</small></div>
            <div><span>{t.progFastest}</span><b>{records.fastestOrder !== null ? clockText(records.fastestOrder) : '–'}</b><small>{t.progRecordTag}</small></div>
            <div><span>{t.speedCase}</span><b>{p.casesSolved}</b><small>{t.progCasesVal(p.casesSolved, p.casesSkipped)}{records.fastestCase !== null ? ` · ${t.speedRecord(clockText(records.fastestCase))}` : ''}</small></div>
          </section>

          <section className="shop-slot">
            <h3 className="shop-slot-title">{t.progSkills(p.skillsMet, p.skills.length)}</h3>
            {weeks.map((w) => (
              <div key={w} className="prog-week">
                <span className="prog-week-name">{t.progWeekName(w, weekInfo(w, lang).name)}</span>
                <ul className="prog-skills">
                  {p.skills
                    .filter((s) => s.week === w)
                    .map((s) => (
                      <li key={s.concept} className={s.level > 0 ? 'prog-skill met' : 'prog-skill'}>
                        <span>{conceptName(s.concept, lang)}</span>
                        <span className="prog-dots" aria-label={s.level > 0 ? t.summaryLevel(s.level) : t.progNotYet}>
                          {s.level > 0 ? '●'.repeat(s.level) + '○'.repeat(MAX_LEVEL - s.level) : t.progNotYet}
                        </span>
                      </li>
                    ))}
                </ul>
              </div>
            ))}
          </section>

          <section className="shop-slot">
            <h3 className="shop-slot-title">{t.progModes}</h3>
            <p className="prog-sub">{t.progModesNote(MASTER_DAYS, MASTER_STARS)}</p>
            <div className="prog-modes">
              <div>
                <span className="prog-kicker">{t.progHow}</span>
                <ul>{DIFFICULTIES.map((d) => mode(t.progEntryNames[d], p.entries[d]))}</ul>
              </div>
              <div>
                <span className="prog-kicker">{t.progPace}</span>
                <ul>{PACES.map((x) => mode(t.progPaceNames[x], p.paces[x]))}</ul>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
