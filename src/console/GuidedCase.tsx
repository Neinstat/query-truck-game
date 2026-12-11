import { useEffect, useMemo, useRef, useState } from 'react';
import { runQuery, type CafeDatabase, type QueryResult } from '../sql-core/db';
import { checkConclusion, type ConclusionVerdict, type GivenAnswer } from '../sql-core/cases';
import { formatCaseFeedback, formatFeedback, type Lang } from '../sql-core/feedback';
import { BLANK, type CaseLevel } from '../sql-core/levels';
import type { UiText } from '../i18n';
import { ResultTable } from './ResultTable';
import { WithCode } from './WithCode';
import { SchemaPanel, type Table } from './SchemaPanel';
import { SqlEditor } from './SqlEditor';
import { SolvedBanner } from './SolvedBanner';
import { BlockInput } from './BlockInput';
import { FillBlankInput } from './FillBlankInput';
import { blocksFor } from '../sql-core/truck/templates.week1';
import { caseHints } from '../sql-core/truck/caseHints';
import { WRITE_STARTER, type Difficulty } from '../sql-core/truck/difficulty';
import { sound } from '../audio/sound';
import { LessonChips } from '../app/HelpContext';
import { conceptsInSql } from '../sql-core/truck/sqlConcepts';
import { tablesInQuery } from '../sql-core/stations';
import type { ConceptId } from '../sql-core/truck/concepts';

type Props = {
  db: CafeDatabase;
  schema: Table[];
  level: CaseLevel;
  lang: Lang;
  t: UiText;
  /** Hints shown so far (all steps together, for stars), and showing one more. */
  hintsUsed: number;
  onRevealHint: () => void;
  /** Every question answered. `wrongAnswers` = answers the data didn't support (for stars). */
  onSolved: (wrongAnswers: number) => void;
  /** Shown once the last question is answered. */
  solvedPanel?: React.ReactNode;
  /** Who is asking (for "The Manager says…"). */
  asker?: string;
  /** How the player writes SQL (their choice at the start): cards, gaps, or all of it. */
  difficulty?: Difficulty | null;
  /** The lessons the current question needs (so the window's journal button can point at them). */
  onConcepts?: (concepts: ConceptId[]) => void;
};

/** How a step's query is entered: word cards, gaps in a started query, or writing it. */
type Entry = 'cards' | 'fill' | 'write';

/**
 * A guided case (docs/GAME_DESIGN.md §5, the Manager's knock): one question at a time. Each step
 * says what to find, starts the editor with its query (with a ___ to fill), ticks off
 * "run it → read it → answer it", and has its own hints. The last result the player ran is the
 * proof of the answer, so there is nothing to pin.
 */
export function GuidedCase({ db, schema, level, lang, t, hintsUsed, onRevealHint, onSolved, solvedPanel, difficulty, onConcepts }: Props) {
  /** The case follows the player's own choice of how to write SQL (owner, 8 Dec 2026), as the orders do. */
  const entryFor = (i: number): Entry => {
    const guide = level.questions[i]?.guide;
    if (difficulty === 'cards' && guide?.solution) return 'cards';
    if (difficulty === 'write') return 'write';
    return 'fill';
  };
  /** What the editor holds when a step opens. */
  const startFor = (i: number): string => {
    const entry = entryFor(i);
    const starter = level.questions[i]?.guide?.starter ?? level.starters[i] ?? '';
    return entry === 'cards' ? '' : entry === 'write' ? WRITE_STARTER : starter;
  };
  const [step, setStep] = useState(0);
  const [done, setDone] = useState<boolean[]>(() => level.questions.map(() => false));
  const [sql, setSql] = useState(() => startFor(0));
  const [editorKey, setEditorKey] = useState(0);
  const [result, setResult] = useState<QueryResult | null>(null);
  const [running, setRunning] = useState(false);
  const [blankLeft, setBlankLeft] = useState(false);
  const [answer, setAnswer] = useState<GivenAnswer>(null);
  const [verdict, setVerdict] = useState<ConclusionVerdict | null>(null);
  const [checking, setChecking] = useState(false);
  const [wrongAnswers, setWrongAnswers] = useState(0);
  /** Hints shown in each step. */
  const [shown, setShown] = useState<number[]>(() => level.questions.map(() => 0));

  const question = level.questions[step];
  const guide = question.guide;
  const starter = guide?.starter ?? level.starters[step] ?? '';
  const entry = entryFor(step);
  const hints = useMemo(
    () => (guide?.solution ? caseHints({ solution: guide.solution, starter, authorHints: guide.hints, gaps: entry === 'fill', lang }) : (guide?.hints ?? level.hints)),
    [guide, starter, entry, lang, level.hints],
  );
  // "Read the result" ticks once the result has really been on screen for a moment (owner, 8 Dec 2026).
  const resultRef = useRef<HTMLDivElement>(null);
  const [read, setRead] = useState(false);
  const allDone = done.every(Boolean);
  const stepDone = done[step];
  const ran = result?.ok === true;
  const answered = answer !== null && answer !== '';
  const completionSchema = useMemo(
    () => Object.fromEntries(schema.map((tbl) => [tbl.table, tbl.columns.map((c) => c.name)])),
    [schema],
  );
  void hintsUsed;

  useEffect(() => {
    setRead(false);
    const box = resultRef.current;
    if (!result?.ok || !box) return;
    if (typeof IntersectionObserver === 'undefined') {
      setRead(true);
      return;
    }
    let timer = 0;
    const watch = new IntersectionObserver(
      (entries) => {
        window.clearTimeout(timer);
        if (entries.some((e) => e.isIntersecting)) timer = window.setTimeout(() => setRead(true), 700);
      },
      { threshold: 0.2 },
    );
    watch.observe(box);
    return () => {
      window.clearTimeout(timer);
      watch.disconnect();
    };
  }, [result]);

  const neededTables = useMemo(() => tablesInQuery(level.questions[step]?.guide?.solution ?? level.questions[step]?.guide?.starter ?? ''), [level, step]);
  const stuckConcepts = useMemo(() => conceptsInSql(level.questions[step]?.guide?.solution ?? level.questions[step]?.guide?.starter ?? '', 3), [level, step]);
  useEffect(() => onConcepts?.(stuckConcepts), [onConcepts, stuckConcepts]);

  function openStep(i: number) {
    setStep(i);
    setSql(startFor(i));
    setEditorKey((k) => k + 1);
    setResult(null);
    setBlankLeft(false);
    setAnswer(null);
    setVerdict(null);
  }

  async function run() {
    if (running) return;
    // A blank still in the query, or no query yet: say so plainly instead of showing a syntax error.
    if (sql.includes(BLANK) || (entry === 'cards' && !sql.trim())) {
      setBlankLeft(true);
      sound.play('wrong');
      return;
    }
    setBlankLeft(false);
    setRunning(true);
    try {
      const r = await runQuery(db, sql, level.station);
      setResult(r);
      sound.play(r.ok ? 'run' : 'wrong');
    } finally {
      setRunning(false);
    }
  }

  async function submit() {
    if (checking || stepDone) return;
    setChecking(true);
    try {
      const proof = result?.ok ? { columns: result.columns, rows: result.rows } : null;
      const v = await checkConclusion(db, question, answer, proof);
      setVerdict(v);
      if (v.correct) {
        sound.play('correct');
        const next = done.map((d, i) => d || i === step);
        setDone(next);
        if (next.every(Boolean)) onSolved(wrongAnswers);
      } else {
        sound.play('wrong');
        if (v.feedback.kind === 'answer-wrong') setWrongAnswers((n) => n + 1);
      }
    } finally {
      setChecking(false);
    }
  }

  function revealHint() {
    if (shown[step] >= hints.length) return;
    setShown((list) => list.map((n, i) => (i === step ? n + 1 : n)));
    onRevealHint();
  }

  const feedback = (v: ConclusionVerdict) => {
    if (v.correct) return null;
    const kind = v.feedback.kind;
    if (kind === 'no-evidence' || !ran) return t.guidedRunFirst;
    if (kind === 'answer-wrong') return t.guidedWrong;
    if (kind === 'no-answer') return t.guidedNoAnswer;
    // The answer is right but the last result doesn't show it.
    return `${t.guidedProof} ${formatCaseFeedback(v.feedback, lang)}`;
  };

  return (
    <div className="guided-case">
      <ol className="guided-steps" aria-label={t.guidedSteps}>
        {level.questions.map((q, i) => (
          <li key={i} className={i === step ? 'guided-step current' : done[i] ? 'guided-step done' : 'guided-step'}>
            <button className="guided-step-button" title={q.prompt} onClick={() => openStep(i)} disabled={!done[i] && i > 0 && !done[i - 1] && i !== step}>
              <span className="guided-step-number">{done[i] ? '✓' : i + 1}</span>
              <span className="guided-step-text">{t.guidedStepN(i + 1)}</span>
            </button>
          </li>
        ))}
      </ol>

      <div className="console guided-console">
        <SchemaPanel key={step} tables={schema} title={t.tables} lang={lang} columnLabel={t.columnHeader} typeLabel={t.typeHeader} db={db} t={t} needed={neededTables} showUsed />
        <section className="workspace">
          <div className="guided-question">
            <p className="guided-prompt">{question.prompt}</p>
            {guide && (
              <div className="guided-task">
                <span className="guided-task-label">{t.guidedTask}</span>
                <p>{guide.goal}</p>
              </div>
            )}
          </div>
          <div className="guided-how">
            <span className="guided-how-label">{t.guidedHow}</span>
            <ol className="guided-stages" aria-label={t.guidedStages}>
              <li className={ran ? 'on' : ''}>
                <b>1</b> {t.guidedStage1}
              </li>
              <li className={ran && (read || answered || stepDone) ? 'on' : ''}>
                <b>2</b> {t.guidedStage2}
              </li>
              <li className={stepDone ? 'on' : ''}>
                <b>3</b> {t.guidedStage3}
              </li>
            </ol>
          </div>

          {entry === 'cards' && guide?.solution ? (
            <BlockInput key={`${step}-${editorKey}`} blocks={blocksFor(guide.solution, [])} onChange={setSql} t={t} />
          ) : entry === 'fill' && starter.includes(BLANK) ? (
            <FillBlankInput key={`${step}-${editorKey}`} template={starter} blankSize={14} onChange={setSql} onRun={run} t={t} />
          ) : (
            <SqlEditor key={`${step}-${editorKey}`} initialValue={sql} onChange={setSql} onRun={run} schema={completionSchema} label="SQL" />
          )}
          <div className="toolbar">
            <button className="run-button" onClick={run} disabled={running}>
              {running ? t.running : t.run}
            </button>
            {/* Word cards have their own Clear: starting over is only offered where there is none (owner, 11 Dec 2026: two buttons did the same). */}
            {!(entry === 'cards' && guide?.solution) && (
              <button
                className="secondary-button"
                onClick={() => {
                  setSql(startFor(step));
                  setEditorKey((k) => k + 1);
                }}
              >
                ↺ {t.guidedReset}
              </button>
            )}
          </div>
          {blankLeft && (
            <p className="feedback feedback-wrong" role="status">
              {entry === 'cards' ? t.guidedNoQuery : t.guidedBlank}
            </p>
          )}
          {result && !result.ok && (
            <p className="feedback feedback-wrong" role="status">
              <WithCode text={formatFeedback(result.error, lang)} />
            </p>
          )}
          {result?.ok && (
            <div ref={resultRef} className="guided-result">
              <ResultTable columns={result.columns} rows={result.rows} rowsLabel={t.rows} shownLabel={t.rowsShown} />
            </div>
          )}

          <div className="guided-hints">
            {hints.slice(0, shown[step]).map((h, i) => (
              <p key={i} className="hint">
                <strong>{t.hintTitle(i + 1)}:</strong> <WithCode text={h} />
              </p>
            ))}
            {!stepDone && shown[step] < hints.length && (
              <button className="link-button" onClick={revealHint}>
                💡 {t.hintButton(shown[step], hints.length)}
              </button>
            )}
          </div>

          {!stepDone && <LessonChips concepts={stuckConcepts} label={t.guidedStuck} />}

          <div className={stepDone ? 'guided-answer done' : 'guided-answer'}>
            <span className="case-label guided-answer-label">{t.guidedYourAnswer}</span>
            {question.answer.kind === 'choice' ? (
              <div className="conclusion-choices" role="radiogroup" aria-label={question.prompt}>
                {question.answer.choices.map((choice, c) => (
                  <label key={c} className="conclusion-choice">
                    <input type="radio" name={`${level.id}-step${step}`} checked={answer === c} disabled={stepDone} onChange={() => setAnswer(c)} />
                    {choice}
                  </label>
                ))}
              </div>
            ) : (
              <textarea
                className="conclusion-input guided-answer-input"
                rows={1}
                placeholder={t.answerPlaceholder}
                aria-label={question.prompt}
                value={answer === null ? '' : String(answer)}
                disabled={stepDone}
                ref={(el) => {
                  // The box grows with what is typed, so nothing needs scrolling.
                  if (el) {
                    el.style.height = 'auto';
                    el.style.height = `${el.scrollHeight}px`;
                  }
                }}
                onChange={(e) => setAnswer(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    submit();
                  }
                }}
              />
            )}
            {!stepDone && (
              <button className="primary-button" onClick={submit} disabled={checking || !answered}>
                {t.guidedSend}
              </button>
            )}
          </div>
          {verdict && !verdict.correct && (
            <p className="feedback feedback-wrong" role="status">
              <WithCode text={feedback(verdict) ?? ''} />
            </p>
          )}
          {stepDone && !allDone && (
            <div className="guided-reply">
              {guide?.reply && <p className="guided-reply-line">“{guide.reply}”</p>}
              <button className="primary-button" onClick={() => openStep(done.findIndex((d) => !d))}>
                {t.guidedNext} →
              </button>
            </div>
          )}
          {allDone && (
            <>
              <SolvedBanner text={t.correct} />
              {solvedPanel}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
