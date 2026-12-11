import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { UiText } from '../i18n';
import { ExploreConsole } from '../console/ExploreConsole';
import type { Table } from '../console/SchemaPanel';
import { getSchema, type CafeDatabase } from '../sql-core/db';
import type { Lang } from '../sql-core/feedback';
import type { Level } from '../sql-core/levels';
import { stationTables, tablesInQuery } from '../sql-core/stations';
import { isFreeMode, isWeekStart, weekOfDay } from '../sql-core/truck/weeks';
import { loadName, withName } from './playerName';
import { managerCaseFor, managerCaseIdFor, managerIntroFor } from '../sql-core/truck/manager';
import { OBJECT_STATION, objectForOrder, type TruckObjectId } from '../sql-core/truck/objects';
import { CLOSING, missOrder, moodFor, newDay, parseDayLog, saleSql, serveOrder, TIPS, type DayLog } from '../sql-core/truck/day';
import type { PlaceId } from '../sql-core/truck/places';
import { starsFor } from './rewards';
import { sound } from '../audio/sound';
import { inputFor, type Difficulty } from '../sql-core/truck/difficulty';
import { dayOrders, orderLevel, stageFor, type TruckOrder } from '../sql-core/truck/orders';
import { masteryFrom, nextDay, parsePastDays, practiceOrders } from '../sql-core/truck/repetition';
import type { FrontCustomer, TruckBridge } from '../game/truck/bridge';
import { ConsoleOverlay } from './ConsoleOverlay';
import { TalkBox } from './TalkBox';
import { loadPace, ordersPerDay } from './usePace';
import { HelpButton, LessonsButton } from './HelpContext';
import { saveCoach } from './coach';
import { clearHelpSeen } from './help';
import { getDayDatabase } from './database';

/**
 * A shift in the food truck (docs/GAME_DESIGN.md §4): the database, the customer at the window and
 * their order, and what using each object in the truck does:
 * - the object the order needs (tablet, fridge, recipe binders) opens the order's console;
 * - any other object with data opens a "look around" console on its own tables, ungraded;
 * - the back door has nothing yet (The Manager comes in 4.11).
 */
const DAY_KEY = 'query-truck.truck-day';
/** Every finished day, oldest first: their sales are replayed, and mastery is worked out from them. */
const PAST_KEY = 'query-truck.truck-past';

/** The keys the game saved under before it was called Query Truck. */
export function legacyKey(key: string): string {
  return key.replace(/^query-truck\./, 'sql-valley.');
}

function read(key: string): string | null {
  try {
    // Saves from before the rename are moved over once, so nobody loses their progress.
    const saved = localStorage.getItem(key);
    if (saved !== null) return saved;
    const old = localStorage.getItem(legacyKey(key));
    if (old !== null) {
      localStorage.setItem(key, old);
      localStorage.removeItem(legacyKey(key));
    }
    return old;
  } catch {
    return null;
  }
}

function write(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Private windows may refuse storage: progress just isn't kept after a reload.
  }
}

/**
 * A practice run (docs/GAME_DESIGN.md §5, the Days screen): an earlier day played again — the same
 * orders, or the same concepts with new cases — kept apart from the real progress. It never
 * becomes a past day and never changes mastery; leaving it goes back to today as it was.
 */
const PRACTICE_KEY = 'query-truck.practice';
export type PracticeMode = 'replay' | 'fresh';
export type Practice = { from: number; mode: PracticeMode; log: DayLog };

function parsePractice(raw: string | null): Practice | null {
  if (!raw) return null;
  try {
    const data = JSON.parse(raw) as Partial<Practice>;
    const log = parseDayLog(JSON.stringify(data.log));
    if (!log || typeof data.from !== 'number' || !Number.isInteger(data.from) || data.from < 1) return null;
    return { from: data.from, mode: data.mode === 'fresh' ? 'fresh' : 'replay', log };
  } catch {
    return null;
  }
}

/** The finished days and today (or the practice run being played). */
function loadProgress(): { past: DayLog[]; day: DayLog; today: DayLog; practice: Practice | null } {
  const past = parsePastDays(read(PAST_KEY));
  const saved = parseDayLog(read(DAY_KEY));
  const last = past[past.length - 1];
  const today = saved && (!last || saved.date > last.date) ? saved : nextDay(past, ordersPerDay());
  const practice = parsePractice(read(PRACTICE_KEY));
  if (practice && practice.from <= past.length + 1) {
    // Today is kept as it was (saved once more, in case it was new), and the practice is played.
    write(DAY_KEY, today);
    return { past, day: practice.log, today, practice };
  }
  return { past, day: today, today, practice: null };
}

const saveDay = (log: DayLog) => write(DAY_KEY, log);

/** True when this browser already has played days or served customers (a save from before the difficulty choice). */
export function hasPlayedBefore(): boolean {
  if (parsePastDays(read(PAST_KEY)).length > 0) return true;
  const saved = parseDayLog(read(DAY_KEY));
  return saved !== undefined && saved !== null && (saved.served.length > 0 || saved.missed.length > 0);
}

/**
 * Practise an earlier day (or today): `replay` brings back its very orders, `fresh` the same
 * concepts with other cases. Played on today's date, apart from the saved days.
 */
export function startPractice(past: readonly DayLog[], today: DayLog, from: number, mode: PracticeMode): void {
  const source = from <= past.length ? past[from - 1] : today;
  const orders = mode === 'replay' ? source.orders : practiceOrders(source.orders, `${from} ${Date.now()}`);
  write(PRACTICE_KEY, { from, mode, log: { ...newDay(today.date, orders), ...(source.place ? { place: source.place } : {}) } } satisfies Practice);
  skipTitleNextLoad();
  window.location.reload();
}

/** Stop practising: back to today, exactly as it was left. */
export function endPractice(): void {
  try {
    localStorage.removeItem(PRACTICE_KEY);
  } catch {
    // Nothing saved, nothing to remove.
  }
  skipTitleNextLoad();
  window.location.reload();
}

/** What the page is loading for (9.21), so the loading screen can show a cinematic instead of the truck. */
export const LOADING_KEY = 'query-truck.loading';
export type LoadingKind = { kind: 'park'; place: string } | { kind: 'morning' } | { kind: 'again' };
function markLoading(kind: LoadingKind): void {
  try {
    sessionStorage.setItem(LOADING_KEY, JSON.stringify(kind));
  } catch {
    // Without storage the page just loads without the cinematic.
  }
}
export function readLoading(): LoadingKind | null {
  try {
    const raw = sessionStorage.getItem(LOADING_KEY);
    sessionStorage.removeItem(LOADING_KEY);
    return raw ? (JSON.parse(raw) as LoadingKind) : null;
  } catch {
    return null;
  }
}

/** The map (9.6): park at the chosen place today. The page reloads so the world is built there. */
export function chooseParking(day: DayLog, place: PlaceId): void {
  saveDay({ ...day, place });
  markLoading({ kind: 'park', place });
  skipTitleNextLoad();
  window.location.reload();
}

/** Throw away today's progress and play the same day again (the page reloads to rebuild the data). */
export function restartDay(day: DayLog, firstDay = false): void {
  // The very first day started over teaches everything again (owner, 10 Dec 2026: no tutorial on the first console after a reset).
  if (firstDay) {
    clearHelpSeen();
    saveCoach([]);
  }
  saveDay(newDay(day.date, day.orders));
  markLoading({ kind: 'again' });
  skipTitleNextLoad();
  window.location.reload();
}

/** Close the books on today and open the next day, planned from everything practised so far. */
export function startNextDay(past: readonly DayLog[], day: DayLog): void {
  const done = [...past, day];
  write(PAST_KEY, done);
  saveDay(nextDay(done, ordersPerDay()));
  markLoading({ kind: 'morning' });
  skipTitleNextLoad();
  window.location.reload();
}

/** Developer panel: skip every day up to the first day of the next week (in free mode, five days). */
export function startNextWeek(past: readonly DayLog[], day: DayLog): void {
  let done = [...past, day];
  for (let i = 0; i < 5; i++) {
    const next = nextDay(done, ordersPerDay());
    if (isWeekStart(done.length + 1) || i === 4) {
      saveDay(next);
      break;
    }
    done = [...done, next];
  }
  write(PAST_KEY, done);
  skipTitleNextLoad();
  window.location.reload();
}

/** Developer panel: close the books on every day up to (not including) `target`, then open day `target`. */
export function skipToDay(past: readonly DayLog[], day: DayLog, target: number): void {
  let done = [...past, day];
  if (done.length + 1 >= target) return;
  while (done.length + 1 < target) done = [...done, nextDay(done, ordersPerDay())];
  write(PAST_KEY, done);
  saveDay(nextDay(done, ordersPerDay()));
  skipTitleNextLoad();
  window.location.reload();
}

/** Set before a reload into a new or restarted day: go straight back into the truck, no title. */
export const SKIP_TITLE_KEY = 'query-truck.skip-title';
export const skipTitleNextLoad = () => {
  try {
    sessionStorage.setItem(SKIP_TITLE_KEY, '1');
  } catch {
    // Without session storage the title screen just shows again.
  }
};

/**
 * @param menuOpen a menu (title, pause, guide) is open: time stops, like with a console.
 */
export function useTruckShift(bridge: TruckBridge, lang: Lang, t: UiText, menuOpen = false, difficulty: Difficulty = 'grow') {
  const [progressOnLoad] = useState(loadProgress);
  const past = progressOnLoad.past;
  const practice = progressOnLoad.practice;
  // A practice run is saved under its own key, never over today.
  const save = useCallback(
    (log: DayLog) => (practice ? write(PRACTICE_KEY, { ...practice, log } satisfies Practice) : saveDay(log)),
    [practice],
  );
  const [day, setDay] = useState<DayLog>(progressOnLoad.day);
  /** Park at a place today (9.22): saved and shown at once; the game builds the place in the same page, with no reload. */
  const setParking = useCallback(
    (place: PlaceId) =>
      setDay((d) => {
        const next = { ...d, place };
        save(next);
        return next;
      }),
    [save],
  );
  // The Manager's case follows the week (6.7): the day number is past days + 1 (a practice run keeps its own).
  const managerDayNumber = practice ? practice.from : past.length + 1;
  const { week: managerWeek, dayInWeek: weekDay } = weekOfDay(managerDayNumber);
  // Free mode (after week 6) never brings a big case again: only the daily pool.
  const managerDay = isFreeMode(managerDayNumber) ? undefined : weekDay;
  const [db, setDb] = useState<CafeDatabase | null>(null);
  const [dbError, setDbError] = useState<string | null>(null);
  const [schema, setSchema] = useState<Table[]>([]);
  const [front, setFront] = useState<FrontCustomer | null>(null);
  const [orderOpen, setOrderOpen] = useState(false);
  const [exploring, setExploring] = useState<TruckObjectId | null>(null);
  /** The table the look-around console starts on. */
  const [exploreTable, setExploreTable] = useState<string | undefined>(undefined);
  /** Set once the order's answer is right: how many wrong runs came before it (for stars). */
  const [solved, setSolved] = useState<{ mistakes: number } | null>(null);
  /** Patience left of the customer at the window (0–1), for their mood and tip. */
  const [patience, setPatience] = useState<{ orderId: string; left: number } | null>(null);
  /** The game says the day is over (closing time, or nobody left to come, and the line is empty). */
  /** The player pressed "go home" and closed early (9.6). */
  const [wentHome, setWentHome] = useState(false);
  /** The Manager: knocking on the back door, and their case once the door is opened. */
  const [knocking, setKnocking] = useState(false);
  const [managerLevel, setManagerLevel] = useState<Level | null>(null);
  const [managerOpen, setManagerOpen] = useState(false);
  /** Talking with the Manager at the door, before the case opens. */
  const [managerTalk, setManagerTalk] = useState(false);
  /** The first second of the Manager's scene, before the talk box shows: more presses of E in it do nothing. */
  const talkPending = useRef(false);
  /** The talk at the door has started for this case (the next press of E goes straight into the case). */
  const talked = useRef(false);
  const prefetching = useRef(false);
  const [managerSolved, setManagerSolved] = useState<{ wrong: number } | null>(null);
  const [managerHints, setManagerHints] = useState(0);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [toast, setToast] = useState<string | null>(null);

  // Load the database (with today's sales replayed) while the first customers walk up.
  // Only the day as it was on load is replayed; later sales are written as they happen.
  useEffect(() => {
    getDayDatabase([progressOnLoad.past, progressOnLoad.day].flat())
      .then(async (database) => {
        setSchema(await getSchema(database));
        setDb(database);
      })
      .catch((err) => setDbError(String(err)));
  }, [progressOnLoad]);
  // A fresh day is saved straight away, so a reload keeps its plan.
  useEffect(() => save(progressOnLoad.day), [progressOnLoad, save]);

  useEffect(() => bridge.on('front', setFront), [bridge]);

  /** Today's orders, in the order customers arrive (who they are, and what they ask). */
  const orders = useMemo(() => dayOrders(day.date, day.orders), [day.date, day.orders]);
  /** What the player had practised before today: a concept met for the first time opens its lesson. */
  const masteryBefore = useMemo(() => masteryFrom(past), [past]);
  const order = front ? orders.find((o) => o.id === front.orderId) : undefined;
  const newConcept = order ? masteryBefore[order.concept] === undefined : false;
  /** The better the concept is known (before today), the more of the query the player writes. */
  const stage = order ? stageFor(order.template, order.variant, masteryBefore[order.concept]?.level) : 'keyword';
  const level = useMemo(
    () =>
      order
        ? orderLevel(order, lang, stage, inputFor(order.template, order.variant, difficulty, masteryBefore[order.concept]?.level))
        : undefined,
    [order, lang, stage, difficulty, masteryBefore],
  );
  /** Where the current order is answered. */
  const orderObject = level ? objectForOrder(level.station, tablesInQuery(level.solution)) : null;

  // Each new order starts with a clean console.
  useEffect(() => {
    setSolved(null);
    setHintsUsed(0);
  }, [order?.id]);

  // The day as the game plays it: the clock, impatient customers, closing time. Saved as it goes.
  const updateDay = useCallback((change: (log: DayLog) => DayLog) => {
    setDay((prev) => {
      const next = change(prev);
      if (next !== prev) save(next);
      return next;
    });
  }, [save]);
  // The saved clock never goes back (only "start the day again" resets it, by replacing the log).
  useEffect(
    () => bridge.on('clock', (minutes) => updateDay((log) => (minutes > log.clock ? { ...log, clock: minutes } : log))),
    [bridge, updateDay],
  );
  useEffect(() => bridge.on('patience', setPatience), [bridge]);
  // Nobody else will come: say so, then close up with the same film as the lever (shutter, awning, the line goes), and only then the summary.
  useEffect(
    () =>
      bridge.on('closed', () => {
        setToast(t.dayDoneNotice);
        window.setTimeout(() => bridge.emit('closeUp', true), 3200);
      }),
    [bridge, t],
  );
  useEffect(() => bridge.on('knock', () => setKnocking(true)), [bridge]);
  useEffect(
    () =>
      bridge.on('gaveUp', (orderId) => {
        updateDay((log) => missOrder(log, orderId));
        setToast(t.gaveUp);
      }),
    [bridge, updateDay, t],
  );

  // A short message that fades on its own.
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // The player used something in the truck.
  useEffect(
    () =>
      bridge.on('use', (id) => {
        if (order && id === orderObject) setOrderOpen(true);
        else if (id === 'guide-book') {
          // The app opens the guide (TruckApp listens too).
        } else if (id === 'radio') {
          setToast(t.radioNow(sound.nextStation().name));
        } else if (OBJECT_STATION[id]) {
          setExploreTable(undefined);
          setExploring(id);
        }
        else if (id === 'manager' && knocking && db) {
          // Aiming and pressing E twice in the first second must not start a second scene, or skip the talk into the case.
          if (talkPending.current || managerTalk) return;
          // The door is the player's own (E on the door); talking to the Manager is his own scene (owner, 9 Dec 2026). Back to a case
          // already started: straight in. Otherwise: the view turns to him first, then he talks, while the case is worked out from the data as it is right now.
          if (managerLevel && talked.current) {
            setManagerOpen(true);
            return;
          }
          talkPending.current = true;
          talked.current = true;
          bridge.emit('managerFocus', true);
          window.setTimeout(() => {
            talkPending.current = false;
            setManagerTalk(true);
          }, 1100);
          // Normally the case is already worked out (prefetched while he knocked); only if not, do it now.
          if (!managerLevel) {
            managerCaseFor(db, day.date, lang, managerWeek, managerDay)
              .then(setManagerLevel)
              .catch((err) => {
                talkPending.current = false;
                talked.current = false;
                setManagerTalk(false);
                bridge.emit('managerFocus', false);
                setToast(String(err));
              });
          }
        } else if (id === 'manager' && knocking) {
          // The records are still loading (just after a reload): say so instead of ignoring the knock.
          setToast(t.stillLoading);
        } else if (id === 'manager') setToast(t.managerGone);
        else if (id !== 'back-door') setToast(day.manager ? t.managerGone : t.truckDoor);
      }),
    [bridge, order, orderObject, t, knocking, db, day.date, day.manager, lang, managerLevel, managerWeek, managerDay, managerTalk],
  );

  // The Manager's case is worked out from the data as soon as he knocks (while the player does something else), so the talk at the
  // door has nothing to wait for and the database never competes with the picture (owner, 10 Dec 2026: the first chat stuttered).
  useEffect(() => {
    if (!knocking || !db || managerLevel || prefetching.current || talked.current) return;
    prefetching.current = true;
    managerCaseFor(db, day.date, lang, managerWeek, managerDay)
      .then((level) => setManagerLevel((current) => current ?? level))
      .catch(() => undefined)
      .finally(() => {
        prefetching.current = false;
      });
  }, [knocking, db, managerLevel, day.date, lang, managerWeek, managerDay]);

  const closeManager = useCallback(() => {
    setManagerOpen(false);
    bridge.emit('managerFocus', false);
    if (!managerSolved) return;
    // Answered: the Manager leaves, and the day log keeps the stars.
    const stars = starsFor(managerHints, managerSolved.wrong);
    updateDay((log) => ({ ...log, manager: { stars, secs: secsOf(caseClock.current) } }));
    caseClock.current = { total: 0, since: 0 };
    setKnocking(false);
    setManagerLevel(null);
    talked.current = false;
    setManagerSolved(null);
    setManagerHints(0);
    bridge.emit('managerDone', true);
    setToast(t.managerLeft);
  }, [bridge, managerSolved, managerHints, updateDay, t]);

  /** Send the Manager away for today without answering: no stars, no reward, and he does not knock again. */
  const skipManager = useCallback(() => {
    setManagerOpen(false);
    bridge.emit('managerFocus', false);
    setKnocking(false);
    setManagerLevel(null);
    talked.current = false;
    setManagerSolved(null);
    setManagerHints(0);
    bridge.emit('managerDone', true);
    // Sent away: the case is lost, and that costs coins and XP (shop.ts, xp.ts).
    updateDay((log) => (log.manager ? log : { ...log, manager: { stars: 0 } }));
    setToast(t.managerSkipped);
  }, [bridge, t, updateDay]);

  // Still knocking when the day ends: left unanswered, it counts as sent away.
  const dayEnded = wentHome;
  useEffect(() => {
    if (dayEnded && knocking && !day.manager) {
      updateDay((log) => (log.manager ? log : { ...log, manager: { stars: 0 } }));
      setKnocking(false);
    }
  }, [dayEnded, knocking, day.manager, updateDay]);

  // How long the player spends in an order's console and in the Manager's case (shown on the summary, kept for records): the time
  // with the console open, added up over every visit.
  const orderClock = useRef({ id: '', total: 0, since: 0 });
  const caseClock = useRef({ total: 0, since: 0 });
  const secsOf = (c: { total: number; since: number }) => Math.max(1, Math.round((c.total + (c.since ? Date.now() - c.since : 0)) / 1000));
  useEffect(() => {
    const c = orderClock.current;
    if (orderOpen && order) {
      if (c.id !== order.id) Object.assign(c, { id: order.id, total: 0 });
      c.since = Date.now();
    } else if (c.since) {
      c.total += Date.now() - c.since;
      c.since = 0;
    }
  }, [orderOpen, order?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const c = caseClock.current;
    if (managerOpen) c.since = Date.now();
    else if (c.since) {
      c.total += Date.now() - c.since;
      c.since = 0;
    }
  }, [managerOpen]);

  // Time stops while a console is open.
  const open = orderOpen || exploring !== null || managerOpen || managerTalk;
  // The day summary is a screen to click and press keys on: the game stands still behind it and lets the mouse go, and a key
  // press must not grab the mouse back (owner, 9 Dec 2026: the cursor was missing until Esc).
  const summaryShown = wentHome;
  useEffect(() => bridge.emit('pause', open || menuOpen || summaryShown), [bridge, open, menuOpen, summaryShown]);

  const closeOrder = useCallback(() => {
    setOrderOpen(false);
    if (!solved || !order) return;
    // A solved order is handed over: it becomes sales rows, the day log is saved, and the
    // customer leaves so the next one steps up.
    const left = patience?.orderId === order.id ? patience.left : 1;
    const served = {
      orderId: order.id,
      at: Math.floor(day.clock),
      tip: TIPS[moodFor(left)],
      stars: starsFor(hintsUsed, solved.mistakes),
      secs: secsOf(orderClock.current),
      left: Math.round(left * 100) / 100,
    };
    updateDay((log) => serveOrder(log, served));
    db?.write(saleSql(order, day.date, served.at)).catch((err) => setToast(String(err)));
    bridge.emit('serve', true);
  }, [bridge, solved, order, day, db, patience, hintsUsed, updateDay]);

  /** Developer mode: hand over the current order at once, as if it were answered with ⭐⭐⭐. */
  const devServe = useCallback(() => {
    if (!order) return;
    const served = { orderId: order.id, at: Math.floor(day.clock), tip: TIPS.happy, stars: 3 };
    setOrderOpen(false);
    updateDay((log) => serveOrder(log, served));
    db?.write(saleSql(order, day.date, served.at)).catch((err) => setToast(String(err)));
    bridge.emit('serve', true);
  }, [bridge, order, day, db, updateDay]);

  /** Close for today (9.6): customers still to come count as missed, and the summary follows. */
  const goHome = useCallback(() => {
    updateDay((log) => {
      let next = log;
      for (const id of log.orders) next = missOrder(next, id);
      return { ...next, clock: Math.max(next.clock, CLOSING), entry: difficulty, pace: loadPace() };
    });
    setWentHome(true);
  }, [updateDay, difficulty]);

  const closeExplore = useCallback(() => setExploring(null), []);

  // Esc closes the look-around console (the order console handles its own).
  useEffect(() => {
    if (!exploring) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !event.defaultPrevented) closeExplore();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [exploring, closeExplore]);

  const orderConsole =
    order && level && orderObject ? (
      // Kept mounted while the same customer orders, so a half-written query survives closing.
      <ConsoleOverlay
        key={`order-${order.id}-${difficulty}`}
        stationName={t.truckOrderTitle(t.truckThings[orderObject])}
        level={level}
        db={db}
        dbError={dbError}
        schema={stationTables(level.station, schema)}
        lang={lang}
        t={t}
        visible={orderOpen}
        hintsUsed={hintsUsed}
        onRevealHint={() => setHintsUsed((n) => n + 1)}
        onCorrect={(mistakes) => setSolved({ mistakes })}
        reward={null}
        solvedMessage={t.truckServed}
        doneLabel={t.truckServe}
        onClose={closeOrder}
        lessonOpen={newConcept}
        lessonConcept={order.concept}
        orderNo={{ n: day.orders.indexOf(order.id) + 1, total: day.orders.length }}
        note={difficulty !== 'grow' || stage === 'keyword' ? undefined : t.inputStageNote[stage]}
      />
    ) : null;

  const managerConsole =
    managerLevel ? (
      // Kept mounted while the Manager waits, so pinned results survive closing the door.
      <ConsoleOverlay
        key="manager"
        stationName={t.managerTitle}
        level={managerLevel}
        db={db}
        dbError={dbError}
        schema={stationTables('back-office', schema)}
        lang={lang}
        t={t}
        visible={managerOpen}
        hintsUsed={managerHints}
        onRevealHint={() => setManagerHints((n) => n + 1)}
        onCorrect={(wrong) => setManagerSolved({ wrong })}
        reward={null}
        solvedMessage={managerLevel.success}
        doneLabel={t.managerHandOver}
        onClose={closeManager}
        onSkipCase={skipManager}
        difficulty={difficulty}
        speech={{ speaker: t.managerName, lines: managerLevel.dialogue.slice(-1) }}
      />
    ) : null;

  const exploreStation = exploring ? OBJECT_STATION[exploring] : null;
  const exploreConsole =
    exploring && exploreStation ? (
      <div className="console-overlay">
        <section className="console-panel" role="dialog" aria-label={t.truckExplore(t.truckThings[exploring])}>
          <header className="console-panel-header">
            <h2 className="console-panel-title">{t.truckExplore(t.truckThings[exploring])}</h2>
            <LessonsButton concept={order?.concept} />
            <HelpButton topic="explore" />
            <button className="close-button" onClick={closeExplore} aria-label={t.dialogueClose}>
              ✕
            </button>
          </header>
          <p className="explore-hint">
            {t.truckExploreHint}
            {order && orderObject && orderObject !== exploring && (
              <strong> {t.truckOrderElsewhere(t.truckWhere[orderObject])}</strong>
            )}
          </p>
          {db ? (
            <ExploreConsole
              key={`${exploring}-${exploreTable ?? ''}`}
              table={exploreTable}
              db={db}
              station={exploreStation}
              schema={stationTables(exploreStation, schema)}
              lang={lang}
              t={t}
            />
          ) : (
            <div className="db-loading" role="status">
              <div className="loading-bar" aria-hidden="true" />
              <p className="loading">{dbError ? `${t.loadError} ${dbError}` : t.loading}</p>
            </div>
          )}
        </section>
      </div>
    ) : null;

  const toastView = toast ? (
    <div className="truck-toast" role="status">
      {toast}
    </div>
  ) : null;

  return {
    setParking,
    front,
    order: order as TruckOrder | undefined,
    /** Where to answer the current order, as a phrase ("at the fridge"). */
    answerWhere: orderObject ? t.truckWhere[orderObject] : null,
    /** The truck object where the current order is answered (the hint outlines it). */
    answerObject: orderObject,
    /** The tables the current order needs (starred in the database). */
    orderTables: level ? tablesInQuery(level.solution) : [],
    db,
    dbError,
    /** Today so far: the date, and the orders served (each one is in `sales`). */
    day,
    /** Today's customers, in the order they arrive. */
    orders,
    /** The days played before today. */
    past,
    /** The practice run being played (null: the real day). */
    practice,
    /** Today as saved (the real day, also while a practice run is played). */
    today: progressOnLoad.today,
    /** Every order of the day has been served. */
    dayDone: wentHome,
    /** The player closed early with "go home": the summary shows even with a customer at the window. */
    wentHome,
    goHome,
    /** The Manager is knocking and has not been answered yet. */
    knocking,
    /** The mood of the customer at the window (null when nobody is there). */
    mood: front && patience?.orderId === front.orderId ? moodFor(patience.left) : null,
    patienceLeft: front && patience?.orderId === front.orderId ? patience.left : null,
    consoleOpen: open,
    /** Which console is open (for the help card): a customer's order, a look-around, the Manager's case or his talk. */
    consoleKind: (orderOpen ? 'order' : managerOpen ? 'manager' : managerTalk ? 'talk' : exploring !== null ? 'explore' : null) as 'order' | 'manager' | 'talk' | 'explore' | null,
    /** Developer mode: serve the current order without SQL. */
    devServe,
    overlays: (
      <>
        {orderConsole}
        {managerTalk && (
          <TalkBox
            speaker={t.managerName}
            {...talkScript(managerIntroFor(lang, managerCaseIdFor(managerWeek, day.date, managerDay)), loadName(), bridge.last('outside') === true ? t.managerOutside : null)}
            onDone={() => {
              setManagerTalk(false);
              setManagerOpen(true);
            }}
            onClose={() => {
              setManagerTalk(false);
              bridge.emit('managerFocus', false);
            }}
            onSkipCase={() => {
              setManagerTalk(false);
              skipManager();
            }}
            t={t}
          />
        )}
        {managerConsole}
        {exploreConsole}
        {toastView}
      </>
    ),
  };
}

const talkScript = (intro: ReturnType<typeof managerIntroFor>, name: string, outsideLine: string | null) => ({
  // If the player is outside he is surprised first (natural: he came to the door expecting someone inside).
  lines: [...(outsideLine ? [outsideLine] : []), ...intro.lines.map((l) => withName(l, name))],
  replies: intro.replies.map((r) => ({ ...r, answer: withName(r.answer, name) })),
  openLabel: intro.open,
});

