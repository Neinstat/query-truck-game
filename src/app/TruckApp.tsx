import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ui, useLang, type UiText } from '../i18n';
import { orderLine } from '../sql-core/truck/orders';
import { TruckBridge } from '../game/truck/bridge';
import { placeOnScreen } from './overlayLayout';
import { loadBonus, saveBonus } from './devBonus';
import { mouseLossMeansPause } from './pauseRules';
import { Coach } from './Coach';
import { DatabaseBrowser } from './DatabaseBrowser';
import { HintGuide } from './HintGuide';
import { PixelIcon } from './pixel/icons';
import { RewardPop } from './RewardPop';
import { servedReward } from './objectives';
import { coachStep, loadCoach, saveCoach, stepsDone, type CoachStepId } from './coach';
import { onboardingPending, setOnboardingPending, startAction } from './onboarding';
import { endPractice, restartDay, skipToDay, SKIP_TITLE_KEY, startNextDay, startNextWeek, startPractice, useTruckShift, readLoading } from './useTruckShift';
import { DaysScreen } from './DaysScreen';
import { Guide, LoadingScreen, PauseMenu, TitleScreen, TruckTour } from './Menus';
import { guideFor } from './guide';
import { DaySummary } from './DaySummary';
import { LessonsScreen } from './LessonsScreen';
import type { ConceptId } from '../sql-core/truck/concepts';
import { useOverlayKeys } from './keyNav';
import { WeekCard } from './WeekCard';
import { DifficultyPicker, PacePicker, StartFlow } from './StartFlow';
import { ProgressScreen } from './ProgressScreen';
import { loadPace, usePace } from './usePace';
import { useDifficulty } from './useDifficulty';
import { useSound } from './useSound';
import { DevPanel, devAllowed } from './DevPanel';
import { PLACES, placeForDay, type PlaceId } from '../sql-core/truck/places';
import { needsMap } from '../sql-core/truck/map';
import { MapScreen } from './MapScreen';
import { HomeTrip } from './HomeTrip';
import { TravelLoading } from './TravelLoading';
import { CLOSING, formatClock, OPENING } from '../sql-core/truck/day';
import { XpCounter } from './XpCounter';
import { ShopScreen } from './ShopScreen';
import { useShop } from './useShop';
import { bonusCoins, dayBonuses, dayCoins, itemName, nextGoal, shopItem, totalCoins } from '../sql-core/truck/shop';
import { totalXp, dayXp, levelFor } from '../sql-core/truck/xp';
import { cash } from '../sql-core/truck/money';
import { coinsForOrder } from '../sql-core/truck/shop';
import { sound } from '../audio/sound';
import { isFreeMode, isWeekStart, weekOfDay } from '../sql-core/truck/weeks';
import {  } from './useTruckShift';
import { saveName } from './playerName';
import { TouchControls, TouchLayoutEditor } from './TouchControls';
import { AboutScreen, isTouchOnly, PhoneNotice, SettingsScreen } from './InfoScreens';
import { BadgesScreen } from './BadgesScreen';
import { HelpTour } from './HelpTour';
import { HelpContext } from './HelpContext';
import { AUTO_HELP, helpSeen, markHelpSeen, type HelpTopic } from './help';
import { useEggs, useEggToast } from './eggs';
import { eggText, eggTitle } from '../sql-core/truck/eggs';
import { ANALYSIS_DAY, newBadges } from '../sql-core/truck/badges';

/** After "next day" or "play again" the page reloads straight into the truck (no title). */
/** Where the truck parks today; `?place=harbour` in the address picks a place (for testing). */
function todaysPlace(dayNumber: number, chosen?: PlaceId) {
  const asked = new URLSearchParams(window.location.search).get('place');
  return PLACES.find((p) => p.id === asked) ?? PLACES.find((p) => p.id === chosen) ?? placeForDay(dayNumber);
}

function skipTitleOnce(): boolean {
  try {
    const skip = sessionStorage.getItem(SKIP_TITLE_KEY) === '1';
    sessionStorage.removeItem(SKIP_TITLE_KEY);
    return skip;
  } catch {
    return false;
  }
}

type Screen = 'title' | 'playing' | 'paused';

/** Query Truck: the food truck, first person in 3D (GAME_DESIGN.md §7). */
export function TruckApp() {
  const [lang, setLang] = useLang();
  const t = ui[lang];
  const bridge = useMemo(() => new TruckBridge(), []);
  const parentRef = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [locked, setLocked] = useState(false);
  const [aimed, setAimed] = useState<string | null>(null);
  const [anchor, setAnchor] = useState<{ x: number; y: number } | null>(null);
  // The 3D view's size in pixels, to keep the bubble on screen.
  const [view, setView] = useState({ width: 0, height: 0 });
  useEffect(() => {
    const el = parentRef.current;
    if (!el) return;
    const measure = () => setView({ width: el.clientWidth, height: el.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const [screen, setScreen] = useState<Screen>(() => (skipTitleOnce() ? 'playing' : 'title'));
  /** The drive to a place chosen on the map (9.22): a short pixel cinematic over the swap, with no reload. */
  const [travel, setTravel] = useState<string | null>(null);
  /** What this page load is for (a new day, a new place): the loading screen shows a cinematic for it. */
  const [loadingKind] = useState(readLoading);
  const [guideOpen, setGuideOpen] = useState(false);
  /** The Days screen (from the pause menu): every day so far, and practice runs. */
  const [daysOpen, setDaysOpen] = useState(false);
  /** The truck tour: which stop the camera is at (null: no tour). */
  const [tourStep, setTourStep] = useState<number | null>(null);
  /** A new player's guide and tour (9.2): they cannot be closed early, and the first day starts after them. */
  const [onboarding, setOnboarding] = useState(false);
  /** The first-day coach (9.3): the hints already seen (null: the coach is off). */
  const [coachSeen, setCoachSeen] = useState<CoachStepId[] | null>(loadCoach);
  /** Pictures of the truck's objects for the guide, taken in the game when the guide opens. */
  const [pictures, setPictures] = useState<Record<string, string>>({});
  // Time stops in the truck while a menu is open, and until the records are open.
  const [dataReady, setDataReady] = useState(false);
  /** The developer panel (T): the game keeps running, with the mouse free for the panel. */
  const [devOpen, setDevOpen] = useState(false);
  const canDev = useMemo(() => devAllowed(), []);
  /** The week card of a new week's first morning: shown once, time stands still while it is up. */
  const [weekCardOpen, setWeekCardOpen] = useState(false);
  /** The morning map (9.6): where to park today. */
  const [mapOpen, setMapOpen] = useState(false);
  const mapChecked = useRef(false);
  /** Asking whether to close early ("go home"). */
  const [homeAsk, setHomeAsk] = useState(false);
  /** The trip home and to bed at the end of a day (9.17), before the next day loads. */
  const [tripOpen, setTripOpen] = useState(false);
  const weekCardChecked = useRef(false);
  const [difficulty, chooseDifficulty] = useDifficulty();
  /** A new player's backstory and difficulty choice (before the first day), and the picker in the pause menu. */
  const [introOpen, setIntroOpen] = useState(false);
  const [difficultyOpen, setDifficultyOpen] = useState(false);
  const [progressOpen, setProgressOpen] = useState(false);
  const [pace, choosePace] = usePace();
  const [paceOpen, setPaceOpen] = useState(false);
  const [shopOpen, setShopOpen] = useState(false);
  /** The help card on screen (help.ts): opens by itself the first time a feature is used, and on H. */
  const [helpTopic, setHelpTopic] = useState<HelpTopic | null>(null);
  /** The lessons window (LessonsScreen): open from the pause menu or a console, on a lesson or on the newest one. */
  const [lessonsFor, setLessonsFor] = useState<{ focus?: string; recommended?: string[] } | null>(null);
  const [badgesOpen, setBadgesOpen] = useState(false);
  /** The database screen (B, or the computer on the front counter). */
  const [dbMenuOpen, setDbMenuOpen] = useState(false);
  /** The table the database opens on (when opened from an object), if any. */
  const [dbStart, setDbStart] = useState<string | undefined>(undefined);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const touchMode = useMemo(isTouchOnly, []);
  const [phoneNotice, setPhoneNotice] = useState(touchMode);
  /** Phones: goals and tips sit behind a "!" button instead of covering the view. */
  const [infoOpen, setInfoOpen] = useState(false);
  const [layoutEditor, setLayoutEditor] = useState(false);
  useEffect(() => {
    document.body.classList.toggle('touch-ui', touchMode);
    return () => document.body.classList.remove('touch-ui');
  }, [touchMode]);
  useEffect(() => bridge.emit('touch', touchMode), [bridge, touchMode, ready]);
  const eggs = useEggs();
  const [eggToast, closeEggToast] = useEggToast();
  const menuOpen = introOpen || progressOpen || difficultyOpen || paceOpen || shopOpen || badgesOpen || dbMenuOpen || settingsOpen || aboutOpen || phoneNotice || screen !== 'playing' || guideOpen || daysOpen || tourStep !== null || !ready || !dataReady || weekCardOpen || mapOpen || homeAsk || helpTopic !== null || lessonsFor !== null;
  const { setParking, front, order, answerWhere, answerObject, orderTables, db, dbError, day, orders, past, practice, today, dayDone, wentHome, goHome, knocking, mood, patienceLeft, consoleOpen, consoleKind, overlays, devServe } =
    useTruckShift(bridge, lang, t, menuOpen, difficulty ?? 'grow');
  /** The day number shown: today's, or the day a practice run comes from. */
  const dayNumber = practice ? practice.from : past.length + 1;
  const { week, dayInWeek } = weekOfDay(dayNumber);
  const goToPlace = (id: PlaceId) => {
    setTravel(id);
    window.setTimeout(() => {
      setParking(id);
      bridge.emit('place', id);
    }, 450);
    window.setTimeout(() => {
      setMapOpen(false);
      setTravel(null);
      bridge.emit('lock', true);
    }, 2300);
  };
  // XP: the stars of all finished days plus today's; a practice run pays nothing (7.1).
  const [bonus, setBonus] = useState(loadBonus);
  const xp = totalXp(past) + (practice ? 0 : dayXp(day)) + bonus.xp;
  // Coins: like XP, worked out from the days (practice pays nothing); the shop's purchases are saved.
  const earned = totalCoins(past) + (practice ? 0 : dayCoins(day) + bonusCoins(past, day)) + bonus.coins;
  // A new thing in the shop is on the truck at once: rebuild it in the game, play the till bell, say what is new.
  const [newItem, setNewItem] = useState<ReturnType<typeof shopItem> | null>(null);
  const onShopChange = useCallback(
    (look: Parameters<typeof bridge.emit<'look'>>[1], what: 'buy' | 'equip' | 'all', id?: string) => {
      bridge.emit('look', look);
      sound.play(what === 'buy' ? 'buy' : what === 'all' ? 'cheat' : 'equip');
      if (what === 'buy' && id) setNewItem(shopItem(id) ?? null);
    },
    [bridge],
  );
  const { shop, balance, look, purchase, putOn, ownAll } = useShop(earned, onShopChange);
  useEffect(() => {
    if (!newItem) return;
    const timer = window.setTimeout(() => setNewItem(null), 5000);
    return () => window.clearTimeout(timer);
  }, [newItem]);
  /** Developer gifts of coins and XP: kept apart, and shown at once. */
  const lastCheat = useRef(0);
  const giveBonus = (b: { xp: number; coins: number }) => {
    saveBonus(b);
    setBonus(b);
    // Clicking again and again must not stack sounds (each one is five tones) nor flying stars (the counters settle at once while the panel is open).
    const now = performance.now();
    if (now - lastCheat.current > 250) sound.play('cheat');
    lastCheat.current = now;
  };
  // The next upgrade to save for, as a line of words (9.19): shown on the summary, while sleeping and on the morning map.
  const goal = nextGoal(shop, balance);
  const goalText = goal ? (goal.missing === 0 ? t.goalReady(itemName(goal.item, lang)) : t.goalMissing(itemName(goal.item, lang), goal.missing)) : null;
  const free = isFreeMode(dayNumber);
  const freeDay = dayNumber - 30;
  // A new week's first morning, before anything has happened: show the week card (not on reloads
  // later in the day, and not in practice runs).
  useEffect(() => {
    if (weekCardChecked.current) return;
    // From week 2 the map opens first: wait until a place is chosen, then show the card
    // (it used to be skipped for good, so only week 1 ever showed it).
    if (!practice && needsMap(dayNumber, day, OPENING)) return;
    weekCardChecked.current = true;
    if (!practice && isWeekStart(dayNumber) && day.clock <= OPENING && day.served.length === 0 && day.missed.length === 0) {
      setWeekCardOpen(true);
    }
  }, [practice, dayNumber, day]);
  useEffect(() => setDataReady(db !== null), [db]);
  // The orders served before this page load: the game skips those customers.
  /** Closing time, or the day ended early because nobody else is coming. */
  const shut = day.clock >= CLOSING || dayDone;
  // While the day summary is on screen, take the map's pictures ahead of time (the city and every place), so the map opens at once.
  useEffect(() => {
    if (!dayDone) return;
    const timer = window.setTimeout(() => {
      import('../game/truck/cityMap').then(({ renderCityMap }) => renderCityMap());
      import('../game/truck/placePhotos').then(({ preparePlacePhotos }) => preparePlacePhotos());
    }, 600);
    return () => window.clearTimeout(timer);
  }, [dayDone]);
  const startOnLoad = useRef({
    orders: orders.map((o) => ({ id: o.id, look: o.look })),
    handled: [...day.served.map((s) => s.orderId), ...day.missed],
    clock: day.clock,
    // Practice runs are for the customers' orders: the Manager doesn't come.
    managerDone: day.manager !== null || practice !== null,
    // A different place each day (sql-core/truck/places.ts); a practice is where that day was.
    place: todaysPlace(dayNumber, day.place).id,
    // `?rain` in the address: rain today whatever the weather (for testing).
    forceRain: new URLSearchParams(window.location.search).has('rain'),
    // What the upgrades bought in the shop make the truck look like (7.2).
    look,
    pace: loadPace(),
  });
  const place = todaysPlace(dayNumber, day.place);
  // A fresh morning from day 2: the map opens first (once the records are loaded, in the truck).
  useEffect(() => {
    if (mapChecked.current || screen !== 'playing' || !ready || !dataReady) return;
    mapChecked.current = true;
    if (!practice && needsMap(dayNumber, day, OPENING)) setMapOpen(true);
  }, [screen, ready, dataReady, practice, dayNumber, day]);
  useEffect(() => sound.setPlace(place.id), [place.id]);
  // A customer's patience runs low: a short warning sound (9.4).
  const wasAnnoyed = useRef(false);
  useEffect(() => {
    if (mood === 'annoyed' && !wasAnnoyed.current && !menuOpen) sound.play('angry');
    wasAnnoyed.current = mood === 'annoyed';
  }, [mood, menuOpen]);
  const coachState = { front: front !== null, consoleOpen, served: day.served.length };
  const coachDone = coachSeen === null || practice ? [] : stepsDone(coachState);
  useEffect(() => {
    if (coachSeen === null || practice) return;
    const next = [...new Set([...coachSeen, ...coachDone])];
    if (next.length === coachSeen.length) return;
    setCoachSeen(next);
    saveCoach(next);
  });
  /** The hints (the coach cards and the white outlines): on by default, switched off with the lightbulb (3 Dec 2026). */
  const [hintsOn, setHintsOn] = useState(() => {
    try {
      return localStorage.getItem('qt-hints') !== 'off';
    } catch {
      return true;
    }
  });
  const toggleHints = () =>
    setHintsOn((on) => {
      try {
        localStorage.setItem('qt-hints', on ? 'off' : 'on');
      } catch {
        /* no storage: the choice lasts until the page closes */
      }
      return !on;
    });
  const coachNow = !hintsOn || coachSeen === null || practice || menuOpen ? null : coachStep(coachState, coachSeen);
  // What to outline: the Manager's door when he knocks, otherwise the customer at the window and where to answer them.
  const hintTargets = useMemo(() => {
    if (!hintsOn || menuOpen || consoleOpen || dayDone || screen !== 'playing') return null;
    // The Manager can wait: with a customer at the window both are shown, the customer's answer first.
    if (knocking) return front ? (answerObject ? (['customer', answerObject, 'back-door'] as const).slice() : (['customer', 'back-door'] as const).slice()) : ['back-door' as const];
    if (front) return answerObject ? (['customer', answerObject] as const).slice() : ['customer' as const];
    return null;
  }, [hintsOn, menuOpen, consoleOpen, dayDone, screen, knocking, front, answerObject]);
  useEffect(() => {
    bridge.emit('hint', hintTargets ? [...hintTargets] : null);
  }, [bridge, hintTargets]);
  // The rewards card goes away by themselves: they never take the mouse, so there is no button.
  useEffect(() => {
    if (coachNow !== 'rewards' || coachSeen === null) return;
    const step = coachNow;
    const timer = window.setTimeout(() => {
      const next = [...coachSeen, step];
      setCoachSeen(next);
      saveCoach(next);
    }, 10000);
    return () => window.clearTimeout(timer);
  }, [coachNow, coachSeen]);
  /** How hard it rains (0–1), for the clock card's icon. */
  const [rain, setRain] = useState(0);
  useEffect(() => bridge.on('weather', setRain), [bridge]);
  /** Looking at the wall clock: a pop-up with the time. */
  const [lookClock, setLookClock] = useState(false);
  useEffect(() => bridge.on('lookClock', setLookClock), [bridge]);
  // The title screen shows the truck from outside.
  useEffect(() => bridge.emit('showcase', screen === 'title'), [bridge, screen, ready]);
  // Arrows and W A S D pick a button in any window over the game (not in a console, which has its own keys).
  useOverlayKeys(menuOpen && !consoleOpen);
  useSound(bridge, { knocking, consoleOpen, dayDone, paused: menuOpen });

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  useEffect(() => bridge.on('locked', setLocked), [bridge]);
  // The window shutter: down at the start of a day (owner, 9 Dec 2026), and the lever asks before it closes the shop early.
  // The lever asks first; once the game has finished closing up (shutter, awning, the line gone) the day's summary follows.
  useEffect(() => bridge.on('closeShopDone', () => goHome()), [bridge, goHome]);
  const [packing, setPacking] = useState(false);
  useEffect(() => bridge.on('packing', setPacking), [bridge]);
  useEffect(
    () =>
      bridge.on('closeShopAsk', () => setHomeAsk(true)),
    [bridge],
  );
  useEffect(() => bridge.on('hover', setAimed), [bridge]);
  useEffect(() => bridge.on('anchor', setAnchor), [bridge]);
  // A console, the shop, the database, the days or the badges cover the whole view (the world behind is hardly seen). The Manager's
  // talk does not: the world is the picture there, so it must keep drawing at full speed (owner, 10 Dec 2026: 10 fps at the first chat).
  const covered = (consoleOpen && consoleKind !== 'talk') || shopOpen || dbMenuOpen || daysOpen || badgesOpen;
  useEffect(() => bridge.emit('cover', covered), [bridge, covered]);
  useEffect(() => bridge.emit('pace', pace ?? 'normal'), [bridge, pace]);

  // Into the truck (from the title, the pause menu or the guide): capture the mouse again.
  /** Close a menu opened from an object in the truck and go back to looking around. */
  const closeToTruck = (close: () => void) => {
    close();
    if (screen === 'playing') bridge.emit('lock', true);
  };
  /** What the help card would be about right now (null: nothing worth explaining on this screen). */
  const contextTopic = (): HelpTopic | null => {
    if (shopOpen) return 'shop';
    if (dbMenuOpen) return 'database';
    if (daysOpen) return 'days';
    if (badgesOpen) return 'badges';
    if (mapOpen) return 'map';
    if (consoleKind === 'order') return 'order';
    if (consoleKind === 'explore') return 'explore';
    if (consoleKind === 'manager' || consoleKind === 'talk') return 'manager';
    return null; // the plain truck has no help of its own: H only works inside a feature
  };
  const openHelp = (topic: HelpTopic) => {
    if (document.pointerLockElement) document.exitPointerLock();
    setHelpTopic(topic);
  };
  const closeHelp = () => setHelpTopic(null);
  // A new feature explains itself the first time it opens.
  const topicNow = contextTopic();
  const autoTopic = consoleKind === 'talk' ? null : topicNow;
  useEffect(() => {
    if (!autoTopic || !AUTO_HELP.includes(autoTopic) || helpTopic !== null || tourStep !== null) return;
    if (helpSeen().includes(autoTopic)) return;
    markHelpSeen(autoTopic);
    openHelp(autoTopic);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoTopic]);
  const play = () => {
    setScreen('playing');
    bridge.emit('lock', true);
  };
  // The truck tour follows the guide's truck page, one object per stop.
  const tourItems = useMemo(
    () => (guideFor(lang).find((p) => p.id === 'truck')?.items ?? []).filter((i) => i.object),
    [lang],
  );
  useEffect(() => {
    bridge.emit('tour', tourStep === null ? null : (tourItems[tourStep]?.object ?? null));
  }, [bridge, tourStep, tourItems, ready]);
  const startTour = () => {
    setGuideOpen(false);
    setTourStep(0);
  };
  const endTour = () => {
    setTourStep(null);
    if (onboarding) {
      // The first guide and tour are done: into the first day.
      setOnboarding(false);
      setOnboardingPending(false);
      saveCoach([]);
      setCoachSeen([]);
      play();
      return;
    }
    if (screen === 'playing') bridge.emit('lock', true);
  };
  /** The required guide, then the required tour (a new player's first start). */
  const beginOnboarding = () => {
    setOnboarding(true);
    setGuideOpen(true);
  };
  // Fresh pictures each time the guide opens (the sky changes over the day).
  useEffect(() => bridge.on('snapshots', setPictures), [bridge]);
  useEffect(() => {
    if (guideOpen && ready) bridge.emit('snapshotRequest', true);
  }, [bridge, guideOpen, ready]);
  // When the browser refuses to capture the mouse (after Esc, which never counts as a click),
  // the game keeps looking around with the free mouse, cursor hidden, and captures it again on
  // the next key or click (TruckGame), so closing anything goes straight back to first person.
  // The guide book on the back counter opens the guide.
  useEffect(() => bridge.on('use', (id) => id === 'guide-book' && setGuideOpen(true)), [bridge]);
  // The phone (shop), the wall calendar (days) and the pinboard (badges): menus that used to sit
  // in the pause menu now live on objects in the truck.
  useEffect(
    () =>
      bridge.on('use', (id) => {
        if (id === 'phone') setShopOpen(true);
        else if (id === 'calendar') setDaysOpen(true);
        else if (id === 'badge-board') setBadgesOpen(true);
        else if (id === 'database') setDbMenuOpen(true);
      }),
    [bridge],
  );
  // Esc frees the mouse (the browser does that itself): that opens the pause menu, unless a
  // console or the guide took the mouse.
  const wasLocked = useRef(false);
  useEffect(() => {
    // The phone (shop), calendar (days) and pinboard (badges) free the mouse too: that is not Esc.
    const objectMenuOpen = shopOpen || daysOpen || badgesOpen || dbMenuOpen || helpTopic !== null || homeAsk;
    if (mouseLossMeansPause({ wasLocked: wasLocked.current, locked, playing: screen === 'playing', consoleOpen, guideOpen, dayDone, devOpen, objectMenuOpen })) {
      setScreen('paused');
    }
    wasLocked.current = locked;
  }, [locked, screen, consoleOpen, guideOpen, dayDone, devOpen, shopOpen, daysOpen, badgesOpen, dbMenuOpen, helpTopic]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // In the pause menu, Enter or Esc carries on (after Esc the browser wants one click before
      // the mouse looks around again: the "click to look around" chip says so).
      // The Days screen sits over the pause menu: Esc closes it first.
      if (e.key === 'Escape' && daysOpen) {
        e.preventDefault();
        setDaysOpen(false);
        if (screen === 'playing') bridge.emit('lock', true);
        return;
      }
      const typing = e.target instanceof HTMLElement && (e.target.closest('input, textarea, select, [contenteditable="true"], .cm-editor') !== null);
      if (e.code === 'KeyH' && !e.repeat && !typing && !e.ctrlKey && !e.metaKey && !e.altKey && helpTopic === null) {
        const topic = contextTopic();
        if (topic) {
          e.preventDefault();
          openHelp(topic);
          return;
        }
      }
      // T: the developer panel (frame rate and more), also over a console, the shop or the database (owner, 10 Dec 2026), but not while typing.
      if (canDev && e.code === 'KeyT' && !e.repeat && !typing && !e.ctrlKey && !e.metaKey && !e.altKey && screen === 'playing') {
        e.preventDefault();
        setDevOpen(!devOpen);
        bridge.emit('dev', { cmd: 'panel', open: !devOpen });
        return;
      }
      if (difficultyOpen || shopOpen || dbMenuOpen) return; // their own keys (Esc closes them)
      // J: the SQL journal (every lesson, open and locked) from the plain truck; windows have a Lessons button instead.
      if (e.code === 'KeyJ' && !e.repeat && screen === 'playing' && !consoleOpen && !dayDone && !menuOpen && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        if (document.pointerLockElement) document.exitPointerLock();
        setLessonsFor({});
        return;
      }
      if (e.code === 'KeyB' && !e.repeat && screen === 'playing' && !consoleOpen && !dayDone && !menuOpen && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        setDbMenuOpen(true);
        return;
      }
      if (e.code === 'KeyG' && !e.repeat && screen === 'playing' && !consoleOpen && !dayDone && !menuOpen && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        toggleHints();
        return;
      }
      if (badgesOpen && e.key === 'Escape') {
        e.preventDefault();
        setBadgesOpen(false);
        if (screen === 'playing') bridge.emit('lock', true);
        return;
      }
      if ((e.key === 'Enter' || (e.key === 'Escape' && !e.defaultPrevented)) && screen === 'paused' && !progressOpen && !guideOpen && !daysOpen && tourStep === null) {
        e.preventDefault();
        play();
        return;
      }
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      if (devOpen) {
        setDevOpen(false);
        bridge.emit('dev', { cmd: 'panel', open: false });
        return;
      }
      if (onboarding && (tourStep !== null || guideOpen)) return; // required: no leaving early
      if (tourStep !== null) endTour();
      else if (guideOpen) {
        setGuideOpen(false);
        if (screen === 'playing') bridge.emit('lock', true);
      }
      else if (screen === 'playing' && !consoleOpen && !dayDone) setScreen('paused');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  useEffect(() => {
    let cancelled = false;
    let game: { destroy: () => void } | null = null;
    import('../game/truck/TruckGame').then(({ TruckGame }) => {
      if (cancelled || !parentRef.current) return;
      game = new TruckGame(parentRef.current, bridge, startOnLoad.current);
      if (import.meta.env.DEV) (window as unknown as { __truck?: unknown }).__truck = game;
      setReady(true);
    });
    return () => {
      cancelled = true;
      game?.destroy();
    };
  }, [bridge]);

  return (
    <HelpContext.Provider value={{ open: openHelp, lang, touch: touchMode, lessons: (concept, recommended) => setLessonsFor({ focus: concept ?? recommended?.[0], recommended }) }}>
    <div className={packing ? 'truck-app is-packing' : 'truck-app'}>
      <div className="truck-view" ref={parentRef}>
        {ready && screen !== 'title' && tourStep === null && (
          <>
            <ClockWidget
              clock={day.clock}
              shut={shut}
              week={week}
              dayInWeek={dayInWeek}
              freeDay={free ? freeDay : null}
              practice={practice !== null}
              date={day.date}
              served={day.served.length}
              total={day.orders.length}
              raining={rain > 0.15}
              place={`${place.icon} ${place.name[lang]}`}
              t={t}
            />
            <XpCounter xp={xp} label={t.levelShort(levelFor(xp).level, lang === 'id' ? levelFor(xp).title.id : levelFor(xp).title.en)} paused={menuOpen || devOpen} onTick={() => sound.play('xp')} />
            <XpCounter xp={balance} label={t.coinsLabel} icon="coin" format={cash} slot={1} paused={menuOpen || devOpen} onTick={() => sound.play('xp')} />
            {newItem && (
              <div className="truck-toast" role="status">
                ✨ {t.shopNew(itemName(newItem, lang))}
              </div>
            )}
            <div className="hud-corner">
              <div className="hud-corner-row">
                <button
                  className={hintsOn ? 'hud-hint hud-hint-on' : 'hud-hint'}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={toggleHints}
                  title={hintsOn ? t.hintsOnTitle : t.hintsOffTitle}
                  aria-label={hintsOn ? t.hintsOnTitle : t.hintsOffTitle}
                  aria-pressed={hintsOn}
                >
                  <PixelIcon name="bulb" size={22} />
                  {!touchMode && <kbd className="hud-key">G</kbd>}
                </button>
                <button className="hud-menu" onMouseDown={(e) => e.preventDefault()} onClick={() => setScreen('paused')} title={t.pausedTitle}>
                  <PixelIcon name="menu" size={18} /> {t.menuLabel}
                  {!touchMode && <kbd className="hud-key">Esc</kbd>}
                </button>
              </div>
              {canDev && !devOpen && (
                <button
                  className="hud-dev"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    setDevOpen(true);
                    bridge.emit('dev', { cmd: 'panel', open: true });
                  }}
                  title="Developer tools (T)"
                >
                  <PixelIcon name="wrench" size={16} /> Dev
                  {!touchMode && <kbd className="hud-key">T</kbd>}
                </button>
              )}
            </div>
          </>
        )}


        {ready && knocking && !consoleOpen && !dayDone && !menuOpen && (
          <p className="knock-alert" role="status">
            🚪 {t.knockAlert}
          </p>
        )}
        {mapOpen && screen === 'playing' && ready && dataReady && (
          <MapScreen goalText={goalText} date={day.date} dayNumber={dayNumber} suggested={placeForDay(dayNumber).id} lang={lang} t={t} onChoose={goToPlace} />
        )}
        {homeAsk && (
          <div className="home-ask wood-panel" role="dialog" aria-label={t.goHome}>
            <p>{t.goHomeAsk(Math.max(0, day.orders.length - day.served.length - day.missed.length))}</p>
            <div className="home-ask-buttons">
              <button className="wood-button" onClick={() => { setHomeAsk(false); bridge.emit('closeUp', true); }}>{t.goHomeYes}</button>
              <button className="link-button" onClick={() => setHomeAsk(false)}>{t.goHomeNo}</button>
            </div>
          </div>
        )}
        {weekCardOpen && screen === 'playing' && ready && dataReady && (
          <WeekCard
            week={week}
            lang={lang}
            t={t}
            onClose={() => {
              setWeekCardOpen(false);
              bridge.emit('lock', true);
            }}
          />
        )}
        {ready && dayDone && (!front || wentHome) && !consoleOpen && !menuOpen && (
          <DaySummary
            weekLabel={free ? t.freeLabel(freeDay) : t.weekLabel(week, dayInWeek)}
            db={db}
            day={day}
            past={past}
            dateLabel={t.dateLabel(day.date)}
            lang={lang}
            t={t}
            practice={practice !== null}
            onNewDay={() => (practice ? endPractice() : setTripOpen(true))}
            bonuses={practice ? [] : dayBonuses(past, day)}
            goalText={goalText}
            badges={practice || !shut ? [] : newBadges(past, day, shop, eggs)}
            onCredits={!practice && dayNumber === ANALYSIS_DAY && day.manager && day.manager.stars > 0 ? () => setAboutOpen(true) : undefined}
            onReplay={() => (practice ? startPractice(past, today, practice.from, practice.mode) : restartDay(day))}
          />
        )}
        {loadingKind && screen === 'playing' && (!ready || !dataReady) && <TravelLoading kind={loadingKind} lang={lang} t={t} />}
        {travel && <TravelLoading kind={{ kind: 'park', place: travel }} lang={lang} t={t} />}
        {tripOpen && <HomeTrip t={t} nextDay={dayNumber + 1} goalText={goalText} onDone={() => startNextDay(past, day)} />}
        {ready && !consoleOpen && !dayDone && !menuOpen && (
          <>
            <div className={aimed ? 'crosshair crosshair-on' : 'crosshair'} aria-hidden="true" />
            {aimed && <p className="aim-label">E · {t.truckThings[aimed]}</p>}
            {packing && <p className="packing-note" role="status">{t.packingUp}</p>}
            {lookClock && !aimed && (
              <p className="clock-popup" role="status">
                🕐 {t.clockNow(formatClock(day.clock))}
              </p>
            )}
          </>
        )}
        {front && order && anchor && !consoleOpen && !menuOpen && view.width > 0 && (
          <div
            className="order-bubble"
            role="status"
            aria-label={t.truckOrder}
            style={bubbleStyle(anchor, view.width, view.height)}
          >
            {mood && patienceLeft !== null && (
              <p className={`order-mood order-mood-${mood}`} title={t.moodLabels[mood]}>
                <span className="order-mood-icon" aria-hidden="true">{t.moods[mood]}</span>
                <span className="order-mood-word">{mood === 'annoyed' ? t.angryAlert : t.moodLabels[mood]}</span>
                <span className="order-patience" aria-label={t.moodLabels[mood]}>
                  <span style={{ width: `${Math.round(patienceLeft * 100)}%` }} />
                </span>
              </p>
            )}
            <p className="order-bubble-text">{orderLine(order, lang)}</p>
          </div>
        )}
        {touchMode && ready && !dayDone && !menuOpen && !consoleOpen && screen === 'playing' && (
          <>
            <button className={coachNow && !infoOpen ? 'info-fab info-fab-pulse' : 'info-fab'} onClick={() => setInfoOpen((o) => !o)} aria-label={t.touchInfo} aria-expanded={infoOpen}>
              {infoOpen ? '✕' : '!'}
            </button>
            {infoOpen && (
              <div className="info-sheet" role="dialog" aria-label={t.touchInfo}>
                {coachNow && !touchMode && <Coach step={coachNow} lang={lang} where={answerWhere ? t.truckAnswerAt(answerWhere) : null} />}
                <button className="info-sheet-close" onClick={() => setInfoOpen(false)}>
                  {t.touchInfoClose}
                </button>
              </div>
            )}
          </>
        )}
        {ready && practice === null && (
          <RewardPop
            served={day.served.length}
            reward={() => {
              const last = day.served[day.served.length - 1];
              return last ? servedReward(last, xp, (x) => levelFor(x).level, coinsForOrder) : null;
            }}
            levelTitle={lang === 'id' ? levelFor(xp).title.id : levelFor(xp).title.en}
            text={{ xp: t.rewardXp, coins: t.rewardCoins, tip: t.rewardTip, levelUp: t.levelUpPop }}
          />
        )}
        {coachNow && !touchMode && <Coach step={coachNow} lang={lang} where={answerWhere ? t.truckAnswerAt(answerWhere) : null} />}
        {ready && hintTargets && <HintGuide bridge={bridge} t={t} touch={touchMode} />}
        {overlays}
        {helpTopic && <HelpTour topic={helpTopic} lang={lang} onClose={closeHelp} />}
        {devOpen && (
          <DevPanel
            bridge={bridge}
            day={day}
            past={past}
            place={place}
            hasOrder={Boolean(order)}
            onServe={devServe}
            onRestart={() => restartDay(day)}
            onNextDay={() => startNextDay(past, day)}
            onNextWeek={() => startNextWeek(past, day)}
            onSkipTo={(n) => skipToDay(past, day, n)}
            onGift={giveBonus}
            onOwnAll={ownAll}
            onClose={() => {
              setDevOpen(false);
              bridge.emit('dev', { cmd: 'panel', open: false });
            }}
          />
        )}
        {screen === 'title' && tourStep === null && !introOpen && !onboarding && (
          <TitleScreen
            dayNumber={dayNumber}
            practice={practice !== null}
            place={place}
            clock={day.clock}
            worldReady={ready}
            dataReady={dataReady}
            dataError={dbError}
            onStart={() => {
              const next = startAction(difficulty !== null, onboardingPending());
              if (next === 'story') setIntroOpen(true);
              else if (next === 'guide') beginOnboarding();
              else play();
            }}
            onSettings={() => setSettingsOpen(true)}
            onProgress={() => setProgressOpen(true)}
            lang={lang}
            setLang={setLang}
            t={t}
          />
        )}
        {screen === 'playing' && !loadingKind && (!ready || !dataReady) && <LoadingScreen t={t} />}
        {screen === 'paused' && tourStep === null && (
          <PauseMenu
            onResume={play}
            onGuide={() => setGuideOpen(true)}
            onLessons={() => setLessonsFor({})}
            onProgress={() => setProgressOpen(true)}
            onSettings={() => setSettingsOpen(true)}
            onTitle={() => setScreen('title')}
            onHome={!dayDone && day.served.length + day.missed.length > 0 ? () => { setScreen('playing'); setHomeAsk(true); } : undefined}
            lang={lang}
            setLang={setLang}
            t={t}
          />
        )}
        {introOpen && screen === 'title' && (
          <StartFlow
            t={t}
            onNamed={saveName}
            lang={lang}
            onPace={choosePace}
            onChoose={(d) => {
              chooseDifficulty(d);
              setIntroOpen(false);
              setOnboardingPending(true);
              beginOnboarding();
            }}
          />
        )}
        {shopOpen && (
          <ShopScreen shop={shop} balance={balance} lang={lang} t={t} onBuy={purchase} onEquip={putOn} onClose={() => closeToTruck(() => setShopOpen(false))} />
        )}
        {dbMenuOpen && db && (
          <DatabaseBrowser
            db={db}
            lang={lang}
            t={t}
            needed={orderTables}
            initial={dbStart}
            onClose={() => {
              setDbStart(undefined);
              closeToTruck(() => setDbMenuOpen(false));
            }}
          />
        )}
        {progressOpen && <ProgressScreen past={past} lang={lang} t={t} onClose={() => setProgressOpen(false)} />}
        {badgesOpen && <BadgesScreen input={{ past, shop, eggs }} xp={xp} lang={lang} t={t} onClose={() => closeToTruck(() => setBadgesOpen(false))} />}
        {touchMode && screen === 'playing' && !menuOpen && !consoleOpen && !devOpen && (
          <TouchControls bridge={bridge} t={t} canvasParent={parentRef.current} />
        )}
        {settingsOpen && <SettingsScreen lang={lang} setLang={setLang} t={t} onClose={() => setSettingsOpen(false)} onDifficulty={difficulty === null ? undefined : () => setDifficultyOpen(true)} onPace={() => setPaceOpen(true)} onAbout={() => setAboutOpen(true)} onTouchLayout={touchMode ? () => setLayoutEditor(true) : undefined} />}
        {layoutEditor && <TouchLayoutEditor t={t} onClose={() => setLayoutEditor(false)} />}
        {aboutOpen && <AboutScreen lang={lang} t={t} onClose={() => setAboutOpen(false)} />}
        {phoneNotice && <PhoneNotice t={t} onDismiss={() => setPhoneNotice(false)} />}
        {eggToast && (
          <div className="egg-toast" role="status" onClick={closeEggToast}>
            <strong>
              {t.eggToast} {eggTitle(eggToast, lang)}
            </strong>
            <span>{eggText(eggToast, lang)}</span>
          </div>
        )}
        {difficultyOpen && (
          <DifficultyPicker
            t={t}
            current={difficulty}
            onChoose={(d) => {
              chooseDifficulty(d);
              setDifficultyOpen(false);
            }}
            onCancel={() => setDifficultyOpen(false)}
          />
        )}
        {paceOpen && (
          <PacePicker
            t={t}
            current={pace}
            onChoose={(p) => {
              choosePace(p);
              setPaceOpen(false);
            }}
            onCancel={() => setPaceOpen(false)}
          />
        )}
        {daysOpen && (
          <DaysScreen
            past={past}
            today={today}
            practice={practice}
            lang={lang}
            t={t}
            onRestartToday={() => restartDay(day)}
            onPractise={(from, mode) => startPractice(past, today, from, mode)}
            onEndPractice={endPractice}
            onClose={() => closeToTruck(() => setDaysOpen(false))}
          />
        )}
        {tourStep !== null && (
          <TruckTour items={tourItems} step={tourStep} onStep={setTourStep} onClose={endTour} t={t} required={onboarding} />
        )}
        {lessonsFor && (
          <LessonsScreen
            lang={lang}
            t={t}
            week={week}
            free={free}
            focus={lessonsFor.focus as ConceptId | undefined}
            recommended={lessonsFor.recommended as ConceptId[] | undefined}
            db={db}
            onClose={() => setLessonsFor(null)}
          />
        )}
        {guideOpen && (
          <Guide
            lang={lang}
            t={t}
            pictures={pictures}
            required={onboarding}
            onTour={startTour}
            onClose={() => {
              setGuideOpen(false);
              // A new player goes straight on to the truck tour.
              if (onboarding) setTourStep(0);
              else if (screen === 'playing') bridge.emit('lock', true);
            }}
          />
        )}
      </div>
    </div>
    </HelpContext.Provider>
  );
}

/** The order bubble: a fixed width, kept on screen, with its tail pointing at the customer's head. */
const BUBBLE_WIDTH = 288;
function bubbleStyle(anchor: { x: number; y: number }, viewWidth: number, viewHeight: number): React.CSSProperties {
  const width = Math.min(BUBBLE_WIDTH, viewWidth * 0.8);
  const { centre, tail } = placeOnScreen(anchor.x * viewWidth, width, viewWidth);
  return {
    left: centre,
    width,
    bottom: viewHeight * (1 - anchor.y),
    ['--tail' as string]: `${tail}px`,
  };
}


/** The time of day as a little picture, from the clock (morning → night, like the sky). */
function skyIcon(clock: number): 'moon' | 'sun' | 'cloud' {
  if (clock >= CLOSING - 20) return 'moon';
  return clock < 11 * 60 ? 'cloud' : 'sun';
}

/** Top left: the clock, how far through the day it is, the day, and the orders served. */
function ClockWidget(props: {
  clock: number;
  shut: boolean;
  week: number;
  dayInWeek: number;
  /** Free mode: the number of this day after week 6, otherwise null. */
  freeDay: number | null;
  /** A practice run (Days screen): shown on the card. */
  practice: boolean;
  date: string;
  served: number;
  total: number;
  raining: boolean;
  /** Where the truck parks today. */
  place: string;
  t: UiText;
}) {
  const { clock, shut, week, dayInWeek, freeDay, practice, date, served, total, raining, place, t } = props;
  const progress = Math.min(1, Math.max(0, (clock - OPENING) / (CLOSING - OPENING)));
  return (
    <div className={shut ? 'hud-clock hud-clock-shut' : 'hud-clock'} title={t.clockTitle}>
      <div className="hud-clock-top">
        <span className="hud-clock-icon" aria-hidden="true">
          <PixelIcon name={raining ? 'cloud' : skyIcon(clock)} size={26} />
        </span>
        <span className="hud-clock-time">{formatClock(clock)}</span>
        {shut && <span className="hud-clock-closed">{t.closedLabel}</span>}
        {raining && !shut && <span className="hud-clock-rain">{t.raining}</span>}
      </div>
      <div className="hud-clock-bar" aria-hidden="true">
        <span style={{ width: `${progress * 100}%` }} />
      </div>
      <div className="hud-clock-bottom" title={t.dayTitle}>
        <span>
          {freeDay !== null ? t.freeShort(freeDay, date) : t.weekShort(week, dayInWeek, date)}
          {practice && <span className="hud-clock-practice">{t.practiceTag}</span>}
        </span>
        <span className="hud-clock-served">
          <PixelIcon name="cup" size={16} /> {served}/{total}
        </span>
      </div>
      <div className="hud-clock-place">{place}</div>
    </div>
  );
}

