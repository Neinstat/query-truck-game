import { useEffect, useState } from 'react';
import type { UiText } from '../i18n';
import type { Lang } from '../sql-core/feedback';
import { sound } from '../audio/sound';
import { getLook, LOOK_MAX, LOOK_MIN, setLook } from '../game/truck/lookSettings';
import { getGraphics, GRAPHICS, setGraphics } from '../game/truck/graphicsSettings';
import { LangSwitch } from './Menus';

/**
 * The settings, as one tidy list (owner, 11 Dec 2026: the top of the page was confusing, sound, language and the rest side by side with
 * no order). Every setting is one row in one card: its name (and a short note when it needs one) on the left, its control on the right, the
 * same pattern all the way down: Language, Sound (switch, volume, the mix behind a row of its own), Graphics, Mouse speed.
 */
function Row({ label, note, children }: { label: string; note?: string; children: React.ReactNode }) {
  return (
    <div className="srow">
      <div className="srow-text">
        <span className="srow-label">{label}</span>
        {note && <small>{note}</small>}
      </div>
      <div className="srow-control">{children}</div>
    </div>
  );
}

export function SettingsPanel({ lang, setLang, t }: { lang: Lang; setLang: (l: Lang) => void; t: UiText }) {
  const [, redraw] = useState(0);
  const [mix, setMix] = useState(false);
  const [look, setLookState] = useState(getLook);
  const [graphics, setGraphicsState] = useState(getGraphics);
  useEffect(() => sound.subscribe(() => redraw((n) => n + 1)), []);
  const channel = (label: string, key: 'music' | 'ambience' | 'effects') => (
    <Row key={key} label={label}>
      <input type="range" min={0} max={100} value={Math.round(sound.mix(key) * 100)} disabled={sound.muted} aria-label={label} onChange={(e) => sound.setMix(key, Number(e.target.value) / 100)} />
    </Row>
  );
  return (
    <section className="spanel" aria-label={t.settingsTitle}>
      <Row label={t.language}>
        <LangSwitch lang={lang} setLang={setLang} t={t} />
      </Row>

      <Row label={t.soundLabel}>
        <button
          type="button"
          role="switch"
          aria-checked={!sound.muted}
          aria-label={t.soundLabel}
          className={sound.muted ? 'sswitch' : 'sswitch on'}
          onClick={() => {
            sound.start();
            sound.setMuted(!sound.muted);
          }}
        >
          <i aria-hidden="true" />
          <b>{sound.muted ? t.soundOff : t.soundOn}</b>
        </button>
      </Row>
      <Row label={t.volume}>
        <input type="range" min={0} max={100} value={Math.round(sound.volume * 100)} disabled={sound.muted} aria-label={t.volume} onChange={(e) => sound.setVolume(Number(e.target.value) / 100)} />
      </Row>
      <button type="button" className="srow srow-more" aria-expanded={mix} onClick={() => setMix((o) => !o)}>
        <span className="srow-label">{t.soundMixRow}</span>
        <span aria-hidden="true">{mix ? '▾' : '▸'}</span>
      </button>
      {mix && (
        <div className="srow-sub">
          {channel(t.soundMusic, 'music')}
          {channel(t.soundAmbience, 'ambience')}
          {channel(t.soundEffects, 'effects')}
        </div>
      )}

      <Row label={t.graphicsLabel} note={t.graphicsHints[graphics]}>
        <div className="lang-switch menu-lang" role="group" aria-label={t.graphicsLabel}>
          {GRAPHICS.map((g) => (
            <button
              key={g}
              type="button"
              className={g === graphics ? 'lang-button active' : 'lang-button'}
              aria-pressed={g === graphics}
              onClick={() => {
                setGraphics(g);
                setGraphicsState(g);
              }}
            >
              {t.graphicsNames[g]}
            </button>
          ))}
        </div>
      </Row>

      <Row label={t.settingsLook}>
        <span className="srow-slider">
          <input
            type="range"
            min={LOOK_MIN}
            max={LOOK_MAX}
            step={0.1}
            value={look}
            aria-label={t.settingsLook}
            onChange={(e) => {
              setLook(Number(e.target.value));
              setLookState(getLook());
            }}
          />
          <b>×{look.toFixed(1)}</b>
        </span>
      </Row>
    </section>
  );
}
