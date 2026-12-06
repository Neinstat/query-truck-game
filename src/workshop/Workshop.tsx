import { useEffect, useRef, useState } from 'react';
import { RISO } from '../game/art/riso';
import type { TruckLookInput } from '../game/truck/look';
import { COUNTER_TONES, DEFAULT_LOOK, FURNITURE_COLOURS, WALL_PAINTS } from '../game/truck/look';
import { PLACES, type PlaceId } from '../sql-core/truck/places';
import { Curriculum } from './Curriculum';
import { TIMES, WorkshopViewer, type View } from './WorkshopViewer';
import { parseShop, truckLook } from '../sql-core/truck/shop';
import { LOOKS, type CustomerLook } from '../sql-core/truck/orders';
import type { Look } from '../game/truck/looks';
import { CHARACTERS, LOOK_SLOTS, SECTIONS, sectionById, stepSeed, tierLook, type SectionId } from './workshop';

type Labels = { text: string; x: number; y: number; sub: boolean; section: SectionId }[];

const COLOURS = ['red', 'teal', 'mustard', 'blue', 'green', 'purple', 'orange', 'pink'].filter((c) => c in RISO);

/**
 * The workshop (`?workshop`): a developer-only page, a second "world" next to the game. It loads no game,
 * no database and no SQL engine, so it is light. One flat floor holds the truck, customers, characters and
 * places in rows; the SQL curriculum is a page of its own. Drag to look round, right-drag or Shift-drag to
 * slide, wheel to zoom, WASD to move, Q/E up and down.
 */
/** The truck the player has in this browser (the shop's saved upgrades and colours), so the workshop can show exactly what the game shows. */
function savedGameLook(): TruckLookInput {
  try {
    return { ...truckLook(parseShop(localStorage.getItem('query-truck.shop'))) };
  } catch {
    return { ...DEFAULT_LOOK };
  }
}

export function Workshop() {
  const host = useRef<HTMLDivElement>(null);
  const viewer = useRef<WorkshopViewer | null>(null);
  const [section, setSection] = useState<SectionId>('trucks');
  const [labels, setLabels] = useState<Labels>([]);
  const [look, setLook] = useState<TruckLookInput>({ ...DEFAULT_LOOK });
  const [mode, setMode] = useState<'outside' | 'inside'>('outside');
  const [error, setError] = useState<string | null>(null);
  const [customerLook, setCustomerLook] = useState<CustomerLook>('student');
  const [seed, setSeed] = useState(1);
  const [made, setMade] = useState<{ figure: string; look: Look | null } | null>(null);
  const [character, setCharacter] = useState(0);
  const [turn, setTurn] = useState(false);
  // `?workshop&view=game` opens straight in the in-game view (a link to share).
  const [view, setView] = useState<View>(() => (new URLSearchParams(window.location.search).get('view') === 'game' ? 'game' : 'plain'));
  const [timeAt, setTimeAt] = useState(0.35);
  const [gamePlace, setGamePlace] = useState<PlaceId>('park');
  const info = sectionById(section);

  useEffect(() => {
    if (!host.current) return;
    try {
      const v = new WorkshopViewer(host.current);
      viewer.current = v;
      v.onLabels = setLabels;
      if (new URLSearchParams(window.location.search).get('view') === 'game') v.setView('game');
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
    if (id === 'customers') setMade(viewer.current?.showCustomer(customerLook, seed) ?? null);
    if (id === 'characters') viewer.current?.showCharacter(CHARACTERS[character].id);
  };
  const showCustomer = (kind: CustomerLook, next: number) => {
    setCustomerLook(kind);
    setSeed(next);
    setMade(viewer.current?.showCustomer(kind, next) ?? null);
  };
  const showCharacter = (index: number) => {
    const i = (index + CHARACTERS.length) % CHARACTERS.length;
    setCharacter(i);
    viewer.current?.showCharacter(CHARACTERS[i].id);
  };
  const toggleTurn = (on: boolean) => {
    setTurn(on);
    if (viewer.current) viewer.current.autoTurn = on;
  };

  // Arrow keys step through figures (customers, characters).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT') return;
      const dir = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (!dir) return;
      if (section === 'customers') showCustomer(customerLook, stepSeed(seed, dir));
      else if (section === 'characters') showCharacter(character + dir);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });
  const change = (next: TruckLookInput) => {
    setLook(next);
    viewer.current?.setLook(next);
  };

  return (
    <div className="wk-root">
      <nav className="wk-side">
        <h1>Workshop</h1>
        <p className="wk-sub">Developer view. The game is not running.</p>
        {SECTIONS.map((s) => (
          <div key={s.id} className="wk-group">
            <button className={s.id === section ? 'on' : ''} onClick={() => go(s.id)}>
              {s.title}
            </button>
            {s.id === 'places' &&
              section === 'places' &&
              PLACES.map((pl, i) => (
                <button key={pl.id} className="sub" onClick={() => (view === 'game' && setGamePlace(pl.id), viewer.current?.goToPlace(i))}>
                  {pl.icon} {pl.name.en}
                </button>
              ))}
          </div>
        ))}
        <div className="wk-view">
          <p className="wk-sub">View</p>
          <div className="wk-row">
            <button className={view === 'plain' ? 'on' : ''} onClick={() => (setView('plain'), viewer.current?.setView('plain'))} title="Even light, no shade: to look at the design itself">
              Design
            </button>
            <button className={view === 'game' ? 'on' : ''} onClick={() => (setView('game'), viewer.current?.setView('game', timeAt))} title="The game's own sun, sky, shade, shadows and lamps">
              In-game
            </button>
          </div>
          {view === 'game' && (
            <label>
              Parked at
              <select value={gamePlace} onChange={(e) => (setGamePlace(e.target.value as PlaceId), viewer.current?.setGamePlace(e.target.value as PlaceId))}>
                {PLACES.map((pl) => (
                  <option key={pl.id} value={pl.id}>
                    {pl.icon} {pl.name.en}
                  </option>
                ))}
              </select>
            </label>
          )}
          {view === 'game' && (
            <label>
              Time
              <select value={timeAt} onChange={(e) => (setTimeAt(Number(e.target.value)), viewer.current?.setView('game', Number(e.target.value)))}>
                {TIMES.map((t) => (
                  <option key={t.label} value={t.at}>
                    {t.label}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
        <p className="wk-sub">{info.hint}</p>
        <a href="./?dev=game">🎮 Test the game</a>
        <a href="./?dev">← Developer menu</a>
        <p className="wk-keys">
          Drag: look · right-drag / Shift-drag: slide · wheel: zoom · WASD: move · Q/E: down/up · Shift: faster
        </p>
      </nav>

      <div className="wk-stage" style={{ display: section === 'curriculum' ? 'none' : undefined }}>
        <div ref={host} className="wk-canvas" />
        <div className="wk-labels">
          {labels.map((l, i) => (
            <span key={i} className={l.sub ? 'sub' : ''} style={{ left: l.x, top: l.y }}>
              {l.text}
            </span>
          ))}
        </div>
        {error && <p className="wk-error">3D could not start: {error}</p>}
        {section === 'customers' && (
          <aside className="wk-panel">
            <h3>Customer</h3>
            <label>
              Order look
              <select value={customerLook} onChange={(e) => showCustomer(e.target.value as CustomerLook, seed)}>
                {LOOKS.map((l) => (
                  <option key={l}>{l}</option>
                ))}
              </select>
            </label>
            <div className="wk-row">
              <button onClick={() => showCustomer(customerLook, stepSeed(seed, -1))}>◀ Back</button>
              <input
                type="number"
                min={1}
                value={seed}
                onChange={(e) => showCustomer(customerLook, Math.max(1, Math.floor(Number(e.target.value)) || 1))}
              />
              <button onClick={() => showCustomer(customerLook, stepSeed(seed, 1))}>Next ▶</button>
            </div>
            <div className="wk-row">
              <button onClick={() => showCustomer(customerLook, 1 + Math.floor(Math.random() * 9999))}>🎲 Random</button>
              <button onClick={() => showCustomer(LOOKS[(LOOKS.indexOf(customerLook) + 1) % LOOKS.length], seed)}>Next look ▶</button>
            </div>
            <label>
              Turn automatically
              <input type="checkbox" checked={turn} onChange={(e) => toggleTurn(e.target.checked)} />
            </label>
            {made && (
              <dl className="wk-facts">
                <dt>Figure</dt>
                <dd>{made.figure}</dd>
                {made.look &&
                  Object.entries(made.look).map(([k, v]) => (
                    <div key={k}>
                      <dt>{k}</dt>
                      <dd>{Array.isArray(v) ? (v.length ? v.join(', ') : 'none') : typeof v === 'number' ? v.toFixed(2) : String(v)}</dd>
                    </div>
                  ))}
              </dl>
            )}
            <p className="wk-sub">Drag to turn round, wheel to zoom. ← → step through the seeds.</p>
          </aside>
        )}
        {section === 'characters' && (
          <aside className="wk-panel">
            <h3>Character</h3>
            <div className="wk-row">
              <button onClick={() => showCharacter(character - 1)}>◀ Back</button>
              <button onClick={() => showCharacter(character + 1)}>Next ▶</button>
            </div>
            <p>
              <b>{CHARACTERS[character].name}</b> ({character + 1} / {CHARACTERS.length})
            </p>
            <p className="wk-sub">{CHARACTERS[character].text}</p>
            <label>
              Turn automatically
              <input type="checkbox" checked={turn} onChange={(e) => toggleTurn(e.target.checked)} />
            </label>
          </aside>
        )}
        {section === 'trucks' && (
          <aside className="wk-panel">
            <div className="wk-row">
              <button className={mode === 'outside' ? 'on' : ''} onClick={() => (setMode('outside'), viewer.current?.setMode('outside'))}>
                Outside
              </button>
              <button className={mode === 'inside' ? 'on' : ''} onClick={() => (setMode('inside'), viewer.current?.setMode('inside'))}>
                Inside
              </button>
            </div>
            {mode === 'inside' && (
              <div className="wk-row">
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
            <div className="wk-row">
              <button onClick={() => change(tierLook(false))}>All shabby</button>
              <button onClick={() => change({ ...DEFAULT_LOOK })}>Start look</button>
              <button onClick={() => change(tierLook(true))}>All bought</button>
            </div>
            <div className="wk-row">
              <button onClick={() => change(savedGameLook())} title="The upgrades and colours of the truck you play in this browser">
                My saved game truck
              </button>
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
            {(
              [
                ['wallPaint', 'Wall colour', WALL_PAINTS],
                ['furniture', 'Furniture colour', FURNITURE_COLOURS],
                ['counterTone', 'Counter top colour', COUNTER_TONES],
              ] as const
            ).map(([k, label, options]) => (
              <label key={k}>
                {label}
                <select value={String(look[k] ?? DEFAULT_LOOK[k])} onChange={(e) => change({ ...look, [k]: e.target.value })}>
                  {options.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>
            ))}
            {(['paint', 'awning'] as const).map((k) => (
              <label key={k}>
                {k === 'paint' ? 'Body colour (main)' : 'Trim & awning (secondary)'}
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
