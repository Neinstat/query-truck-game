import { useEffect, useMemo, useRef, useState } from 'react';
import { sound } from '../audio/sound';
import { GarageGame } from '../game/garage/GarageGame';
import type { Focus } from '../game/garage/garageRules';
import type { UiText } from '../i18n';
import type { Lang } from '../sql-core/feedback';
import { portraitUrl } from './pixel/portraits';
import { drawScene, type PixelScene } from './pixel/scenes';
import { cleanName, DEFAULT_NAME, MAX_NAME, withName } from './playerName';
import { skipTarget, STORY, type Speaker, type StoryScene } from './storyScript';

/** How fast a line types out (ms per letter). */
const TYPE_MS = 24;

/** A pixel-art backdrop: a tiny canvas scaled up with sharp pixels. */
function PixelBackdrop({ scene }: { scene: PixelScene }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (canvas.current) drawScene(canvas.current, scene);
  }, [scene]);
  return <canvas className="story-pixel-scene" ref={canvas} aria-hidden="true" />;
}

/** The 3D garage behind the story's last scene; the camera turns to whoever talks. */
function GarageBackdrop({ focus }: { focus: Focus }) {
  const host = useRef<HTMLDivElement>(null);
  const game = useRef<GarageGame | null>(null);
  useEffect(() => {
    const el = host.current;
    if (!el) return;
    try {
      const g = new GarageGame(el);
      game.current = g;
      return () => {
        g.dispose();
        game.current = null;
      };
    } catch {
      return undefined; // no WebGL: the story still reads on the plain background
    }
  }, []);
  useEffect(() => game.current?.setFocus(focus), [focus]);
  return <div className="story-garage" ref={host} aria-hidden="true" />;
}

/**
 * The opening story (9.16, owner's request 29 Nov 2026), replacing the chat story and the truck lot: a pixel-art
 * visual novel. One line at a time with the speaker's pixel portrait, typed out, and nothing moves on by
 * itself: click, tap, Space, Enter or E. The player gives their name and picks a reply to Grandpa along the
 * way. It ends in Grandpa's garage (3D), where he gives the player the truck.
 */
export function StoryScreen({ t, lang, onNamed, onDone }: { t: UiText; lang: Lang; onNamed: (name: string) => void; onDone: () => void }) {
  const beats = STORY[lang];
  const [index, setIndex] = useState(0);
  const [typed, setTyped] = useState(0);
  const [name, setName] = useState('');
  const [named, setNamed] = useState(false);
  /** The reply picked at a choice: the speaker's answer is shown next. */
  const [reply, setReply] = useState<number | null>(null);
  const beat = beats[Math.min(index, beats.length - 1)];
  const playerName = cleanName(name) || DEFAULT_NAME;
  const text = withName(reply !== null && beat.kind === 'choice' ? beat.replies[reply].answer : beat.text, playerName);
  const done = typed >= text.length;
  const asking = done && beat.kind === 'name' && !named;
  const choosing = done && beat.kind === 'choice' && reply === null;

  // Type the line out, a soft blip every few letters.
  useEffect(() => {
    if (done) return;
    const timer = setTimeout(() => {
      setTyped((n) => n + 1);
      if (typed % 3 === 0 && text[typed] !== ' ') sound.play('talk');
    }, TYPE_MS);
    return () => clearTimeout(timer);
  }, [typed, done, text]);

  const finish = () => {
    sound.play('click');
    onDone();
  };
  const goTo = (i: number) => {
    setReply(null);
    setTyped(0);
    if (i >= beats.length) finish();
    else setIndex(i);
  };
  /** Click, tap or key: finish the line, or go on. */
  const advance = () => {
    if (!done) return setTyped(text.length);
    if (asking || choosing) return;
    goTo(index + 1);
  };
  const pick = (i: number) => {
    if (beat.kind !== 'choice') return;
    sound.play('click');
    setReply(i);
    setTyped(0);
  };
  const submitName = () => {
    const clean = cleanName(name);
    if (!clean) return;
    onNamed(clean);
    setNamed(true);
    goTo(index + 1);
  };
  const skip = () => goTo(skipTarget(beats, index, named));

  const keys = useRef({ advance, pick, choosing, asking });
  keys.current = { advance, pick, choosing, asking };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || keys.current.asking) return; // typing the name: the input has the keys
      const k = keys.current;
      if (k.choosing) {
        const n = Number(e.key);
        if (n >= 1 && n <= 9) {
          e.preventDefault();
          k.pick(n - 1);
        }
        return;
      }
      if (e.key === ' ' || e.key === 'Enter' || e.code === 'KeyE') {
        e.preventDefault();
        k.advance();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const speakerName = (who: Speaker) => (who === 'you' ? playerName : who === 'grandpa' ? t.storyGrandpa : who === 'manager' ? t.storyManager : '');
  const portrait = useMemo(() => (beat.who === 'narrator' ? '' : portraitUrl(beat.who)), [beat.who]);
  const scene: StoryScene = beat.scene;
  const focus: Focus = beat.who === 'grandpa' || beat.who === 'manager' ? beat.who : 'truck';
  const shownText = text.slice(0, typed);

  return (
    <div className="story-screen" role="dialog" aria-label={t.storyTitle}>
      <div className="story-backdrop" key={scene === 'garage' ? 'garage' : 'pixel'}>
        {scene === 'garage' ? <GarageBackdrop focus={focus} /> : <PixelBackdrop scene={scene} />}
      </div>
      <p className="story-place">{t.storyPlaces[scene]}</p>
      <button type="button" className="story-skip" onClick={skip}>
        {t.storySkip} ⏭
      </button>
      <div className={`story-box${beat.who === 'narrator' ? ' story-box-narrator' : ''}`} onClick={advance}>
        {portrait && <img className={`story-portrait story-portrait-${beat.who}`} src={portrait} alt="" width={64} height={64} />}
        <div className="story-body">
          {beat.who !== 'narrator' && <span className={`story-speaker story-speaker-${beat.who}`}>{speakerName(beat.who)}</span>}
          {reply !== null && beat.kind === 'choice' && <p className="story-you-said">“{beat.replies[reply].label}”</p>}
          <p className="story-line" aria-live="polite">
            {shownText}
            <span className="story-rest" aria-hidden="true">
              {text.slice(typed)}
            </span>
          </p>
          {asking && (
            <form
              className="story-name"
              onClick={(e) => e.stopPropagation()}
              onSubmit={(e) => {
                e.preventDefault();
                submitName();
              }}
            >
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={MAX_NAME}
                placeholder={t.storyNamePlaceholder}
                aria-label={t.storyNameLabel}
                autoFocus
                autoComplete="nickname"
              />
              <button type="submit" className="story-button" disabled={!cleanName(name)}>
                {t.storyContinue} ▸
              </button>
            </form>
          )}
          {choosing && beat.kind === 'choice' && (
            <div className="story-replies" onClick={(e) => e.stopPropagation()}>
              {beat.replies.map((r, i) => (
                <button key={r.label} type="button" className="story-reply" onClick={() => pick(i)}>
                  <kbd>{i + 1}</kbd> {r.label}
                </button>
              ))}
            </div>
          )}
          {done && !asking && !choosing && (
            <p className="story-hint">
              <span>{t.storyHint}</span>
              <span className="story-next" aria-hidden="true">
                ▼
              </span>
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
