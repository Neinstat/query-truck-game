import { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import type { UiText } from '../i18n';

const KEY = 'qt-console-tour';

export const consoleTourDone = (): boolean => {
  try {
    return localStorage.getItem(KEY) === 'done';
  } catch {
    return false;
  }
};

type Step = { selector: string; title: keyof UiText; body: keyof UiText };

const STEPS: Step[] = [
  { selector: '.console-panel .task', title: 'ctTaskTitle', body: 'ctTaskBody' },
  { selector: '.console-panel .schema', title: 'ctTablesTitle', body: 'ctTablesBody' },
  { selector: '.console-panel .block-answer, .console-panel .block-tray, .console-panel .fill-blank, .console-panel .editor', title: 'ctInputTitle', body: 'ctInputBody' },
  { selector: '.console-panel .run-button', title: 'ctRunTitle', body: 'ctRunBody' },
];

type Rect = { left: number; top: number; width: number; height: number };

function measure(selector: string): Rect | null {
  const els = [...document.querySelectorAll<HTMLElement>(selector)].filter((e) => e.offsetParent !== null || e.getClientRects().length > 0);
  if (!els.length) return null;
  let l = Infinity, tp = Infinity, r = -Infinity, b = -Infinity;
  for (const e of els) {
    const q = e.getBoundingClientRect();
    l = Math.min(l, q.left); tp = Math.min(tp, q.top); r = Math.max(r, q.right); b = Math.max(b, q.bottom);
  }
  return { left: l, top: tp, width: r - l, height: b - tp };
}

/**
 * The first time a console opens: a step-by-step walk through its parts (owner, 4 Dec 2026). The screen dims to 50% black except
 * the part being explained, which gets a white outline and an arrow. It can be skipped at any time, and is remembered.
 */
export function ConsoleTour({ t, onDone }: { t: UiText; onDone: () => void }) {
  const [i, setI] = useState(0);
  const [rect, setRect] = useState<Rect | null>(null);
  const step = STEPS[i];

  const finish = useCallback(() => {
    try {
      localStorage.setItem(KEY, 'done');
    } catch {
      /* the tour may show again next time */
    }
    onDone();
  }, [onDone]);

  useLayoutEffect(() => {
    document.querySelector(step.selector)?.scrollIntoView({ block: 'nearest' });
    const update = () => setRect(measure(step.selector));
    update();
    const id = window.setInterval(update, 250);
    window.addEventListener('resize', update);
    return () => {
      window.clearInterval(id);
      window.removeEventListener('resize', update);
    };
  }, [step.selector]);

  // A part that is not on screen (a case console has no word cards): skip to the next one.
  useEffect(() => {
    if (rect === null) {
      const id = window.setTimeout(() => (i < STEPS.length - 1 ? setI(i + 1) : finish()), 400);
      return () => window.clearTimeout(id);
    }
  }, [rect, i, finish]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        finish();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [finish]);

  if (!rect) return null;
  const pad = 6;
  const vh = window.innerHeight;
  const below = rect.top + rect.height + 200 < vh;
  const cardTop = below ? Math.min(vh - 190, rect.top + rect.height + pad + 22) : Math.max(8, rect.top - pad - 22 - 170);
  const cardLeft = Math.max(12, Math.min(window.innerWidth - 372, rect.left));
  const last = i === STEPS.length - 1;

  return (
    <div className="ctour" role="dialog" aria-label={t.ctTitle}>
      <div className="ctour-hole" style={{ left: rect.left - pad, top: rect.top - pad, width: rect.width + pad * 2, height: rect.height + pad * 2 }} />
      <div className={below ? 'ctour-arrow ctour-arrow-up' : 'ctour-arrow ctour-arrow-down'} style={{ left: Math.max(20, Math.min(window.innerWidth - 40, rect.left + rect.width / 2)), top: below ? rect.top + rect.height + pad + 2 : rect.top - pad - 24 }} aria-hidden="true" />
      <div className="ctour-card" style={{ left: cardLeft, top: cardTop }}>
        <p className="ctour-count">
          {i + 1} / {STEPS.length}
        </p>
        <p className="ctour-title">{t[step.title] as string}</p>
        <p className="ctour-body">{t[step.body] as string}</p>
        <div className="ctour-buttons">
          <button type="button" className="ctour-skip" onClick={finish}>
            {t.ctSkip}
          </button>
          {i > 0 && (
            <button type="button" className="ctour-back" onClick={() => setI(i - 1)}>
              {t.ctBack}
            </button>
          )}
          <button type="button" className="ctour-next" onClick={() => (last ? finish() : setI(i + 1))}>
            {last ? t.ctDone : t.ctNext}
          </button>
        </div>
      </div>
    </div>
  );
}
