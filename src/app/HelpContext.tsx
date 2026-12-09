import { createContext, useContext } from 'react';
import type { HelpTopic } from './help';

/** Lets any window open its own help card (help.ts) from a "?" button; the game provides it (TruckApp). */
export type HelpApi = { open: (topic: HelpTopic) => void; lang: 'en' | 'id'; touch: boolean; lessons?: (concept?: string) => void };
export const HelpContext = createContext<HelpApi | null>(null);

/** The "?" button in the corner of a window (owner, 8 Dec 2026: nobody could find H). Shows the H key on a computer. */
export function HelpButton({ topic }: { topic: HelpTopic }) {
  const api = useContext(HelpContext);
  if (!api) return null;
  const label = api.lang === 'id' ? 'Bantuan' : 'Help';
  return (
    <button type="button" className="help-button" onClick={() => api.open(topic)} title={`${label} (H)`} aria-label={label}>
      <span aria-hidden="true">?</span>
      <b>{label}</b>
      {!api.touch && <kbd className="hud-key">H</kbd>}
    </button>
  );
}

/** Opens the lessons window (every lesson taught so far, and what opens later) from any window; `concept` is the one to show first. */
export function LessonsButton({ concept }: { concept?: string }) {
  const api = useContext(HelpContext);
  if (!api?.lessons) return null;
  const label = api.lang === 'id' ? 'Jurnal' : 'Journal';
  return (
    <button type="button" className="help-button lessons-button" onClick={() => api.lessons?.(concept)} title={label}>
      <span aria-hidden="true">📘</span>
      <b>{label}</b>
    </button>
  );
}
