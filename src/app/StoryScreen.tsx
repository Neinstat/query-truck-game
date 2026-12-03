import { useEffect, useMemo, useRef, useState } from 'react';
import { sound } from '../audio/sound';
import { GarageGame } from '../game/garage/GarageGame';
import type { Focus, Stage } from '../game/garage/garageRules';
import type { UiText } from '../i18n';
import type { Lang } from '../sql-core/feedback';
import { portraitUrl } from './pixel/portraits';
import { drawScene, LETTER_RECT, SCENE_H, SCENE_PHASE, SCENE_W, type PixelScene } from './pixel/scenes';
import { cleanName, DEFAULT_NAME, MAX_NAME, withName } from './playerName';
import { skipTarget, STORY, type Speaker, type StoryScene } from './storyScript';

/** How fast a line types out (ms per letter). */
const TYPE_MS = 24;

/**
 * A pixel-art backdrop: a tiny canvas scaled up with sharp pixels and **redrawn eight times a second** (stepped, like
 * the rest of the pixel art). The office eases from afternoon to night as the story moves on; colleagues walk and
 * leave, the clock runs, the spreadsheet scrolls and the phone rings when Grandpa calls. `onLetter` makes the letter
 * in the morning picture tappable.
 */
function PixelBackdrop({ scene, ringing, onLetter, letterLabel }: { scene: PixelScene; ringing: boolean; onLetter?: () => void; letterLabel: string }) {
  const host = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [box, setBox] = useState({ w: 0, h: 0 });
  const live = useRef({ phase: SCENE_PHASE[scene], time: 0, scene, ringing });
  live.current.scene = scene;
  live.current.ringing = ringing;
  useEffect(() => {
    const draw = () => {
      const l = live.current;
      l.time += 0.125;
      l.phase += (SCENE_PHASE[l.scene] - l.phase) * 0.06; // the day moves on slowly
      if (Math.abs(SCENE_PHASE[l.scene] - l.phase) < 0.004) l.phase = SCENE_PHASE[l.scene];
      if (canvas.current) drawScene(canvas.current, l.scene, { phase: l.phase, time: l.time, ringing: l.ringing });
    };
    draw();
    const timer = setInterval(draw, 125);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    const el = host.current;
    if (!el) return;
    const measure = () => setBox({ w: el.clientWidth, h: el.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  // The picture covers the screen (cropped, not stretched): find where the letter lands.
  const scale = Math.max(box.w / SCENE_W, box.h / SCENE_H) || 1;
  const left = (box.w - SCENE_W * scale) / 2 + LETTER_RECT.x * scale;
  const top = (box.h - SCENE_H * scale) / 2 + LETTER_RECT.y * scale;
  return (
    <div className="story-pixel-host" ref={host}>
      <canvas className="story-pixel-scene" ref={canvas} aria-hidden="true" />
      {onLetter && scene === 'office-morning' && box.w > 0 && (
        <button type="button" className="story-hotspot" style={{ left, top, width: LETTER_RECT.w * scale, height: LETTER_RECT.h * scale }} onClick={onLetter} aria-label={letterLabel} />
      )}
    </div>
  );
}

/** The 3D garage behind the story's last scene; the camera turns to whoever talks. */
function GarageBackdrop({ focus, stage }: { focus: Focus; stage: Stage }) {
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
  useEffect(() => game.current?.setStage(stage), [stage]);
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
  /** The resignation letter is open to read. */
  const [letterOpen, setLetterOpen] = useState(false);
  /** Seconds on the phone with Grandpa (counted while the call lasts). */
  const [callSeconds, setCallSeconds] = useState(0);
  const beat = beats[Math.min(index, beats.length - 1)];
  const playerName = cleanName(name) || DEFAULT_NAME;
  const text = withName(reply !== null && beat.kind === 'choice' ? beat.replies[reply].answer : beat.text, playerName);
  const done = typed >= text.length;
  const asking = done && beat.kind === 'name' && !named;
  const choosing = done && beat.kind === 'choice' && reply === null;

  const onCall = beat.phone === 'call';
  useEffect(() => {
    if (!onCall) return;
    const timer = setInterval(() => setCallSeconds((n) => n + 1), 1000);
    return () => clearInterval(timer);
  }, [onCall]);
  useEffect(() => {
    if (!letterOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        e.stopPropagation();
        setLetterOpen(false);
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [letterOpen]);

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
    if (letterOpen) return;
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
  const focus: Focus = beat.look ?? (beat.who === 'grandpa' || beat.who === 'manager' ? beat.who : 'truck');
  // The meeting's stage carries on from the last beat that names one.
  const stage: Stage = useMemo(() => {
    for (let i = Math.min(index, beats.length - 1); i >= 0; i--) {
      const s = beats[i].stage;
      if (s) return s;
    }
    return 'start';
  }, [beats, index]);
  const shownText = text.slice(0, typed);

  return (
    <div className={`story-screen${scene === 'garage' ? ' story-screen-garage' : ''}`} role="dialog" aria-label={t.storyTitle}>
      {beat.hint === 'look' && <div className="story-look-hint">{t.storyLookHint}</div>}
      <div className="story-backdrop" key={scene === 'garage' ? 'garage' : 'pixel'}>
        {scene === 'garage' ? <GarageBackdrop focus={focus} stage={stage} /> : <PixelBackdrop scene={scene} ringing={beat.phone === 'ring'} onLetter={beat.inspect === 'letter' ? () => setLetterOpen(true) : undefined} letterLabel={t.storyLetterTitle} />}
      </div>
      {beat.phone && (
        <div className={`story-phone story-phone-${beat.phone}`} role="status">
          <img src={portraitUrl('grandpa')} alt="" width={40} height={40} />
          <span>
            <strong>{t.storyGrandpa}</strong>
            <small>{beat.phone === 'ring' ? t.storyCallRinging : `${t.storyCallOn} · ${Math.floor(callSeconds / 60)}:${String(callSeconds % 60).padStart(2, '0')}`}</small>
          </span>
        </div>
      )}
      {beat.inspect === 'letter' && <p className="story-look-hint">📄 {t.storyLetterHint}</p>}
      {letterOpen && (
        <div className="story-letter-wrap" onClick={() => setLetterOpen(false)}>
          <div className="story-letter" role="dialog" aria-label={t.storyLetterTitle} onClick={(e) => e.stopPropagation()}>
            <h2>{t.storyLetterTitle}</h2>
            <p>{t.storyLetter(playerName)}</p>
            <button type="button" className="story-button" onClick={() => setLetterOpen(false)} autoFocus>
              {t.storyLetterClose}
            </button>
          </div>
        </div>
      )}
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
