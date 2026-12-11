import { useEffect } from 'react';
import { Logo } from './Logo';
import type { UiText } from '../i18n';

/** Where players send bugs and read the code. Set `CONTACT_EMAIL` to show an email line as well. */
export const REPO_URL = 'https://github.com/Neinstat/query-truck-game';
export const CONTACT_EMAIL = '';

/**
 * The welcome page (owner's request, 11 Dec 2026): the developer's thank-you before the story on a first start, and
 * again from the title screen ("About"). Wooden board, pixel lettering, four short notes that appear one by one.
 */
export function WelcomeScreen({ t, onContinue, final = true }: { t: UiText; onContinue: () => void; final?: boolean }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') {
        e.preventDefault();
        onContinue();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onContinue]);
  const w = t.welcome;
  return (
    <div className="welcome-screen" role="dialog" aria-label={w.title}>
      <div className="welcome-stars" aria-hidden="true" />
      <div className="wood-panel welcome-card">
        <Logo className="welcome-logo" />
        <p className="welcome-kicker">{w.kicker}</p>
        <h2 className="welcome-title">{w.title}</h2>
        <div className="welcome-notes">
          {w.notes.map((n, i) => (
            <section key={n.head} className="welcome-note" style={{ animationDelay: `${0.35 + i * 0.45}s` }}>
              <span className="welcome-num" aria-hidden="true">{i + 1}</span>
              <div>
                <h3>{n.head}</h3>
                <p>{n.body}</p>
              </div>
            </section>
          ))}
        </div>
        <p className="welcome-links" style={{ animationDelay: `${0.35 + w.notes.length * 0.45}s` }}>
          <a href={REPO_URL} target="_blank" rel="noreferrer">{w.code}</a>
          <a href={`${REPO_URL}/issues`} target="_blank" rel="noreferrer">{w.report}</a>
          {CONTACT_EMAIL && <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>}
        </p>
        <p className="welcome-sign" style={{ animationDelay: `${0.35 + w.notes.length * 0.45}s` }}>{w.sign}</p>
        <button type="button" className="wood-button welcome-go" onClick={onContinue} autoFocus>
          {final ? w.go : w.back}
        </button>
      </div>
    </div>
  );
}
