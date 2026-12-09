import { useEffect } from 'react';
import type { UiText } from '../i18n';
import type { Lang } from '../sql-core/feedback';
import { BADGES, badgeHow, badgeName, earnedBadges, streak, type BadgeInput } from '../sql-core/truck/badges';
import { levelFor } from '../sql-core/truck/xp';
import { HelpButton } from './HelpContext';
import { EGGS, eggHint, eggText, eggTitle } from '../sql-core/truck/eggs';

/**
 * The badge page (7.3), opened from the pause menu: badges earned and still to earn, the day
 * streak, and the easter eggs (found ones show their note; the rest show a hint).
 */
export function BadgesScreen({ input, xp, lang, t, onClose }: { input: BadgeInput; xp: number; lang: Lang; t: UiText; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  const earned = new Set(earnedBadges(input));
  const run = streak(input.past);
  const lv = levelFor(xp);
  return (
    <div className="menu-screen shop-screen" role="dialog" aria-label={t.badgesTitle}>
      <div className="shop-window wood-panel">
        <header className="shop-head">
          <div>
            <h2 className="shop-title">{t.badgesTitle}</h2>
            <p className="shop-intro">{t.badgesIntro}</p>
          </div>
          <HelpButton topic="badges" />
          <button type="button" className="shop-close wood-button" onClick={onClose} aria-label={t.shopClose}>
            ✕
          </button>
        </header>
        <div className="shop-body">
          <div className="badge-stats">
            <span>{t.levelLine(lv.level, lang === 'id' ? lv.title.id : lv.title.en, xp, lv.next ? (lang === 'id' ? lv.next.id : lv.next.en) : null, lv.next ? lv.span - lv.into : 0)}</span>
            <span>{run > 0 ? t.badgesStreak(run) : t.badgesNoStreak}</span>
          </div>
          <section className="shop-slot">
            <h3 className="shop-slot-title">🏅 {t.badgesEarned(earned.size, BADGES.length)}</h3>
            <div className="shop-items badge-grid">
              {BADGES.map((b) => (
                <article key={b.id} className={`shop-item badge-item${earned.has(b.id) ? ' shop-item-on' : ' badge-locked'}`}>
                  <div className="shop-thumb badge-icon">{earned.has(b.id) ? b.icon : '🔒'}</div>
                  <div className="shop-info">
                    <strong className="shop-name">{badgeName(b, lang)}</strong>
                    <span className="shop-text">{badgeHow(b, lang)}</span>
                  </div>
                </article>
              ))}
            </div>
          </section>
          <section className="shop-slot">
            <h3 className="shop-slot-title">
              🥚 {t.eggsTitle} · {t.eggsFound(input.eggs.length, EGGS.length)}
            </h3>
            <div className="shop-items badge-grid">
              {EGGS.map((e) => {
                const found = input.eggs.includes(e.id);
                return (
                  <article key={e.id} className={`shop-item badge-item${found ? ' shop-item-on' : ' badge-locked'}`}>
                    <div className="shop-thumb badge-icon">{found ? '🥚' : '❔'}</div>
                    <div className="shop-info">
                      <strong className="shop-name">{found ? eggTitle(e, lang) : t.eggsHidden}</strong>
                      <span className="shop-text">{found ? eggText(e, lang) : eggHint(e, lang)}</span>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
