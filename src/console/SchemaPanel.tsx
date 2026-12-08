import { useEffect, useState } from 'react';
import { runQuery, type CafeDatabase, type CellValue } from '../sql-core/db';
import type { Lang } from '../sql-core/feedback';
import type { UiText } from '../i18n';
import { shortType, typeMeaning } from './typeInfo';

export type Table = { table: string; columns: { name: string; type: string }[] };

type Props = { tables: Table[]; title: string; lang?: Lang; columnLabel?: string; typeLabel?: string; db?: CafeDatabase; t?: Pick<UiText, 'schemaMore' | 'schemaLess' | 'schemaExample'> };

const EXAMPLE_ROWS = 2;

/**
 * Each table as a small grid (column | type) and nothing more (owner, 4 Dec 2026: type explanations next to every table were too
 * much information). One button per table opens the details: what each type means and two example rows.
 */
export function SchemaPanel({ tables, title, lang = 'en', columnLabel = 'Column', typeLabel = 'Type', db, t }: Props) {
  return (
    <aside className="schema">
      <h2 className="schema-title">{title}</h2>
      {tables.map((tbl) => (
        <SchemaTable key={tbl.table} tbl={tbl} lang={lang} columnLabel={columnLabel} typeLabel={typeLabel} db={db} t={t} />
      ))}
    </aside>
  );
}

function SchemaTable({ tbl, lang, columnLabel, typeLabel, db, t }: { tbl: Table; lang: Lang; columnLabel: string; typeLabel: string; db?: CafeDatabase; t?: Props['t'] }) {
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<CellValue[][] | null>(null);
  const [cols, setCols] = useState<string[]>([]);
  useEffect(() => {
    if (!open || !db || rows) return;
    let cancelled = false;
    runQuery(db, `SELECT * FROM ${tbl.table} LIMIT ${EXAMPLE_ROWS};`).then((r) => {
      if (cancelled || !r.ok) return;
      setCols(r.columns);
      setRows(r.rows);
    });
    return () => {
      cancelled = true;
    };
  }, [open, db, rows, tbl.table]);
  const types = [...new Set(tbl.columns.map((c) => shortType(c.type)))];
  return (
    <div className="schema-table">
      <p className="schema-table-name">{tbl.table}</p>
      <table className="schema-grid">
        <thead>
          <tr>
            <th>{columnLabel}</th>
            <th>{typeLabel}</th>
          </tr>
        </thead>
        <tbody>
          {tbl.columns.map((c) => (
            <tr key={c.name}>
              <td>{c.name}</td>
              <td className="schema-type">{shortType(c.type)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <button type="button" className="schema-more" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        {open ? `▴ ${t?.schemaLess ?? 'Hide details'}` : `▾ ${t?.schemaMore ?? 'Full description & example'}`}
      </button>
      {open && (
        <div className="schema-details">
          <ul className="schema-legend">
            {types.map((type) => {
              const meaning = typeMeaning(type, lang);
              return (
                <li key={type}>
                  <code>{type}</code>
                  {meaning && <span> = {meaning}</span>}
                </li>
              );
            })}
          </ul>
          {rows && rows.length > 0 && (
            <>
              <p className="schema-example-title">{t?.schemaExample ?? 'Example rows'}</p>
              <div className="schema-example">
                <table>
                  <thead>
                    <tr>
                      {cols.map((c) => (
                        <th key={c}>{c}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row, i) => (
                      <tr key={i}>
                        {row.map((v, j) => (
                          <td key={j}>{v === null ? 'NULL' : String(v)}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
