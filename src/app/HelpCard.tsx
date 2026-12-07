import { useEffect } from 'react';
import type { Lang } from '../sql-core/feedback';
import { helpFor, type HelpTopic } from './help';

/**
 * A help card for what is on screen (owner, 7 Dec 2026): what the feature is and how it differs from the others. It opens the
 * first time a new feature is used and any time on H; H, Esc, Enter or the button close it.
 */
export function HelpCard({ topic, lang, onClose, touch = false }: { topic: HelpTopic; lang: Lang; onClose: () => void; touch?: boolean }) {
  const text = helpFor(lang)[topic];
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'KeyH' || e.key === 'Escape' || e.key === 'Enter') {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (!e.repeat) onClose();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);
  const close = lang === 'id' ? 'Mengerti' : 'Got it';
  const again = lang === 'id' ? 'Tekan H kapan saja untuk membuka bantuan ini lagi.' : 'Press H any time to open this help again.';
  return (
    <div className="help-screen" role="dialog" aria-label={text.title}>
      <div className="help-card wood-panel">
        <p className="help-title">
          <span aria-hidden="true">{text.icon}</span> {text.title}
        </p>
        <p className="help-intro">{text.intro}</p>
        <dl className="help-items">
          {text.items.map((item) => (
            <div key={item.head} className="help-item">
              <dt>{item.head}</dt>
              <dd>{item.text}</dd>
            </div>
          ))}
        </dl>
        <div className="help-foot">
          {!touch && <span className="help-again">{again}</span>}
          <button type="button" className="wood-button help-close" onClick={onClose} autoFocus>
            {close}
          </button>
        </div>
      </div>
    </div>
  );
}
