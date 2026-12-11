import { useEffect, useState } from 'react';
import type { Lang } from '../sql-core/feedback';
import { StoryScreen } from './StoryScreen';
import { WelcomeScreen } from './WelcomeScreen';
import type { UiText } from '../i18n';
import { DIFFICULTIES, type Difficulty } from '../sql-core/truck/difficulty';
import { PACES, PACE_RULES, type Pace } from '../sql-core/truck/pace';

/** A small picture of what an order looks like at each difficulty (not a screenshot: real markup). */
function Preview({ difficulty }: { difficulty: Difficulty }) {
  if (difficulty === 'cards') {
    return (
      <div className="difficulty-preview" aria-hidden="true">
        {['SELECT', 'name', ',', 'price', 'FROM', 'menu_items', ';'].map((w, i) => (
          <span key={i} className="difficulty-block">
            {w}
          </span>
        ))}
      </div>
    );
  }
  if (difficulty === 'fill') {
    return (
      <div className="difficulty-preview" aria-hidden="true">
        <code>
          SELECT <span className="difficulty-gap" /> FROM menu_items;
        </code>
      </div>
    );
  }
  if (difficulty === 'write') {
    return (
      <div className="difficulty-preview" aria-hidden="true">
        <code>
          SELECT * FROM <span className="difficulty-caret" />
        </code>
      </div>
    );
  }
  return (
    <div className="difficulty-preview" aria-hidden="true">
      <span className="difficulty-block">SELECT</span> → <span className="difficulty-gap" /> → <code>SELECT …</code>
    </div>
  );
}

/** How hard each choice is: filled dots, and a short word (the same in both languages' numbers). */
const METER: Record<Difficulty, { dots: number; label: string }> = {
  cards: { dots: 1, label: '1/3' },
  fill: { dots: 2, label: '2/3' },
  write: { dots: 3, label: '3/3' },
  grow: { dots: 1, label: '1→3' },
};

/** The choice of how much of each query the player writes (docs/GAME_DESIGN.md §5). */
export function DifficultyPicker({
  t,
  current,
  onChoose,
  onCancel,
}: {
  t: UiText;
  /** The level in use (shown as chosen), or null for a new player. */
  current: Difficulty | null;
  onChoose: (d: Difficulty) => void;
  /** Set when it is opened from the pause menu: Esc and the button close it without a change. */
  onCancel?: () => void;
}) {
  useEffect(() => {
    if (!onCancel) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onCancel();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onCancel]);
  return (
    <div className="menu-screen menu-screen-centre" role="dialog" aria-label={t.difficultyTitle}>
      <div className="title-card difficulty-card">
        <h2 className="pause-title">{t.difficultyTitle}</h2>
        <p className="pause-hint">{current ? t.difficultyChange : t.difficultyIntro}</p>
        <div className="difficulty-options">
          {DIFFICULTIES.map((d) => (
            <button
              key={d}
              type="button"
              className={`difficulty-option difficulty-${d}${current === d ? ' difficulty-current' : ''}`}
              onClick={() => onChoose(d)}
              autoFocus={d === (current ?? 'cards')}
            >
              <span className="difficulty-level">{t.difficultyLevels[d]}</span>
              <span className="difficulty-name">{t.difficulties[d].name}</span>
              <span className="difficulty-meter" aria-label={`${t.difficultyMeter}: ${METER[d].label}`}>
                {[1, 2, 3].map((n) => (
                  <i key={n} className={n <= METER[d].dots ? 'on' : ''} />
                ))}
                <b>{METER[d].label}</b>
              </span>
              <span className="difficulty-for">{t.difficulties[d].forWho}</span>
              <span className="difficulty-example">{t.difficulties[d].example}</span>
              <Preview difficulty={d} />
              <span className="difficulty-benefit">{t.difficulties[d].benefit}</span>
              {current === d && <span className="difficulty-now">{t.difficultyNow}</span>}
            </button>
          ))}
        </div>
        {onCancel && (
          <button className="menu-button" onClick={onCancel}>
            {t.difficultyCancel}
          </button>
        )}
      </div>
    </div>
  );
}

/** The choice of how busy the days are (owner, 8 Dec 2026): the second choice, next to how queries are written. */
export function PacePicker({ t, current, onChoose, onCancel }: { t: UiText; current: Pace | null; onChoose: (p: Pace) => void; onCancel?: () => void }) {
  useEffect(() => {
    if (!onCancel) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onCancel();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onCancel]);
  return (
    <div className="menu-screen menu-screen-centre" role="dialog" aria-label={t.paceTitle}>
      <div className="title-card difficulty-card pace-card">
        <h2 className="pause-title">{t.paceTitle}</h2>
        <p className="pause-hint">{current ? t.paceChange : t.paceIntro}</p>
        <div className="pace-options">
          {PACES.map((p, i) => {
            const rules = PACE_RULES[p];
            const facts = t.paceFacts(rules.orders, t.pacePatience[p], t.paceSpeeds[p]);
            return (
              <button key={p} type="button" className={`pace-option pace-${p}${current === p ? ' difficulty-current' : ''}`} onClick={() => onChoose(p)} autoFocus={p === (current ?? 'normal')}>
                <span className="pace-name">{t.paceNames[p]}</span>
                <span className="difficulty-meter" aria-hidden="true">
                  {[0, 1, 2].map((n) => (
                    <i key={n} className={n <= i ? 'on' : ''} />
                  ))}
                </span>
                <span className="pace-for">{t.paceFor[p]}</span>
                <ul className="pace-facts">
                  <li>{facts.customers}</li>
                  <li>{facts.speed}</li>
                  <li>{facts.patience}</li>
                </ul>
                {current === p && <span className="difficulty-now">{t.paceNow}</span>}
              </button>
            );
          })}
        </div>
        {onCancel && (
          <button className="menu-button" onClick={onCancel}>
            {t.paceCancel}
          </button>
        )}
      </div>
    </div>
  );
}

/**
 * A new player's first start: the opening story (StoryScreen, 9.16), which asks for the player's name on the
 * way, then the difficulty choice.
 */
export function StartFlow({
  t,
  lang,
  onChoose,
  onPace,
  onNamed,
}: {
  t: UiText;
  lang: Lang;
  /** Both choices are made: how queries are written, then the pace of the days. */
  onChoose: (d: Difficulty) => void;
  onPace: (p: Pace) => void;
  /** The player typed a name and went on. */
  onNamed: (name: string) => void;
}) {
  const [stage, setStage] = useState<'welcome' | 'story' | 'difficulty' | 'pace'>('welcome');
  const [style, setStyle] = useState<Difficulty | null>(null);
  if (stage === 'pace') {
    return (
      <PacePicker
        t={t}
        current={null}
        onChoose={(p) => {
          onPace(p);
          if (style) onChoose(style);
        }}
      />
    );
  }
  if (stage === 'difficulty') {
    return (
      <DifficultyPicker
        t={t}
        current={null}
        onChoose={(d) => {
          setStyle(d);
          setStage('pace');
        }}
      />
    );
  }
  if (stage === 'welcome') return <WelcomeScreen t={t} onContinue={() => setStage('story')} />;
  return <StoryScreen t={t} lang={lang} onNamed={onNamed} onDone={() => setStage('difficulty')} />;
}
