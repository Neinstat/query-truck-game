import { useEffect, useRef, useState } from 'react';
import type { Lang } from '../sql-core/feedback';
import { CharacterPreview } from './CharacterPreview';
import { LotScene } from './LotScene';
import { cleanName, MAX_NAME } from './playerName';
import type { UiText } from '../i18n';
import { DIFFICULTIES, type Difficulty } from '../sql-core/truck/difficulty';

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

/** The choice of how much of each query the player writes (GAME_DESIGN.md §5). */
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

/** How long each story message stays alone before the next one appears (ms). */
const MESSAGE_MS = 2600;

/**
 * A new player's first start (9.15, owner's design): no game behind it, only a story that arrives message by
 * message like a chat, next to the player's character, and a name to enter before the last step. Then the
 * difficulty choice. The name is what The Manager and the other people in the story call the player.
 */
export function StartFlow({
  t,
  lang,
  onChoose,
  onNamed,
}: {
  t: UiText;
  lang: Lang;
  onChoose: (d: Difficulty) => void;
  /** The player typed a name and went on. */
  onNamed: (name: string) => void;
}) {
  const messages = t.backstory;
  const [shown, setShown] = useState(1);
  const [name, setName] = useState('');
  const [stage, setStage] = useState<'story' | 'lot' | 'difficulty'>('story');
  const chat = useRef<HTMLDivElement>(null);
  const finished = shown >= messages.length;

  useEffect(() => {
    if (finished) return;
    const timer = setTimeout(() => setShown((n) => n + 1), MESSAGE_MS);
    return () => clearTimeout(timer);
  }, [shown, finished]);
  useEffect(() => {
    chat.current?.scrollTo({ top: chat.current.scrollHeight, behavior: 'smooth' });
  }, [shown]);

  if (stage === 'lot') return <LotScene t={t} lang={lang} name={cleanName(name)} onDone={() => setStage('difficulty')} />;
  if (stage === 'difficulty') return <DifficultyPicker t={t} current={null} onChoose={onChoose} />;
  const ready = cleanName(name) !== '';
  const go = () => {
    if (!ready) return;
    onNamed(cleanName(name));
    setStage('lot');
  };
  return (
    <div className="story-screen" role="dialog" aria-label={t.storyTitle}>
      <div className="story-chat" ref={chat} onClick={() => !finished && setShown((n) => n + 1)}>
        {messages.slice(0, shown).map((m, i) => (
          <div key={i} className="story-bubble">
            <p className="story-bubble-title">
              <span aria-hidden="true">{m.icon}</span> {m.title}
            </p>
            <p>{m.text}</p>
          </div>
        ))}
        {finished ? (
          <form
            className="story-name"
            onSubmit={(e) => {
              e.preventDefault();
              go();
            }}
          >
            <label>
              {t.storyNameLabel}
              <input value={name} onChange={(e) => setName(e.target.value)} maxLength={MAX_NAME} placeholder={t.storyNamePlaceholder} autoFocus autoComplete="nickname" />
            </label>
            <button type="submit" className="menu-button menu-button-main" disabled={!ready}>
              {t.storyContinue}
            </button>
          </form>
        ) : (
          <div className="story-actions">
            <button type="button" className="menu-button" onClick={() => setShown((n) => n + 1)}>
              {t.backstoryNext}
            </button>
            <button type="button" className="link-button" onClick={() => setShown(messages.length)}>
              {t.backstorySkip}
            </button>
          </div>
        )}
      </div>
      <aside className="story-card">
        <CharacterPreview label={t.storyYou} />
        <p className="story-card-name">{cleanName(name) || t.storyYou}</p>
      </aside>
    </div>
  );
}
