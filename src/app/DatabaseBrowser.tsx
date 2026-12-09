import { useEffect, useMemo, useRef, useState } from 'react';
import { HelpButton, LessonsButton } from './HelpContext';
import type { UiText } from '../i18n';
import { getSchema, runQuery, type CafeDatabase, type QueryResult, type TableInfo } from '../sql-core/db';
import { formatFeedback, type Lang } from '../sql-core/feedback';
import { ResultTable } from '../console/ResultTable';
import { SqlEditor } from '../console/SqlEditor';
import { shortType, typeMeaning } from '../console/typeInfo';
import { WithCode } from '../console/WithCode';

/** Rows on one page when browsing a table by hand. */
export const PAGE_SIZE = 20;

/** The query that shows one page of a table (manual browsing). */
export const pageQuery = (table: string, page: number) => `SELECT * FROM ${table} LIMIT ${PAGE_SIZE} OFFSET ${page * PAGE_SIZE};`;

/** The query a player starts from in the editor. */
export const startQuery = (table: string) => `SELECT *\nFROM ${table}\nLIMIT 10;`;

/** The table cards sit on a board you can drag and zoom (owner, 8 Dec 2026): a grid of cards, each showing every column and its type. */
export const CARD_W = 270;
export const CARD_GAP = 36;
export const BOARD_COLS = 3;
/** Where the card of table `i` sits on the board (its top left corner, in board pixels), given each card's height. */
export function cardSpots(heights: readonly number[]): { x: number; y: number }[] {
  const spots: { x: number; y: number }[] = [];
  let top = 0;
  for (let row = 0; row * BOARD_COLS < heights.length; row++) {
    const cards = heights.slice(row * BOARD_COLS, (row + 1) * BOARD_COLS);
    cards.forEach((_, k) => spots.push({ x: k * (CARD_W + CARD_GAP), y: top }));
    top += Math.max(...cards) + CARD_GAP;
  }
  return spots;
}
/** The board's pan and zoom. */
export type BoardView = { x: number; y: number; scale: number };
export const MIN_SCALE = 0.35;
export const MAX_SCALE = 2.2;
/** Zoom by `factor` keeping the board point under (px, py) where it is on screen. */
export function zoomAt(view: BoardView, factor: number, px: number, py: number): BoardView {
  const scale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, view.scale * factor));
  const k = scale / view.scale;
  return { scale, x: px - (px - view.x) * k, y: py - (py - view.y) * k };
}
/** The view that shows a board of `w` x `h` whole in a box of `bw` x `bh`, centred (never bigger than life size). */
export function fitView(w: number, h: number, bw: number, bh: number): BoardView {
  const scale = Math.min(1, Math.max(MIN_SCALE, Math.min((bw - 40) / w, (bh - 110) / h)));
  return { scale, x: (bw - w * scale) / 2, y: Math.max(20, (bh - 70 - h * scale) / 2) };
}
/** Card height for a table with `columns` columns (the head, the row line and one line per column). */
export const cardHeight = (columns: number): number => 118 + columns * 28;

/**
 * The database (owner's design, 28 Nov 2026; redone 8 Dec 2026): every table of the truck on one board, opened from the
 * computer in the truck or with B. Each table is a card with all its columns and types; drag the board to move and use the
 * wheel or the buttons to zoom when the cards do not fit. A star marks the tables the current order needs. Opening a table
 * shows its rows by hand (pages) or by query. Read-only: queries cannot change anything.
 */
export function DatabaseBrowser({
  db,
  lang,
  t,
  needed,
  initial,
  onClose,
}: {
  db: CafeDatabase;
  lang: Lang;
  t: UiText;
  /** Tables the current order needs (starred). */
  needed: string[];
  /** Open on this table. */
  initial?: string;
  onClose: () => void;
}) {
  const [schema, setSchema] = useState<TableInfo[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  /** Open table tabs; the board is always there. */
  const [tabs, setTabs] = useState<string[]>(initial ? [initial] : []);
  const [active, setActive] = useState<string | null>(initial ?? null);
  const [view, setView] = useState<BoardView>({ x: 20, y: 20, scale: 1 });
  const boxRef = useRef<HTMLDivElement>(null);
  const fitted = useRef(false);
  const drag = useRef<{ id: number; x: number; y: number; vx: number; vy: number } | null>(null);
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const info = await getSchema(db);
      if (cancelled) return;
      // The tables the order needs come first, so they are on the board's first row.
      setSchema([...info].sort((a, b) => Number(needed.includes(b.table)) - Number(needed.includes(a.table))));
      const next: Record<string, number> = {};
      for (const tbl of info) {
        const r = await runQuery(db, `SELECT COUNT(*) FROM ${tbl.table};`);
        if (r.ok) next[tbl.table] = Number(r.rows[0]?.[0] ?? 0);
      }
      if (!cancelled) setCounts(next);
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      const typing = !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable);
      if (e.key === 'Escape' || (e.code === 'KeyB' && !typing && !e.ctrlKey && !e.metaKey && !e.altKey)) {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const heights = useMemo(() => schema.map((s) => cardHeight(s.columns.length)), [schema]);
  const spots = useMemo(() => cardSpots(heights), [heights]);
  const board = useMemo(() => {
    const w = Math.min(BOARD_COLS, Math.max(1, schema.length)) * CARD_W + (Math.min(BOARD_COLS, Math.max(1, schema.length)) - 1) * CARD_GAP;
    const h = spots.reduce((m, p, i) => Math.max(m, p.y + heights[i]), 0);
    return { w, h };
  }, [schema.length, spots, heights]);

  /** Show the whole board (once it is known, and with the Fit button). */
  const fit = () => {
    const box = boxRef.current?.getBoundingClientRect();
    if (box && board.h > 0) setView(fitView(board.w, board.h, box.width, box.height));
  };
  useEffect(() => {
    if (fitted.current || board.h === 0 || active !== null) return;
    fitted.current = true;
    fit();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [board, active]);

  // The wheel zooms where the pointer is (a listener of its own: React's wheel handlers cannot stop the page scrolling).
  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = box.getBoundingClientRect();
      setView((v) => zoomAt(v, Math.exp(-e.deltaY * 0.0015), e.clientX - r.left, e.clientY - r.top));
    };
    box.addEventListener('wheel', onWheel, { passive: false });
    return () => box.removeEventListener('wheel', onWheel);
  }, [active]);

  const zoom = (factor: number) => {
    const r = boxRef.current?.getBoundingClientRect();
    if (r) setView((v) => zoomAt(v, factor, r.width / 2, r.height / 2));
  };
  /** Centre the board on a table (from the side list). */
  const goTo = (table: string) => {
    const i = schema.findIndex((s) => s.table === table);
    const r = boxRef.current?.getBoundingClientRect();
    if (i < 0 || !r) return;
    const scale = Math.max(view.scale, 0.8);
    setView({ scale, x: r.width / 2 - (spots[i].x + CARD_W / 2) * scale, y: r.height / 2 - (spots[i].y + heights[i] / 2) * scale });
  };

  const open = (table: string) => {
    setTabs((list) => (list.includes(table) ? list : [...list, table]));
    setActive(table);
  };
  const closeTab = (table: string) => {
    setTabs((list) => list.filter((x) => x !== table));
    setActive((a) => (a === table ? null : a));
  };
  const completion = useMemo(() => Object.fromEntries(schema.map((s) => [s.table, s.columns.map((c) => c.name)])), [schema]);

  return (
    <div className="dbb" role="dialog" aria-label={t.databaseTitle}>
      <aside className="dbb-side">
        <h2 className="dbb-title">🗄 {t.databaseTitle}</h2>
        <p className={`dbb-legend${needed.length > 0 ? ' dbb-legend-on' : ''}`}>
          <span className="dbb-star">★</span> {needed.length > 0 ? t.dbbStarOrder : t.dbbStarNone}
        </p>
        <ul className="dbb-list">
          {schema.map((s) => (
            <li key={s.table}>
              <button type="button" className={needed.includes(s.table) ? 'dbb-item dbb-item-needed' : 'dbb-item'} onClick={() => (active === null ? goTo(s.table) : open(s.table))}>
                <span className="dbb-star">{needed.includes(s.table) ? '★' : ''}</span>
                <code>{s.table}</code>
                <small>{counts[s.table] !== undefined ? t.dbRows(counts[s.table]) : '…'}</small>
              </button>
            </li>
          ))}
        </ul>
        <LessonsButton />
        <HelpButton topic="database" />
        <button type="button" className="dbb-close" onClick={onClose}>
          {t.shopClose}
        </button>
      </aside>
      <section className="dbb-main">
        <div className="dbb-tabs" role="tablist">
          <button type="button" role="tab" aria-selected={active === null} className={active === null ? 'dbb-tab on' : 'dbb-tab'} onClick={() => setActive(null)}>
            {t.databaseTitle}
          </button>
          {tabs.map((tab) => (
            <span key={tab} className={active === tab ? 'dbb-tab on' : 'dbb-tab'}>
              <button type="button" role="tab" aria-selected={active === tab} onClick={() => setActive(tab)}>
                {tab}
              </button>
              <button type="button" className="dbb-tab-x" aria-label={t.shopClose} onClick={() => closeTab(tab)}>
                ×
              </button>
            </span>
          ))}
        </div>
        {active === null ? (
          <div
            ref={boxRef}
            className={dragging ? 'dbb-board dbb-board-drag' : 'dbb-board'}
            onPointerDown={(e) => {
              if ((e.target as HTMLElement).closest('button')) return;
              drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, vx: view.x, vy: view.y };
              setDragging(true);
              e.currentTarget.setPointerCapture(e.pointerId);
            }}
            onPointerMove={(e) => {
              const d = drag.current;
              if (!d || d.id !== e.pointerId) return;
              setView((v) => ({ ...v, x: d.vx + e.clientX - d.x, y: d.vy + e.clientY - d.y }));
            }}
            onPointerUp={() => {
              drag.current = null;
              setDragging(false);
            }}
            onPointerCancel={() => {
              drag.current = null;
              setDragging(false);
            }}
          >
            <div className="dbb-canvas" style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})` }}>
              {schema.map((s, i) => {
                const star = needed.includes(s.table);
                return (
                  <article key={s.table} className={star ? 'dbb-card dbb-card-needed' : 'dbb-card'} style={{ left: spots[i].x, top: spots[i].y, width: CARD_W, height: heights[i] }}>
                    <header className="dbb-card-head">
                      {star && (
                        <span className="dbb-card-star" title={t.dbbStarOrder}>
                          ★
                        </span>
                      )}
                      <code>{s.table}</code>
                      <small>{counts[s.table] !== undefined ? t.dbRows(counts[s.table]) : '…'}</small>
                    </header>
                    {star && <p className="dbb-card-needed-label">★ {t.dbbStarOrder}</p>}
                    <table className="dbb-card-columns">
                      <tbody>
                        {s.columns.map((c) => (
                          <tr key={c.name} title={typeMeaning(c.type, lang) ?? undefined}>
                            <td>{c.name}</td>
                            <td>{shortType(c.type)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    <button type="button" className="dbb-open" onClick={() => open(s.table)}>
                      {t.dbbOpen}
                    </button>
                  </article>
                );
              })}
            </div>
            <div className="dbb-zoom" role="group" aria-label="Zoom">
              <button type="button" onClick={() => zoom(1.25)} aria-label="+">
                +
              </button>
              <button type="button" onClick={() => zoom(0.8)} aria-label="−">
                −
              </button>
              <button type="button" onClick={fit}>
                {t.dbbFit}
              </button>
            </div>
            <p className="dbb-drag-hint">{t.dbbDragHint}</p>
          </div>
        ) : (
          <TableView key={active} db={db} table={active} total={counts[active]} lang={lang} t={t} completion={completion} />
        )}
      </section>
    </div>
  );
}

/** One table: browse its rows by hand (pages) or run a query. */
function TableView({ db, table, total, lang, t, completion }: { db: CafeDatabase; table: string; total: number | undefined; lang: Lang; t: UiText; completion: Record<string, string[]> }) {
  const [page, setPage] = useState(0);
  const [sql, setSql] = useState(startQuery(table));
  const [editorKey, setEditorKey] = useState(0);
  const [custom, setCustom] = useState<QueryResult | null>(null);
  const [browsed, setBrowsed] = useState<QueryResult | null>(null);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    let cancelled = false;
    runQuery(db, pageQuery(table, page)).then((r) => !cancelled && setBrowsed(r));
    return () => {
      cancelled = true;
    };
  }, [db, table, page]);

  async function run() {
    if (running) return;
    setRunning(true);
    try {
      setCustom(await runQuery(db, sql));
    } finally {
      setRunning(false);
    }
  }
  const pages = total === undefined ? 1 : Math.max(1, Math.ceil(total / PAGE_SIZE));
  const shown = custom ?? browsed;
  const from = page * PAGE_SIZE + 1;
  const to = total === undefined ? from + PAGE_SIZE - 1 : Math.min(total, (page + 1) * PAGE_SIZE);
  return (
    <div className="dbb-table">
      <p className="dbb-hint">{t.dbbQueryHint}</p>
      <SqlEditor key={editorKey} initialValue={sql} onChange={setSql} onRun={run} schema={completion} label="SQL" />
      <div className="toolbar">
        <button className="run-button" onClick={run} disabled={running}>
          {running ? t.running : t.run}
        </button>
        {custom && (
          <button
            className="secondary-button"
            onClick={() => {
              setCustom(null);
              setSql(startQuery(table));
              setEditorKey((k) => k + 1);
            }}
          >
            {t.dbbBrowse}
          </button>
        )}
        <span className="shortcut">{t.shortcut}</span>
      </div>
      {!custom && (
        <div className="dbb-pager">
          <button type="button" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>
            ← {t.dbbPrev}
          </button>
          <span>{t.dbbRowsOf(from, to, total)}</span>
          <button type="button" disabled={page + 1 >= pages} onClick={() => setPage((p) => p + 1)}>
            {t.dbbNext} →
          </button>
        </div>
      )}
      {shown && !shown.ok && (
        <p className="feedback feedback-wrong" role="status">
          <WithCode text={formatFeedback(shown.error, lang)} />
        </p>
      )}
      {shown?.ok && <ResultTable columns={shown.columns} rows={shown.rows} rowsLabel={t.rows} shownLabel={t.rowsShown} />}
    </div>
  );
}
