import { useEffect, useMemo, useRef, useState } from 'react';
import type { UiText } from '../i18n';
import type { Lang } from '../sql-core/feedback';
import { LotGame } from '../game/lot/LotGame';
import { SIDES, stageFor } from '../game/lot/lotRules';
import { TruckBridge } from '../game/truck/bridge';
import { isTouchOnly } from './InfoScreens';
import { LOT_TALK, type LotReply, type LotTalk as LotTalkScript } from './lotScript';
import { withName } from './playerName';
import { TouchControls } from './TouchControls';

/** What the player had saved before buying the truck: it all goes (the game then starts from a plain 0 coins). */
const SAVINGS = 2500;

/**
 * The truck lot (9.15b, owner's design): a place apart from the game's map where a new player meets the
 * seller, walks round the old truck and pays for it, and only then the game begins.
 */
export function LotScene({ t, lang, name, onDone }: { t: UiText; lang: Lang; name: string; onDone: () => void }) {
  const host = useRef<HTMLDivElement>(null);
  const [hostEl, setHostEl] = useState<HTMLDivElement | null>(null);
  const bridge = useMemo(() => new TruckBridge(), []);
  const touch = useMemo(isTouchOnly, []);
  const [near, setNear] = useState(false);
  const [visited, setVisited] = useState<boolean[]>(SIDES.map(() => false));
  const [talked, setTalked] = useState(false);
  const [paid, setPaid] = useState(false);
  /** The talk that is open; the script is frozen when it opens, so a reply that moves the story on does not swap it. */
  const [active, setActive] = useState<LotTalkScript | null>(null);
  const talking = active !== null;
  const game = useRef<LotGame | null>(null);
  const scriptNow = useRef<LotTalkScript>(LOT_TALK[lang].greet);
  const state = useRef({ near, talking, paid });
  state.current = { near, talking, paid };

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    setHostEl(el);
    try {
      const g = new LotGame(el, bridge, {
        onNear: setNear,
        onInspected: setVisited,
        onUse: () => {
          if (state.current.near && !state.current.talking && !state.current.paid) setActive(scriptNow.current);
        },
      });
      game.current = g;
      return () => g.dispose();
    } catch {
      return undefined; // no WebGL: the skip button still works
    }
  }, [bridge]);
  useEffect(() => game.current?.setPaused(talking || paid), [talking, paid]);

  const seen = visited.filter(Boolean).length;
  const stage = stageFor(talked, seen, paid);
  scriptNow.current = LOT_TALK[lang][stage];
  const objective = !talked ? t.lotObjectiveGreet : seen < SIDES.length ? t.lotObjectiveLook(seen, SIDES.length) : t.lotObjectiveOffer;

  const pick = (reply: LotReply) => {
    if (reply.effect === 'talked') setTalked(true);
    if (reply.effect === 'pay') setPaid(true);
  };

  return (
    <div className="lot-screen" role="dialog" aria-label={t.lotTitle}>
      <div className="lot-world" ref={host} />
      <div className="crosshair" aria-hidden="true" />
      <div className="lot-hud">
        <p className="lot-objective">📍 {objective}</p>
        <p className="lot-savings">
          {t.lotSavings} <strong>🪙 {(paid ? 0 : SAVINGS).toLocaleString(lang === 'id' ? 'id-ID' : 'en-US')}</strong>
        </p>
      </div>
      <button className="lot-skip link-button" onClick={onDone}>
        {t.lotSkip}
      </button>
      {near && !talking && !paid && <p className="lot-prompt">{touch ? t.lotPromptTouch : t.lotPrompt}</p>}
      {active && (
        <LotTalk
          speaker={t.lotSeller}
          script={active}
          name={name}
          onPick={pick}
          onClose={() => {
            setActive(null);
            if (paid) onDone();
          }}
          closeLabel={t.dialogueClose}
          nextLabel={t.backstoryNext}
        />
      )}
      {touch && !talking && !paid && <TouchControls bridge={bridge} t={t} canvasParent={hostEl} />}
    </div>
  );
}

/** One talk: the lines one by one, then the replies. Space, Enter or E for the next line; 1–2 to reply. */
function LotTalk({
  speaker,
  script,
  name,
  onPick,
  onClose,
  closeLabel,
  nextLabel,
}: {
  speaker: string;
  script: { lines: string[]; replies: LotReply[] };
  name: string;
  onPick: (r: LotReply) => void;
  onClose: () => void;
  closeLabel: string;
  nextLabel: string;
}) {
  const [step, setStep] = useState(0);
  const [reply, setReply] = useState<LotReply | null>(null);
  const choosing = step >= script.lines.length && !reply;
  const choose = (r: LotReply) => {
    setReply(r);
    onPick(r);
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const next = e.key === ' ' || e.key === 'Enter' || e.code === 'KeyE';
      if (e.key === 'Escape') onClose();
      else if (choosing) {
        const n = Number(e.key);
        if (n >= 1 && n <= script.replies.length) choose(script.replies[n - 1]);
      } else if (reply && next) {
        e.preventDefault();
        onClose();
      } else if (next) {
        e.preventDefault();
        setStep((s) => s + 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [choosing, reply, script]);
  const line = reply ? reply.answer : script.lines[Math.min(step, script.lines.length - 1)];
  return (
    <div className="talk-box lot-talk" role="dialog" aria-label={speaker}>
      <div className="talk-head">
        <p className="talk-speaker">{speaker}</p>
        <button className="close-button" onClick={onClose} aria-label={closeLabel}>
          ✕
        </button>
      </div>
      <p className="talk-line">{withName(line, name)}</p>
      {choosing ? (
        <div className="talk-replies">
          {script.replies.map((r, i) => (
            <button key={r.label} className="talk-reply" onClick={() => choose(r)}>
              {i + 1}. {r.label}
            </button>
          ))}
        </div>
      ) : (
        <button className="menu-button menu-button-main talk-next" onClick={() => (reply ? onClose() : setStep((s) => s + 1))}>
          {nextLabel}
        </button>
      )}
    </div>
  );
}
