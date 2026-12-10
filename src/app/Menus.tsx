import { devAllowed } from './DevPanel';
import { findEgg } from './eggs';
import { konamiStep } from '../sql-core/truck/eggs';
import { Fragment, useEffect, useRef, useState, type ReactElement } from 'react';
import type { UiText } from '../i18n';
import { LANGS, type Lang } from '../sql-core/feedback';
import { OPENING } from '../sql-core/truck/day';
import { guideFor, type GuideItem } from './guide';
import { sound } from '../audio/sound';
import type { Place } from '../sql-core/truck/places';
import { Logo } from './Logo';

/** Sound on/off, the main volume, and music, ambience and effects on their own (saved). */
export function SoundControl({ t }: { t: UiText }) {
  const [, redraw] = useState(0);
  const [open, setOpen] = useState(false);
  useEffect(() => sound.subscribe(() => redraw((n) => n + 1)), []);
  const slider = (label: string, value: number, set: (v: number) => void) => (
    <label className="sound-row">
      <span>{label}</span>
      <input type="range" min={0} max={100} value={Math.round(value * 100)} disabled={sound.muted} onChange={(e) => set(Number(e.target.value) / 100)} />
    </label>
  );
  return (
    <div className="sound-control" role="group" aria-label={t.soundLabel}>
      <div className="sound-main">
        <button
          className="sound-toggle"
          aria-pressed={!sound.muted}
          onClick={() => {
            sound.start();
            sound.setMuted(!sound.muted);
          }}
        >
          {sound.muted ? '🔇' : '🔊'} {sound.muted ? t.soundOff : t.soundOn}
        </button>
        <input
          type="range"
          min={0}
          max={100}
          value={Math.round(sound.volume * 100)}
          aria-label={t.volume}
          disabled={sound.muted}
          onChange={(e) => sound.setVolume(Number(e.target.value) / 100)}
        />
        <button className="sound-more" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
          {open ? '▴' : '▾'} {t.soundMix}
        </button>
      </div>
      {open && (
        <div className="sound-mix">
          {slider(`📻 ${t.soundMusic}`, sound.mix('music'), (v) => sound.setMix('music', v))}
          {slider(`🌧 ${t.soundAmbience}`, sound.mix('ambience'), (v) => sound.setMix('ambience', v))}
          {slider(`🖱 ${t.soundEffects}`, sound.mix('effects'), (v) => sound.setMix('effects', v))}
        </div>
      )}
    </div>
  );
}

/**
 * The game's menus (GAME_DESIGN.md §7): the title screen (which is also the loading screen), the
 * pause menu (Esc), and the how-to-play guide. Time stops in the truck while any of them is open.
 */

export function LangSwitch({ lang, setLang, t }: { lang: Lang; setLang: (l: Lang) => void; t: UiText }) {
  const names: Record<Lang, string> = { en: 'English', id: 'Bahasa Indonesia' };
  return (
    <div className="lang-picker">
      <span className="lang-label">🌐 {t.language}</span>
      <div className="lang-switch menu-lang" role="group" aria-label={t.language}>
        {LANGS.map((code) => (
          <button
            key={code}
            className={code === lang ? 'lang-button active' : 'lang-button'}
            aria-pressed={code === lang}
            title={names[code]}
            onClick={() => setLang(code)}
          >
            {code.toUpperCase()}
          </button>
        ))}
      </div>
      <span className="lang-name">{names[lang]}</span>
    </div>
  );
}

/** The first screen: the title, what is still loading, and the button into the day. */
export function TitleScreen(props: {
  dayNumber: number;
  /** A practice run is being played (from the Days screen). */
  practice?: boolean;
  /** Where the truck parks today. */
  place: Place;
  clock: number;
  /** The 3D truck and the database are ready. */
  worldReady: boolean;
  dataReady: boolean;
  dataError: string | null;
  onStart: () => void;
  onSettings: () => void;
  onProgress: () => void;
  lang: Lang;
  setLang: (l: Lang) => void;
  t: UiText;
}) {
  const { dayNumber, practice, clock, worldReady, dataReady, dataError, onStart, onSettings, onProgress, lang, setLang, t } = props;
  const ready = worldReady && dataReady;
  // The old code (7.3 easter egg): typed on the title screen.
  useEffect(() => {
    let recent: string[] = [];
    const onKey = (e: KeyboardEvent) => {
      const step = konamiStep(recent, e.key);
      recent = step.recent;
      if (step.done) findEgg('konami');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  const started = clock > OPENING;
  return (
    <div className="menu-screen title-screen">
      <div className="title-card">
        <div className="title-head">
          <Logo className="title-logo" />
          <p className="title-tagline">{t.titleTagline}</p>
        </div>
        <div className="title-actions">
        {ready ? (
          <button className="menu-button menu-button-main" onClick={onStart} autoFocus>
            {practice ? t.titlePractice(dayNumber) : started ? t.titleContinue(dayNumber) : t.titleStart(dayNumber)}
          </button>
        ) : (
          <div className="title-loading" role="status">
            <div className="loading-bar" aria-hidden="true" />
            <p>{dataError ? `${t.loadError} ${dataError}` : !worldReady ? t.loadingWorld : t.loadingData}</p>
          </div>
        )}
        <div className="pause-row">
          <button className="menu-button" onClick={onProgress}>
            {t.progButton}
          </button>
          <button className="menu-button" onClick={onSettings}>
            {t.settingsButton}
          </button>
        </div>
        <LangSwitch lang={lang} setLang={setLang} t={t} />
        {devAllowed() && (
          <a className="menu-button menu-button-quiet" href="?dev">
            🛠 Developer menu
          </a>
        )}
        </div>
        <button className="title-duck" onClick={() => findEgg('duck')} aria-label="🦆" title="🦆">
          🦆
        </button>
      </div>
    </div>
  );
}

/** Shown on a reload into the next day: just the loading bar until the truck is ready. */
export function LoadingScreen({ t }: { t: UiText }) {
  return (
    <div className="menu-screen" role="status">
      <div className="title-card">
        <Logo className="title-logo" />
        <div className="title-loading">
          <div className="loading-bar" aria-hidden="true" />
          <p>{t.loadingWorld}</p>
        </div>
      </div>
    </div>
  );
}

/** Esc: the game is paused until the player carries on. */
export function PauseMenu(props: {
  onResume: () => void;
  onGuide: () => void;
  onLessons?: () => void;
  onProgress: () => void;
  onSettings: () => void;
  onTitle: () => void;
  /** Close for today (9.6): offered once a customer has been handled. */
  onHome?: () => void;
  lang: Lang;
  setLang: (l: Lang) => void;
  t: UiText;
}) {
  const { onResume, onGuide, onLessons, onProgress, onSettings, onTitle, onHome, t } = props;
  return (
    <div className="menu-screen pause-screen" role="dialog" aria-label={t.pausedTitle}>
      <div className="title-card pause-card">
        <h2 className="pause-title">{t.pausedTitle}</h2>
        <button className="menu-button menu-button-main" onClick={onResume} autoFocus>
          ▶ {t.resume}
        </button>
        <div className="pause-row">
          <button className="menu-button" onClick={onProgress}>
            {t.progButton}
          </button>
          {onLessons && (
            <button className="menu-button" onClick={onLessons}>
              {t.lessonsTitle}
            </button>
          )}
        </div>
        <div className="pause-row">
          <button className="menu-button" onClick={onGuide}>
            {t.howToPlay}
          </button>
          <button className="menu-button" onClick={onSettings}>
            {t.settingsButton}
          </button>
        </div>
        {onHome && (
          <button className="menu-button" onClick={onHome}>
            {t.goHome}
          </button>
        )}
        <button className="menu-button menu-button-quiet" onClick={onTitle}>
          {t.toTitle}
        </button>
        {devAllowed() && (
          <a className="menu-button" href="?dev">
            🛠 Developer menu
          </a>
        )}
      </div>
    </div>
  );
}

/** How to play: one page at a time, chosen from the tabs on the left. */
export function Guide({
  lang,
  t,
  onClose,
  pictures,
  onTour,
  required = false,
}: {
  lang: Lang;
  t: UiText;
  onClose: () => void;
  /** A new player's first guide: no close button, no tour button, and it carries on to the tour. */
  required?: boolean;
  /** Pictures of the truck's objects, taken in the game (object id → image URL). */
  pictures: Record<string, string>;
  /** Start the truck tour (shown on the pages that list the truck's objects). */
  onTour: () => void;
}) {
  const pages = guideFor(lang);
  const [index, setIndex] = useState(0);
  const page = pages[Math.min(index, pages.length - 1)];
  const pageEl = useRef<HTMLElement>(null);
  // A new page starts at its top, not wherever the last one was scrolled to.
  useEffect(() => {
    pageEl.current?.scrollTo({ top: 0 });
  }, [index]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') setIndex((i) => Math.min(pages.length - 1, i + 1));
      if (e.key === 'ArrowLeft') setIndex((i) => Math.max(0, i - 1));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [pages.length]);
  return (
    <div className="menu-screen guide-screen" role="dialog" aria-label={t.howToPlay}>
      <section className="guide-book">
        <header className="guide-header">
          <h2>
            <span className="guide-tape" aria-hidden="true">
              Query Truck · staff handbook
            </span>
            {t.howToPlay}
          </h2>
          {!required && (
            <button className="close-button" onClick={onClose} aria-label={t.dialogueClose}>
              ✕
            </button>
          )}
        </header>
        <div className="guide-body">
          <nav className="guide-tabs" aria-label={t.howToPlay}>
            {pages.map((p, i) => (
              <button
                key={p.id}
                className={i === index ? 'guide-tab guide-tab-on' : 'guide-tab'}
                aria-current={i === index}
                onClick={() => setIndex(i)}
              >
                <span className="guide-tab-icon" aria-hidden="true">
                  {p.icon}
                </span>{' '}
                {p.title}
              </button>
            ))}
          </nav>
          <article className="guide-page" ref={pageEl}>
            <h3>
              <span aria-hidden="true">{page.icon}</span> <mark>{page.title}</mark>
            </h3>
            {page.paragraphs.map((text, i) => (
              <GuideCard key={text} text={text} key1={i === 0} />
            ))}
            {page.controls && (
              <div className="guide-controls">
                {page.controls.map((group) => (
                  <section key={group.title} className="guide-control-group">
                    <h4>{group.title}</h4>
                    <ul>
                      {group.rows.map((row) => (
                        <li key={row.keys.join('+')}>
                          <span className="guide-keys">
                            {row.keys.map((k, n) => (
                              <Fragment key={k}>
                                {row.combo && n > 0 && <span className="guide-plus">+</span>}
                                <kbd>{k}</kbd>
                              </Fragment>
                            ))}
                          </span>
                          <span className="guide-key-text">{row.text}</span>
                        </li>
                      ))}
                    </ul>
                  </section>
                ))}
              </div>
            )}
            {!required && page.items?.some((item) => item.object) && (
              <button className="menu-button menu-button-main guide-tour-button" onClick={onTour}>
                🎥 {t.tourStart}
              </button>
            )}
            {page.items && (
              <ul className="guide-items">
                {page.items.map((item) => (
                  <GuideEntry key={item.name} item={item} picture={item.object ? pictures[item.object] : undefined} t={t} />
                ))}
              </ul>
            )}
            <footer className="guide-nav">
              <button className="nav-button" disabled={index === 0} onClick={() => setIndex(index - 1)}>
                ← {t.guidePrev}
              </button>
              <span className="guide-count">
                {index + 1} / {pages.length}
              </span>
              {index < pages.length - 1 ? (
                <button className="nav-button nav-button-main" onClick={() => setIndex(index + 1)}>
                  {t.guideNext} →
                </button>
              ) : (
                <button className="nav-button nav-button-main" onClick={onClose}>
                  {required ? t.guideThenTour : t.guideDone} ✓
                </button>
              )}
            </footer>
          </article>
        </div>
      </section>
    </div>
  );
}

/** One object or control in the guide: its picture from the game (or an icon), and what it is for. */
/**
 * One paragraph of a guide page as a card (owner, 1 Dec 2026: plain paragraphs were too much to read). The card's first
 * sentence is bold, so the point can be taken in at a glance; `**bold**` and `code` in the text are honoured, and the
 * page's first card is the key idea (a gold edge). The sticky notes from "Mira" were removed: they were noise.
 */
function GuideCard({ text, key1 }: { text: string; key1: boolean }) {
  const parts: (string | ReactElement)[] = [];
  // A lead sentence: up to the first full stop, question or exclamation mark (or a colon), when it is short enough.
  let body = text;
  if (!text.includes('**')) {
    const m = /^(.{12,110}?[.!?:])(\s|$)/.exec(text);
    if (m) body = `**${m[1]}** ${text.slice(m[0].length)}`;
  }
  const pattern = /\*\*(.+?)\*\*|`([^`]+)`/g;
  let last = 0;
  for (const m of body.matchAll(pattern)) {
    const at = m.index ?? 0;
    if (at > last) parts.push(body.slice(last, at));
    parts.push(m[1] !== undefined ? <strong key={at}>{m[1]}</strong> : <code key={at}>{m[2]}</code>);
    last = at + m[0].length;
  }
  if (last < body.length) parts.push(body.slice(last));
  return <p className={key1 ? 'guide-card guide-card-key' : 'guide-card'}>{parts}</p>;
}

function GuideEntry({ item, picture, t }: { item: GuideItem; picture?: string; t: UiText }) {
  return (
    <li className={picture || item.object ? 'guide-entry guide-entry-pictured' : 'guide-entry'}>
      {item.object ? (
        picture ? (
          <img className="guide-picture" src={picture} alt={item.name} />
        ) : (
          <div className="guide-picture guide-picture-empty" aria-hidden="true">
            {item.icon}
          </div>
        )
      ) : (
        <span className="guide-item-icon" aria-hidden="true">
          {item.icon}
        </span>
      )}
      <div>
        <p className="guide-item-name">{item.name}</p>
        {item.where && <p className="guide-item-where">📍 {item.where}</p>}
        {item.tables && (
          <p className="guide-item-tables">
            <span>{t.guideTables}</span>
            {item.tables.map((table) => (
              <code key={table}>{table}</code>
            ))}
          </p>
        )}
        <p>{item.text}</p>
        {item.example && (
          <p className="guide-item-example">
            💬 {t.guideExample} {item.example}
          </p>
        )}
      </div>
    </li>
  );
}

/**
 * The truck tour: the camera flies to each object while this card, at the bottom of the screen,
 * says what it is for. Same words as the guide's truck page.
 */
export function TruckTour({
  items,
  step,
  onStep,
  onClose,
  t,
  required = false,
}: {
  items: GuideItem[];
  step: number;
  onStep: (step: number) => void;
  onClose: () => void;
  t: UiText;
  /** A new player's first tour: it has to be watched to the last stop. */
  required?: boolean;
}) {
  const item = items[step];
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (step < items.length - 1) onStep(step + 1);
        else onClose();
      }
      if (e.key === 'ArrowLeft' && step > 0) onStep(step - 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [step, items.length, onStep, onClose]);
  if (!item) return null;
  return (
    <div className="tour" role="dialog" aria-label={t.tourTitle}>
      <section className="tour-card wood-panel">
        <header className="tour-header">
          <span className="tour-step">
            🎥 {t.tourTitle} · {step + 1}/{items.length}
          </span>
          {!required && (
            <button className="close-button" onClick={onClose} aria-label={t.dialogueClose}>
              ✕
            </button>
          )}
        </header>
        <h2 className="tour-name">{item.name}</h2>
        {item.where && <p className="guide-item-where">📍 {item.where}</p>}
        {item.tables && (
          <p className="guide-item-tables">
            <span>{t.guideTables}</span>
            {item.tables.map((table) => (
              <code key={table}>{table}</code>
            ))}
          </p>
        )}
        <p className="tour-text">{item.text}</p>
        {item.example && (
          <p className="guide-item-example">
            💬 {t.guideExample} {item.example}
          </p>
        )}
        <footer className="tour-nav">
          <button className="nav-button" disabled={step === 0} onClick={() => onStep(step - 1)}>
            ← {t.guidePrev}
          </button>
          <div className="tour-dots" aria-hidden="true">
            {items.map((it, i) => (
              <span key={it.name} className={i === step ? 'tour-dot tour-dot-on' : 'tour-dot'} />
            ))}
          </div>
          {step < items.length - 1 ? (
            <button className="menu-button menu-button-main" onClick={() => onStep(step + 1)} autoFocus>
              {t.guideNext} →
            </button>
          ) : (
            <button className="menu-button menu-button-main" onClick={onClose} autoFocus>
              {t.tourDone} ✓
            </button>
          )}
        </footer>
      </section>
    </div>
  );
}
