import { useEffect, useLayoutEffect, useState } from 'react';
import type { Lang } from '../sql-core/feedback';
import { helpFor, type HelpTopic } from './help';
import type { Difficulty } from '../sql-core/truck/difficulty';

type Rect = { left: number; top: number; width: number; height: number };

/** The first visible match of every part of a comma-separated selector, joined into one box (null when none is on screen). */
function measure(selector: string): Rect | null {
  let l = Infinity, tp = Infinity, r = -Infinity, b = -Infinity;
  for (const part of selector.split(',')) {
    const el = [...document.querySelectorAll<HTMLElement>(part.trim())].find((e) => e.getClientRects().length > 0);
    if (!el) continue;
    const q = el.getBoundingClientRect();
    l = Math.min(l, q.left); tp = Math.min(tp, q.top); r = Math.max(r, q.right); b = Math.max(b, q.bottom);
  }
  return l === Infinity ? null : { left: l, top: tp, width: r - l, height: b - tp };
}

/**
 * The help for a feature, walked through step by step on the real screen (owner, 7 Dec 2026): the screen dims to 50% black
 * except the part being explained, which gets a white outline and an arrow. A step with no part to point at (a general point) is
 * a card in the middle of the dimmed screen. It can be skipped at any time, and H opens it again.
 */
export function HelpTour({ topic, lang, difficulty, onClose }: { topic: HelpTopic; lang: Lang; /** How the player writes queries: the points about the answer area follow it. */ difficulty?: Difficulty; onClose: () => void }) {
  const text = helpFor(lang, difficulty)[topic];
  const steps: { head: string; text: string; selector?: string }[] = [{ head: `${text.icon} ${text.title}`, text: text.intro }, ...text.items];
  const [i, setI] = useState(0);
  const [rect, setRect] = useState<Rect | null>(null);
  const step = steps[i];
  const last = i === steps.length - 1;
  const words =
    lang === 'id'
      ? { skip: 'Lewati', back: 'Kembali', next: 'Lanjut', done: 'Mengerti', again: 'H membuka bantuan ini lagi.' }
      : { skip: 'Skip', back: 'Back', next: 'Next', done: 'Got it', again: 'H opens this help again.' };

  useLayoutEffect(() => {
    const selector = step.selector;
    if (!selector) return setRect(null);
    document.querySelector(selector.split(',')[0].trim())?.scrollIntoView({ block: 'nearest' });
    const update = () => setRect(measure(selector));
    update();
    const id = window.setInterval(update, 250);
    window.addEventListener('resize', update);
    return () => {
      window.clearInterval(id);
      window.removeEventListener('resize', update);
    };
  }, [step.selector]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const stop = () => {
        e.preventDefault();
        e.stopImmediatePropagation();
      };
      if (e.code === 'KeyH' || e.key === 'Escape') {
        stop();
        if (!e.repeat) onClose();
      } else if (e.key === 'Enter' || e.key === 'ArrowRight') {
        stop();
        if (!e.repeat) (last ? onClose() : setI((n) => n + 1));
      } else if (e.key === 'ArrowLeft') {
        stop();
        setI((n) => Math.max(0, n - 1));
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose, last]);

  const pad = 6;
  const vh = window.innerHeight;
  const vw = window.innerWidth;
  const cardW = Math.min(400, vw - 24);
  let cardStyle: React.CSSProperties;
  let below = true;
  if (rect) {
    below = rect.top + rect.height + 230 < vh || rect.top < 240;
    const top = below ? Math.min(vh - 230, rect.top + rect.height + pad + 22) : Math.max(8, rect.top - pad - 22 - 210);
    cardStyle = { left: Math.max(12, Math.min(vw - cardW - 12, rect.left)), top, width: cardW };
  } else {
    cardStyle = { left: Math.max(12, (vw - cardW) / 2), top: Math.max(12, vh / 2 - 130), width: cardW };
  }

  return (
    <div className="ctour" role="dialog" aria-label={text.title}>
      {rect ? (
        <>
          <div className="ctour-hole" style={{ left: rect.left - pad, top: rect.top - pad, width: rect.width + pad * 2, height: rect.height + pad * 2 }} />
          <div
            className={below ? 'ctour-arrow ctour-arrow-up' : 'ctour-arrow ctour-arrow-down'}
            style={{ left: Math.max(20, Math.min(vw - 40, rect.left + rect.width / 2)), top: below ? rect.top + rect.height + pad + 2 : rect.top - pad - 24 }}
            aria-hidden="true"
          />
        </>
      ) : (
        <div className="ctour-dim" />
      )}
      <div className="ctour-card" style={cardStyle}>
        <p className="ctour-count">
          {i + 1} / {steps.length}
        </p>
        <p className="ctour-title">{step.head}</p>
        <p className="ctour-body">{step.text}</p>
        {i === 0 && <p className="ctour-again">{words.again}</p>}
        <div className="ctour-buttons">
          <button type="button" className="ctour-skip" onClick={onClose}>
            {words.skip}
          </button>
          {i > 0 && (
            <button type="button" className="ctour-back" onClick={() => setI(i - 1)}>
              {words.back}
            </button>
          )}
          <button type="button" className="ctour-next" onClick={() => (last ? onClose() : setI(i + 1))} autoFocus>
            {last ? words.done : words.next}
          </button>
        </div>
      </div>
    </div>
  );
}
