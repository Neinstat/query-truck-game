import { useEffect, useRef, useState } from 'react';
import { RISO } from '../game/art/riso';
import type { TruckLookInput } from '../game/truck/look';
import { DEFAULT_LOOK } from '../game/truck/look';
import { PLACES } from '../sql-core/truck/places';
import { Curriculum } from './Curriculum';
import { ShowroomViewer } from './ShowroomViewer';
import { LOOK_SLOTS, SECTIONS, sectionById, tierLook, type SectionId } from './showroom';

type Labels = { text: string; x: number; y: number; sub: boolean; section: SectionId }[];

const COLOURS = ['red', 'teal', 'mustard', 'blue', 'green', 'purple', 'orange', 'pink'].filter((c) => c in RISO);

/**
 * The showroom (`?showroom`): a developer-only page, a second "world" next to the game. It loads no game,
 * no database and no SQL engine, so it is light. One flat floor holds the truck, customers, characters and
 * places in rows; the SQL curriculum is a page of its own. Drag to look round, right-drag or Shift-drag to
 * slide, wheel to zoom, WASD to move, Q/E up and down.
 */
export function Showroom() {
  const host = useRef<HTMLDivElement>(null);
  const viewer = useRef<ShowroomViewer | null>(null);
  const [section, setSection] = useState<SectionId>('trucks');
  const [labels, setLabels] = useState<Labels>([]);
  const [look, setLook] = useState<TruckLookInput>({ ...DEFAULT_LOOK });
  const [mode, setMode] = useState<'outside' | 'inside'>('outside');
  const [error, setError] = useState<string | null>(null);
  const info = sectionById(section);

  useEffect(() => {
    if (!host.current) return;
    try {
      const v = new ShowroomViewer(host.current);
      viewer.current = v;
      v.onLabels = setLabels;
      return () => {
        v.dispose();
        viewer.current = null;
      };
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);

  const go = (id: SectionId) => {
    setSection(id);
    setMode('outside');
    viewer.current?.setPaused(id === 'curriculum');
    viewer.current?.goTo(id);
  };
  const change = (next: TruckLookInput) => {
    setLook(next);
    viewer.current?.setLook(next);
  };

  return (
    <div className="sr-root">
      <nav className="sr-side">
        <h1>Showroom</h1>
        <p className="sr-sub">Developer view. The game is not running.</p>
        {SECTIONS.map((s) => (
          <button key={s.id} className={s.id === section ? 'on' : ''} onClick={() => go(s.id)}>
            {s.title}
          </button>
        ))}
        {section === 'places' &&
          PLACES.map((pl, i) => (
            <button key={pl.id} className="sub" onClick={() => viewer.current?.goToPlace(i)}>
              {pl.icon} {pl.name.en}
            </button>
          ))}
        <p className="sr-sub">{info.hint}</p>
        <a href="./?dev">← Back to the game (?dev)</a>
        <p className="sr-keys">
          Drag: look · right-drag / Shift-drag: slide · wheel: zoom · WASD: move · Q/E: down/up · Shift: faster
        </p>
      </nav>

      <div className="sr-stage" style={{ display: section === 'curriculum' ? 'none' : undefined }}>
        <div ref={host} className="sr-canvas" />
        <div className="sr-labels">
          {labels.map((l, i) => (
            <span key={i} className={l.sub ? 'sub' : ''} style={{ left: l.x, top: l.y }}>
              {l.text}
            </span>
          ))}
        </div>
        {error && <p className="sr-error">3D could not start: {error}</p>}
        {section === 'trucks' && (
          <aside className="sr-panel">
            <div className="sr-row">
              <button className={mode === 'outside' ? 'on' : ''} onClick={() => (setMode('outside'), viewer.current?.setMode('outside'))}>
                Outside
              </button>
              <button className={mode === 'inside' ? 'on' : ''} onClick={() => (setMode('inside'), viewer.current?.setMode('inside'))}>
                Inside
              </button>
            </div>
            {mode === 'inside' && (
              <div className="sr-row">
                {(
                  [
                    ['Window', 0],
                    ['Back', Math.PI],
                    ['Left', Math.PI / 2],
                    ['Door', -Math.PI / 2],
                  ] as const
                ).map(([name, yaw]) => (
                  <button key={name} onClick={() => viewer.current?.setMode('inside', yaw)}>
                    {name}
                  </button>
                ))}
              </div>
            )}
            <div className="sr-row">
              <button onClick={() => change(tierLook(false))}>All shabby</button>
              <button onClick={() => change({ ...DEFAULT_LOOK })}>Start look</button>
              <button onClick={() => change(tierLook(true))}>All bought</button>
            </div>
            {LOOK_SLOTS.map((s) => (
              <label key={s.key}>
                {s.label}
                <select
                  value={String(look[s.key] ?? 0)}
                  onChange={(e) => change({ ...look, [s.key]: Number(e.target.value) })}
                >
                  {Array.from({ length: s.max + 1 }, (_, i) => (
                    <option key={i} value={i}>
                      tier {i}
                    </option>
                  ))}
                </select>
              </label>
            ))}
            {(['paint', 'awning'] as const).map((k) => (
              <label key={k}>
                {k === 'paint' ? 'Paint' : 'Awning'}
                <select value={String(look[k] ?? DEFAULT_LOOK[k])} onChange={(e) => change({ ...look, [k]: e.target.value })}>
                  {COLOURS.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>
            ))}
          </aside>
        )}
      </div>
      {section === 'curriculum' && <Curriculum />}
    </div>
  );
}
