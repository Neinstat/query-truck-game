import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { UiText } from '../i18n';
import type { Lang } from '../sql-core/feedback';
import type { DayLog } from '../sql-core/truck/day';
import { conceptName } from '../sql-core/truck/concepts';
import { DIFFICULTIES } from '../sql-core/truck/difficulty';
import { PACES } from '../sql-core/truck/pace';
import { MAX_LEVEL } from '../sql-core/truck/repetition';
import { GAME_DAYS, MASTER_STARS, progressOf, type ModeStat } from '../sql-core/truck/progress';
import { clockText, loadRecords } from '../sql-core/truck/records';
import { weekInfo, weekOfDay } from '../sql-core/truck/weeks';

/**
 * My progress (owner, 10 Dec 2026: it was too much to look at, make it a picture). Three views, one at a time:
 * the Journey (a road from home to the last week with the truck driving along it), the Skills (a row of squares for every week,
 * the squares filling with colour as a skill sticks) and the Records (speed trophies and medals for the ways of playing).
 * Pixel style, like every picture outside the 3D world.
 */
type Tab = 'journey' | 'skills' | 'records';

const ROAD = 'M60,205 C170,205 130,95 260,100 S400,215 520,165 S690,70 770,105';
const WEEK_ICONS = ['M', 'F', 'S', '#', 'J', '?'];

/** A circular ring with the level inside. */
function LevelRing({ level, fraction, label }: { level: number; fraction: number; label: string }) {
  const r = 52;
  const c = 2 * Math.PI * r;
  return (
    <svg className="pj-ring" viewBox="0 0 130 130" role="img" aria-label={label}>
      <circle cx="65" cy="65" r={r} fill="#fff3d6" stroke="#4a2412" strokeWidth="6" />
      <circle cx="65" cy="65" r={r} fill="none" stroke="#2b9c8e" strokeWidth="12" strokeDasharray={`${c * fraction} ${c}`} transform="rotate(-90 65 65)" />
      <circle cx="65" cy="65" r="38" fill="#ffe7a0" stroke="#4a2412" strokeWidth="4" />
      <text x="65" y="60" textAnchor="middle" fontSize="13" fontWeight="800" fill="#8a5134">LV</text>
      <text x="65" y="88" textAnchor="middle" fontSize="34" fontWeight="800" fill="#3b2a22" fontFamily="'Fredoka', system-ui, sans-serif">{level}</text>
    </svg>
  );
}

/** The little pixel truck: blocks only, so it stays crisp at any size. */
function PixelTruck() {
  return (
    <g shapeRendering="crispEdges">
      <rect x="-24" y="-26" width="48" height="26" fill="#f4ead5" stroke="#25304f" strokeWidth="3" />
      <rect x="-24" y="-26" width="48" height="6" fill="#e4573d" />
      <rect x="-16" y="-17" width="22" height="10" fill="#25304f" />
      <rect x="-16" y="-17" width="22" height="3" fill="#9ad6c8" />
      <rect x="10" y="-17" width="9" height="9" fill="#f2b234" />
      {[-24, -16, -8, 0, 8, 16].map((x, i) => (
        <rect key={x} x={x} y="-30" width="8" height="5" fill={i % 2 ? '#fffaf0' : '#2b9c8e'} />
      ))}
      <rect x="-20" y="-3" width="12" height="12" fill="#25304f" />
      <rect x="8" y="-3" width="12" height="12" fill="#25304f" />
      <rect x="-16" y="1" width="4" height="4" fill="#9fa1ab" />
      <rect x="12" y="1" width="4" height="4" fill="#9fa1ab" />
    </g>
  );
}

/** The road. The truck drives from Home to where the player is, once (the first time the page is opened), inside the picture. */
function Journey({ days, week, t, lang, driven, onDriven }: { days: number; week: number; t: UiText; lang: Lang; driven: boolean; onDriven: () => void }) {
  const path = useRef<SVGPathElement>(null);
  const [pts, setPts] = useState<{ x: number; y: number }[] | null>(null);
  const [truck, setTruck] = useState<{ x: number; y: number } | null>(null);
  useLayoutEffect(() => {
    const el = path.current;
    if (!el) return;
    const len = el.getTotalLength();
    const at = (f: number) => {
      const p = el.getPointAtLength(len * f);
      return { x: p.x, y: p.y };
    };
    setPts([0, 1, 2, 3, 4, 5, 6].map((i) => at(i / 6)));
    const target = Math.min(1, days / GAME_DAYS);
    if (driven || target === 0) {
      setTruck(at(target));
      return undefined;
    }
    setTruck(at(0));
    let frame = 0;
    const began = performance.now();
    const step = (now: number) => {
      const k = Math.min(1, (now - began) / 1800);
      setTruck(at(target * (1 - (1 - k) * (1 - k))));
      if (k < 1) frame = requestAnimationFrame(step);
      else onDriven();
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [days]);
  return (
    <svg className="pj-road" viewBox="0 0 900 290" role="img" aria-label={t.progGame(days, GAME_DAYS)}>
      <rect width="900" height="290" fill="#79b25d" />
      <rect y="250" width="900" height="40" fill="#4f8a49" />
      {/* trees and bushes, in blocks */}
      {[[90, 40], [210, 250], [330, 30], [480, 245], [620, 40], [700, 235], [790, 205], [60, 120]].map(([x, y]) => (
        <g key={`${x}-${y}`} shapeRendering="crispEdges">
          <rect x={x - 4} y={y + 14} width="8" height="14" fill="#8a5134" />
          <rect x={x - 16} y={y - 8} width="32" height="24" fill="#4f8a49" />
          <rect x={x - 10} y={y - 18} width="20" height="12" fill="#79b25d" />
        </g>
      ))}
      <path d={ROAD} fill="none" stroke="#4a2412" strokeWidth="46" strokeLinecap="round" />
      <path d={ROAD} fill="none" stroke="#6b6e7d" strokeWidth="38" strokeLinecap="round" />
      <path ref={path} d={ROAD} fill="none" stroke="#f2b234" strokeWidth="3" strokeDasharray="14 12" />
      {pts &&
        pts.map((p, i) => {
          const done = i === 0 || days >= i * 5;
          const here = i > 0 && week === i && days < i * 5;
          const name = i === 0 ? t.mapHome : weekInfo(i, lang).name;
          const above = i % 2 === 1;
          return (
            <g key={i} transform={`translate(${p.x} ${p.y})`}>
              {here && <circle r="27" fill="none" stroke="#fff" strokeWidth="3" strokeDasharray="6 5" className="pj-pulse" />}
              <circle r="19" fill={done ? '#f6b93b' : '#e9d7ae'} stroke="#4a2412" strokeWidth="4" />
              <text y="7" textAnchor="middle" fontSize="19" fontWeight="800" fill="#3b2a22" fontFamily="'Fredoka', system-ui, sans-serif">
                {i === 0 ? '⌂' : done ? '★' : WEEK_ICONS[i - 1] === '?' ? i : i}
              </text>
              <text y={above ? -30 : 42} textAnchor="middle" fontSize="15" fontWeight="800" fill="#fff" stroke="#25304f" strokeWidth="3.5" paintOrder="stroke">
                {name}
              </text>
            </g>
          );
        })}
      {truck && (
        <g transform={`translate(${truck.x} ${truck.y - 6})`}>
          <PixelTruck />
        </g>
      )}
    </svg>
  );
}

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
  const [tab, setTab] = useState<Tab>('journey');
  const week = weekOfDay(p.days + 1).week;
  const [picked, setPicked] = useState(week);
  /** The truck drives once while this page is open; going to another tab and back leaves it where it is. */
  const [driven, setDriven] = useState(false);
  /** How they played lately: the newest day that has both settings written down. */
  const recent = [...past].reverse().find((d) => d.served.length > 0 && d.entry && d.pace) as (DayLog & { entry: NonNullable<DayLog['entry']>; pace: NonNullable<DayLog['pace']> }) | undefined;
  const lv = p.level;
  const title = lang === 'id' ? lv.title.id : lv.title.en;

  const medal = (name: string, stat: ModeStat) => (
    <li key={name} className={stat.mastered ? 'pj-medal on' : 'pj-medal'}>
      <span className="pj-medal-disc">{stat.mastered ? '★' : `${stat.percent}%`}</span>
      <b>{name}</b>
      <small>{stat.mastered ? t.progMastered : stat.days > 0 ? `${stat.days}/${GAME_DAYS}` : '–'}</small>
    </li>
  );
  const trophy = (label: string, value: string, note: string, gold = false) => (
    <li key={label} className={gold ? 'pj-trophy gold' : 'pj-trophy'}>
      <small>{label}</small>
      <b>{value}</b>
      <em>{note}</em>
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
        <div className="shop-body pj-body">
          <section className="pj-hero">
            <LevelRing level={lv.level} fraction={lv.next ? lv.into / lv.span : 1} label={t.levelShort(lv.level, title)} />
            <div className="pj-hero-text">
              <b className="pj-title">{title}</b>
              <span>{lv.next ? t.progToNext(lv.span - lv.into, lang === 'id' ? lv.next.id : lv.next.en) : t.progTop}</span>
              <div className="pj-game">
                <span className="pj-game-label">{t.progLearnt}</span>
                <div className="pj-bar" role="progressbar" aria-valuenow={p.percent} aria-valuemin={0} aria-valuemax={100}>
                  <i style={{ width: `${p.percent}%` }} />
                </div>
                <b>{p.percent}%</b>
              </div>
              <small className="pj-passed">{t.progGame(p.days, GAME_DAYS)}</small>
            </div>
          </section>

          <nav className="pj-tabs" role="tablist">
            {(['journey', 'skills', 'records'] as Tab[]).map((k) => (
              <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'pj-tab on' : 'pj-tab'} onClick={() => setTab(k)}>
                {k === 'journey' ? t.progTabJourney : k === 'skills' ? t.progTabSkills : t.progTabRecords}
              </button>
            ))}
          </nav>

          {tab === 'journey' && (
            <>
              <Journey days={p.days} week={week} t={t} lang={lang} driven={driven} onDriven={() => setDriven(true)} />
              <ul className="pj-tiles">
                <li><b>{p.orders}</b><small>{t.progOrders}</small></li>
                <li><b>{p.orders ? `${Math.round((p.perfect / p.orders) * 100)}%` : '–'}</b><small>{t.progPerfect}</small></li>
                <li><b>{p.skillsMet}/{p.skills.length}</b><small>{t.progTabSkills}</small></li>
                <li><b>{p.casesSolved}</b><small>{t.speedCase}</small></li>
              </ul>
            </>
          )}

          {tab === 'skills' && (
            <div className="pj-skills">
              <p className="pj-hint">{t.progSkills(p.skillsMet, p.skills.length)}</p>
              <ul className="pj-weeks">
                {[1, 2, 3, 4, 5, 6].map((w) => {
                  const list = p.skills.filter((s) => s.week === w);
                  const met = list.filter((s) => s.level > 0).length;
                  return (
                    <li key={w}>
                      <button className={picked === w ? 'pj-week on' : 'pj-week'} onClick={() => setPicked(w)} aria-pressed={picked === w}>
                        <span className="pj-week-name">{t.progWeekName(w, weekInfo(w, lang).name)}</span>
                        <span className="pj-squares" aria-hidden="true">
                          {list.map((s) => (
                            <i key={s.concept} className={`pj-sq l${s.level}`} />
                          ))}
                        </span>
                        <span className="pj-week-count">{met}/{list.length}</span>
                      </button>
                      {picked === w && (
                        <ul className="pj-names">
                          {list.map((s) => (
                            <li key={s.concept} className={s.level > 0 ? 'on' : ''}>
                              <i className={`pj-sq l${s.level}`} />
                              <span>{conceptName(s.concept, lang)}</span>
                              <em>{s.level > 0 ? '●'.repeat(s.level) + '○'.repeat(MAX_LEVEL - s.level) : t.progNotYet}</em>
                            </li>
                          ))}
                        </ul>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {tab === 'records' && (
            <div className="pj-records">
              <section className="pj-challenge" aria-label={t.progChallenge}>
                <span className="pj-label">{t.progChallenge}</span>
                {p.challenge ? (
                  <>
                    <div className="pj-tier">
                      <b>{t.progChallengeTiers[p.challenge.tier]}</b>
                      <span className="pj-pips" aria-hidden="true">
                        {t.progChallengeTiers.map((name, i) => (
                          <i key={name} className={i <= p.challenge!.tier ? 'on' : ''} />
                        ))}
                      </span>
                    </div>
                    {recent && <small>{t.progPlaysAs(t.progEntryNames[recent.entry], t.progPaceNames[recent.pace])}</small>}
                    <small>{t.progChallengeNote}</small>
                  </>
                ) : (
                  <small>{t.progNoChallenge}</small>
                )}
              </section>
              <ul className="pj-trophies">
                {trophy(t.progAvgTime, p.avgSecs !== null ? clockText(p.avgSecs) : '–', records.bestAverage !== null ? t.speedRecord(clockText(records.bestAverage)) : '')}
                {trophy(t.progFastest, records.fastestOrder !== null ? clockText(records.fastestOrder) : '–', t.progRecordTag, true)}
                {trophy(t.speedCase, records.fastestCase !== null ? clockText(records.fastestCase) : '–', t.progCasesVal(p.casesSolved, p.casesSkipped), true)}
              </ul>
              <p className="pj-hint">{t.progModesNote(GAME_DAYS, MASTER_STARS)}</p>
              <div className="pj-medal-rows">
                <div>
                  <span className="pj-label">{t.progHow}</span>
                  <ul className="pj-medals">{DIFFICULTIES.map((d) => medal(t.progEntryNames[d], p.entries[d]))}</ul>
                </div>
                <div>
                  <span className="pj-label">{t.progPace}</span>
                  <ul className="pj-medals">{PACES.map((x) => medal(t.progPaceNames[x], p.paces[x]))}</ul>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
