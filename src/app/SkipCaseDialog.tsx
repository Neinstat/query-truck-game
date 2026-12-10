import { useEffect } from 'react';
import type { UiText } from '../i18n';

/**
 * Skipping the Manager's case costs coins and XP, so it asks first in a proper dialog (owner, 10 Dec 2026: the question squeezed
 * into the window's header looked bad): a title, what it costs, and two clear buttons, the safe one first.
 */
export function SkipCaseDialog({ t, onKeep, onSkip }: { t: UiText; onKeep: () => void; onSkip: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      onKeep();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onKeep]);
  return (
    <div className="skip-dialog-screen" role="alertdialog" aria-label={t.managerSkipTitle}>
      <div className="skip-dialog wood-panel">
        <h3>{t.managerSkipTitle}</h3>
        <p>{t.managerSkipCost}</p>
        <div className="skip-dialog-buttons">
          <button type="button" className="wood-button" onClick={onKeep} autoFocus>
            {t.managerSkipKeep}
          </button>
          <button type="button" className="skip-dialog-yes" onClick={onSkip}>
            {t.managerSkipYes}
          </button>
        </div>
      </div>
    </div>
  );
}
