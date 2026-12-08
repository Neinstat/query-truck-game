import { useEffect, useMemo, useState } from 'react';
import { HelpButton } from './HelpContext';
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

/** Where table `i` of `n` sits around the middle, as percentages of the picture. */
export function nodeSpot(i: number, n: number): { x: number; y: number } {
  const angle = -Math.PI / 2 + (i / Math.max(1, n)) * Math.PI * 2;
  return { x: 50 + Math.cos(angle) * 36, y: 50 + Math.sin(angle) * 34 };
}

/**
 * The database (owner's design, 28 Nov 2026): every table of the truck in one place, opened from the
 * computer in the truck or with B while the Data Lens is on. The overview shows the tables around the
 * food truck; the side panel lists the columns and types of the table you pick; opening a table shows
 * its rows by hand (pages) or by query. Read-only: queries cannot change anything.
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
  const [selected, setSelected] = useState<string | null>(initial ?? null);
  /** Open table tabs; the overview is always there. */
  const [tabs, setTabs] = useState<string[]>(initial ? [initial] : []);
  const [active, setActive] = useState<string | null>(initial ?? null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const info = await getSchema(db);
      if (cancelled) return;
      setSchema(info);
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

  const open = (table: string) => {
    setSelected(table);
    setTabs((list) => (list.includes(table) ? list : [...list, table]));
    setActive(table);
  };
  const closeTab = (table: string) => {
    setTabs((list) => list.filter((x) => x !== table));
    setActive((a) => (a === table ? null : a));
  };
  const info = schema.find((s) => s.table === selected) ?? null;
  const completion = useMemo(() => Object.fromEntries(schema.map((s) => [s.table, s.columns.map((c) => c.name)])), [schema]);

  return (
    <div className="dbb" role="dialog" aria-label={t.databaseTitle}>
      <aside className="dbb-side">
        <h2 className="dbb-title">🗄 {t.databaseTitle}</h2>
        {info ? (
          <>
            <p className="dbb-side-table">
              <code>{info.table}</code>
              {counts[info.table] !== undefined && <span>{t.lensRows(counts[info.table])}</span>}
            </p>
            <table className="dbb-columns">
              <thead>
                <tr>
                  <th>{t.columnHeader}</th>
                  <th>{t.typeHeader}</th>
                </tr>
              </thead>
              <tbody>
                {info.columns.map((c) => (
                  <tr key={c.name} title={typeMeaning(c.type, lang) ?? undefined}>
                    <td>{c.name}</td>
                    <td>{shortType(c.type)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <button type="button" className="dbb-open" onClick={() => open(info.table)}>
              {t.dbbOpen}
            </button>
          </>
        ) : (
          <p className="dbb-side-hint">{t.dbbPickHint}</p>
        )}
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
          <div className="dbb-graph">
            <svg className="dbb-lines" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
              {schema.map((s, i) => {
                const p = nodeSpot(i, schema.length);
                return <line key={s.table} x1="50" y1="50" x2={p.x} y2={p.y} />;
              })}
            </svg>
            <div className="dbb-node dbb-centre">🚚 {t.dbbCentre}</div>
            {schema.map((s, i) => {
              const p = nodeSpot(i, schema.length);
              return (
                <button
                  key={s.table}
                  type="button"
                  className={`dbb-node${selected === s.table ? ' picked' : ''}`}
                  style={{ left: `${p.x}%`, top: `${p.y}%` }}
                  onClick={() => (selected === s.table ? open(s.table) : setSelected(s.table))}
                >
                  <code>
                    {needed.includes(s.table) ? '★ ' : ''}
                    {s.table}
                  </code>
                  <span>{counts[s.table] !== undefined ? `${t.lensRows(counts[s.table])} · ${t.databaseColumns(s.columns.length)}` : '…'}</span>
                </button>
              );
            })}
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
