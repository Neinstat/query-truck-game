import { useMemo, useState } from 'react';
import { CONCEPTS, CONCEPT_WEEK, conceptName } from '../sql-core/truck/concepts';
import { DAILY_CASES } from '../sql-core/truck/managerCases';
import { TEMPLATES } from '../sql-core/truck/templates';
import { LAST_WEEK, WEEKS } from '../sql-core/truck/weeks';

/** Run a text function of a template; a throw shows up as a visible note instead of breaking the page. */
const safe = (fn: () => string): string => {
  try {
    return fn();
  } catch (e) {
    return `⚠ ${(e as Error).message}`;
  }
};

/** The SQL curriculum, week by week: concepts, order templates (first variant) and The Manager's cases. No game, no database. */
export function Curriculum() {
  const [week, setWeek] = useState(1);
  const [open, setOpen] = useState<string | null>(null);
  const weeks = Array.from({ length: LAST_WEEK }, (_, i) => i + 1);
  const concepts = useMemo(() => CONCEPTS.filter((c) => CONCEPT_WEEK[c] === week), [week]);
  const cases = DAILY_CASES.filter((c) => c.week === week);
  const info = WEEKS[week];

  return (
    <div className="sr-page">
      <div className="sr-tabs">
        {weeks.map((w) => (
          <button key={w} className={w === week ? 'on' : ''} onClick={() => setWeek(w)}>
            Week {w}
            <small>{WEEKS[w].name}</small>
          </button>
        ))}
      </div>
      <h2>
        Week {week} · {info.name}
      </h2>
      <p className="sr-sub">{info.teaches}</p>
      {info.managerCase && <p className="sr-sub">The Manager&apos;s case of the week: <b>{info.managerCase}</b></p>}

      {concepts.map((concept) => {
        const templates = TEMPLATES.filter((t) => t.concept === concept);
        return (
          <section key={concept} className="sr-card">
            <h3>
              {conceptName(concept, 'en')} <code>{concept}</code>
              <span className="sr-count">{templates.length} template{templates.length === 1 ? '' : 's'}</span>
            </h3>
            {templates.map((t) => {
              const variant = t.variants[0];
              const p = variant?.params ?? {};
              const key = t.id;
              const isOpen = open === key;
              return (
                <div key={t.id} className="sr-tpl">
                  <button className="sr-tpl-head" onClick={() => setOpen(isOpen ? null : key)}>
                    <span>{isOpen ? '▾' : '▸'}</span> {safe(() => t.text.title(p))}
                    <small>
                      {t.id} · {t.station} · {t.variants.length} variants
                    </small>
                  </button>
                  {isOpen && (
                    <div className="sr-tpl-body">
                      <p>
                        <b>Customer says</b>
                      </p>
                      <ul>
                        {t.text.lines.map((l, i) => (
                          <li key={i}>{safe(() => l(p))}</li>
                        ))}
                      </ul>
                      <p>
                        <b>Task</b> {safe(() => t.text.task(p))}
                      </p>
                      <p>
                        <b>Hints</b>
                      </p>
                      <ol>
                        {t.text.hints.map((h, i) => (
                          <li key={i}>{safe(() => h(p))}</li>
                        ))}
                      </ol>
                      <p>
                        <b>Solution</b> (variant <code>{variant?.key}</code>)
                      </p>
                      <pre>{safe(() => t.solution(p))}</pre>
                      <p>
                        <b>Success</b> {safe(() => t.text.success(p))}
                      </p>
                      <p className="sr-sub">All variants: {t.variants.map((v) => v.key).join(', ')}</p>
                    </div>
                  )}
                </div>
              );
            })}
          </section>
        );
      })}

      <section className="sr-card">
        <h3>
          The Manager&apos;s cases <span className="sr-count">{cases.length}</span>
        </h3>
        {cases.length === 0 && <p className="sr-sub">No case starts in this week.</p>}
        {cases.map((c) => (
          <div key={c.id} className="sr-tpl">
            <button className="sr-tpl-head" onClick={() => setOpen(open === c.id ? null : c.id)}>
              <span>{open === c.id ? '▾' : '▸'}</span> {c.en.title}
              <small>
                {c.id} · {c.steps.length} step{c.steps.length === 1 ? '' : 's'}
                {c.weekly ? ' · weekly case' : ''}
                {c.recommends ? ' · recommendation' : ''}
              </small>
            </button>
            {open === c.id && (
              <div className="sr-tpl-body">
                <p>
                  <b>Ask</b> {c.en.ask}
                </p>
                <p>
                  <b>Task</b> {c.en.task}
                </p>
                {c.steps.map((s, i) => (
                  <div key={i}>
                    <p>
                      <b>Step {i + 1}</b> {s.en.prompt}
                    </p>
                    <pre>{s.starter}</pre>
                    <p className="sr-sub">Solution</p>
                    <pre>{s.solution}</pre>
                  </div>
                ))}
                <p>
                  <b>Success</b> {c.en.success}
                </p>
              </div>
            )}
          </div>
        ))}
      </section>
    </div>
  );
}
