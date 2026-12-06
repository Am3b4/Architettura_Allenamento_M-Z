// One exercise: statement, answer fields, "Correggi" / "Mostra soluzione", automatic
// correction + self-assessment, rubric, theory (UAC-TRN-4/5, COR-*, RUB-1, THE-3).

import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { parseField, stateNamesOf } from '../../engine/answers';
import {
  correctExercise,
  dropInvalid,
  resolveExercise,
  type PartCorrection,
} from '../../engine/correct';
import type { AnswerField, Answers, Exercise, ExercisePart } from '../../engine/exercise';
import type { PartGrade, ResolvedPart } from '../../engine/grading';
import { progressiveHints } from '../../engine/hints';
import { formatBool, parseBool, toDisplay } from '../../engine/bool';
import type { Attempt, AttemptMode } from '../../storage';
import { rubricOf, newVariantId } from '../catalog';
import { buildAttempt, recordAttempt } from '../attempt';
import { isBookmarked, toggleBookmark } from '../bookmarks';
import { href } from '../router';
import { newId } from '../store';
import { copyText, showToast } from '../toast';
import { topicHref, topicLabel } from '../topics-ui';
import { fid, FieldInput } from './fields';
import { FigureView } from './FigureView';
import { BoolView, Md } from './Md';
import { RubricPanel, SelfCheck, fmtPts, type SelfState } from './rubric';
import { TheoryDrawer } from './TheoryDrawer';

type Phase = 'answering' | 'corrected' | 'seen';

const DIFF = ['', 'facile', 'media', 'difficile'];

const TARGET_MINUTES: Record<string, number> = {
  E1: 35,
  E2: 25,
  E3: 20,
  E4: 20,
  E5: 15,
  E6: 15,
  'E6-ca2': 15,
};

function fmtClock(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

const GUIDE_BY_RUBRIC: Record<string, string> = {
  E1: 'guida.e1',
  E2: 'guida.e2',
  E3: 'guida.e3',
  E4: 'guida.e4',
  E5: 'guida.e5',
  E6: 'guida.e6',
  'E6-ca2': 'guida.ca2',
};

function selfItemsOf(part: ExercisePart, resolved: ResolvedPart) {
  const ids = part.selfItems ?? (part.grading === 'self' ? resolved.items.map((i) => i.id) : []);
  return resolved.items.filter((i) => ids.includes(i.id));
}

function ExpectedValue(props: { field: AnswerField; expected: Answers }) {
  const { field, expected } = props;
  switch (field.kind) {
    case 'ieee': {
      const hex = expected[`${field.id}.hex`];
      const bits = ['sign', 'exp', 'man'].map((k) => expected[`${field.id}.${k}`] ?? '');
      return (
        <span class="mono">
          {bits.every(Boolean) ? `${bits.join(' ')} ` : ''}
          {hex ? `(${hex})` : ''}
        </span>
      );
    }
    case 'truthTable':
      return (
        <span class="mono">
          {field.outputs.map((o) => `${o} = ${expected[`${field.id}.${o}`] ?? '?'}`).join(' · ')}{' '}
          <span class="muted">(righe 0…{(1 << field.vars.length) - 1})</span>
        </span>
      );
    case 'boolExpr': {
      const text = expected[field.id] ?? '';
      const p = parseBool(text);
      return p.ok ? <BoolView nodes={toDisplay(p.value)} /> : <span class="mono">{text}</span>;
    }
    case 'choice':
      return <span>{field.options.find((o) => o.value === expected[field.id])?.label ?? '—'}</span>;
    case 'fsmTable': {
      const p = parseField(field, expected);
      if (p.status !== 'ok' || p.value.kind !== 'fsm') return <span>—</span>;
      const f = p.value.fsm;
      return (
        <span class="mono">
          {f.kind === 'mealy' ? 'Mealy' : 'Moore'}
          {f.states.map((s) => (
            <span key={s} style={{ display: 'block' }}>
              {s}
              {f.kind === 'moore' ? ` [${f.output[s]}]` : ''}:{' '}
              {f.inputs
                .map(
                  (x) => `${x}→${f.next[s]![x]}${f.kind === 'mealy' ? `/${f.output[s]![x]}` : ''}`,
                )
                .join(', ')}
            </span>
          ))}
        </span>
      );
    }
    case 'encoding':
      return (
        <span class="mono">
          {stateNamesOf(field.fsmField, expected)
            .map((s) => `${s} = ${expected[`${field.id}.${s}`] ?? '?'}`)
            .join(', ')}
        </span>
      );
    case 'muxNet': {
      const p = parseField(field, expected);
      if (p.status !== 'ok' || p.value.kind !== 'muxNet') return <span>—</span>;
      return (
        <span class="mono">
          {p.value.muxes.map((m, k) => (
            <span key={k} style={{ display: 'block' }}>
              M{k + 1}: selettori {m.select.join(', ')};{' '}
              {m.data.map((d, i) => `d${i} = ${formatBool(d)}`).join(', ')}
            </span>
          ))}
        </span>
      );
    }
    case 'pla': {
      const p = parseField(field, expected);
      if (p.status !== 'ok' || p.value.kind !== 'pla') return <span>—</span>;
      const { products, or } = p.value;
      return (
        <span class="mono">
          {products.map((t, k) => `P${k + 1} = ${formatBool(t)}`).join(', ')}
          {field.outputs.map((o) => (
            <span key={o} style={{ display: 'block' }}>
              {o} = {(or[o] ?? []).map((k) => `P${k + 1}`).join(' + ') || '0'}
            </span>
          ))}
        </span>
      );
    }
    case 'triangle':
      return (
        <span class="mono">
          {field.states
            .flatMap((a, i) =>
              field.states
                .slice(i + 1)
                .map((b) => `${a}${b}: ${expected[`${field.id}.${a}|${b}`] === '=' ? '=' : 'X'}`),
            )
            .join(' · ')}
        </span>
      );
    case 'stepChain':
      return <span class="muted">(passaggi intermedi opzionali)</span>;
    default:
      return <span class="mono">{expected[field.id] ?? '—'}</span>;
  }
}

function PartFeedback(props: {
  part: ExercisePart;
  grade: PartGrade;
  correction: PartCorrection | null;
  onOpenTheory: (t: string) => void;
}) {
  const { grade, correction } = props;
  const cls = grade.score >= grade.max ? 'ok' : grade.score > 0 ? 'partial' : 'ko';
  return (
    <div class={`feedback ${cls}`} role="status">
      <p class="score">
        Punteggio: <strong>{fmtPts(grade.score)}</strong> / {fmtPts(grade.max)} pt
        {grade.cap === 'noSteps' && ' — limitato al 50%: solo il risultato, senza passaggi'}
      </p>
      {correction?.correct && grade.errors.length === 0 && <p>Risposta corretta.</p>}
      {grade.errors.length > 0 && (
        <ul class="errors">
          {grade.errors.map((e) => (
            <li key={e.itemId}>
              {e.label}
              {e.count > 1 && ` (×${e.count})`}:{' '}
              {e.propagated ? (
                <span class="muted">errore propagato, non penalizzato</span>
              ) : (
                <strong>−{fmtPts(e.penalty)} pt</strong>
              )}
              {e.detail && <span class="muted"> — {e.detail}</span>}{' '}
              <a
                href={topicHref(e.theory)}
                onClick={(ev) => {
                  ev.preventDefault();
                  props.onOpenTheory(e.theory);
                }}
              >
                Teoria: {topicLabel(e.theory)}
              </a>
            </li>
          ))}
        </ul>
      )}
      {correction && correction.wrongShare > 0 && (
        <p>
          Parte della risposta mancante o con un errore non riconosciuto: −
          {fmtPts(grade.max * correction.wrongShare)} pt.
        </p>
      )}
      {correction && correction.notes.length > 0 && (
        <ul class="notes">
          {correction.notes.map((n, i) => (
            <li key={i}>{n}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Solution(props: { part: ExercisePart }) {
  const { part } = props;
  return (
    <details class="solution" open>
      <summary>Soluzione</summary>
      {part.expected && part.fields.length > 0 && (
        <dl class="expected">
          {part.fields.map((f) => (
            <div key={f.id}>
              <dt>
                <Md src={f.label} inline />
              </dt>
              <dd>
                <ExpectedValue field={f} expected={part.expected!} />
              </dd>
            </div>
          ))}
        </dl>
      )}
      <ol class="steps">
        {part.solution.map((s, i) => (
          <li key={i}>
            <span class="step-label">
              <Md src={s.label} inline />
            </span>{' '}
            <span class="mono step-value">{s.value}</span>
            {s.note && (
              <span class="muted step-note">
                {' '}
                — <Md src={s.note} inline />
              </span>
            )}
            {s.figure && <FigureView figure={s.figure} />}
          </li>
        ))}
      </ol>
    </details>
  );
}

/**
 * Exam mode (PRD F5): answers and self-assessment live in the exam session (saved at every
 * change); no correction, solution or theory until the exam is submitted (UAC-EXM-3, THE-3).
 */
export interface ExamBinding {
  phase: 'answering' | 'corrected';
  answers: Answers;
  onAnswers: (update: (a: Answers) => Answers) => void;
  self: Record<string, SelfState>;
  onSelf: (update: (s: Record<string, SelfState>) => Record<string, SelfState>) => void;
  sessionId: string;
  attemptId: string;
  startedAt: string;
  durationSec: number;
}

export function ExerciseView(props: {
  exercise: Exercise;
  mode?: AttemptMode;
  /** Answers of an earlier attempt (reopened from the history). */
  initial?: Attempt;
  exam?: ExamBinding;
  onSaved?: (a: Attempt) => void;
}) {
  const ex = props.exercise;
  const exam = props.exam;
  const mode = exam ? 'exam' : (props.mode ?? 'training');
  const rubric = rubricOf(ex);
  const resolved = useMemo(() => resolveExercise(rubric, ex), [ex, rubric]);
  const [ownAnswers, setOwnAnswers] = useState<Answers>(props.initial?.answers ?? {});
  const [frozenAnswers, setFrozenAnswers] = useState<Answers | null>(null);
  const [ownPhase, setPhase] = useState<Phase>('answering');
  const [ownSelf, setOwnSelf] = useState<Record<string, SelfState>>({});
  const answers = exam ? exam.answers : ownAnswers;
  const setAnswers = exam ? exam.onAnswers : setOwnAnswers;
  const self = exam ? exam.self : ownSelf;
  const setSelf = exam ? exam.onSelf : setOwnSelf;
  const phase: Phase = exam ? exam.phase : ownPhase;
  const [showRubric, setShowRubric] = useState(false);
  const [theory, setTheory] = useState<string | null>(null);
  const [hintsShown, setHintsShown] = useState<Record<string, number>>({});
  const [copied, setCopied] = useState(false);
  const [bookmarked, setBookmarked] = useState(false);
  const [chronoOn, setChronoOn] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [message, setMessage] = useState('');
  const [attempted, setAttempted] = useState(false);
  // State, not refs: identity of the attempt survives re-renders (and hot reloads in dev).
  const [started] = useState(() => (exam ? new Date(exam.startedAt) : new Date()));
  const [ownAttemptId] = useState(() => newId());
  const attemptId = exam ? exam.attemptId : ownAttemptId;
  const duration = useRef(exam?.durationSec ?? 0);

  useEffect(() => {
    if (exam) return;
    let alive = true;
    void isBookmarked(ex.id).then((v) => {
      if (alive) setBookmarked(v);
    });
    return () => {
      alive = false;
    };
  }, [ex.id, exam]);

  useEffect(() => {
    if (exam || !chronoOn || phase !== 'answering') return;
    const id = setInterval(() => {
      setElapsedSec(Math.round((Date.now() - started.getTime()) / 1000));
    }, 1000);
    setElapsedSec(Math.round((Date.now() - started.getTime()) / 1000));
    return () => clearInterval(id);
  }, [exam, chronoOn, phase, started]);

  // Answers are frozen once corrected; in the exam, invalid formats count as missing.
  const checked = useMemo(
    () =>
      phase === 'corrected' ? (exam ? dropInvalid(ex, answers) : (frozenAnswers ?? answers)) : null,
    [phase, exam, ex, answers, frozenAnswers],
  );
  const corrected = useMemo(
    () => (checked ? correctExercise(rubric, ex, checked, self) : null),
    [checked, self, ex, rubric],
  );
  const corrections = corrected?.corrections ?? null;
  const grades = corrected?.grades ?? null;
  const total = corrected?.total ?? null;

  const saveAttempt = (
    status: Attempt['status'],
    nextAnswers: Answers,
    nextSelf: Record<string, SelfState>,
  ) => {
    const evalAnswers =
      status === 'seen' ? nextAnswers : exam ? dropInvalid(ex, nextAnswers) : nextAnswers;
    const corr = status === 'seen' ? null : correctExercise(rubric, ex, evalAnswers, nextSelf);
    const attempt = buildAttempt(ex, corr, {
      id: attemptId,
      mode,
      ...(exam ? { examSessionId: exam.sessionId } : {}),
      startedAt: started.toISOString(),
      durationSec: duration.current,
      status,
      answers: nextAnswers,
      self: nextSelf,
    });
    void recordAttempt(attempt)
      .then(() => props.onSaved?.(attempt))
      .catch(() => setMessage('Non è stato possibile salvare il tentativo nello storico.'));
  };

  const invalidFields = () => {
    const out: string[] = [];
    for (const p of ex.parts)
      for (const f of p.fields) if (parseField(f, answers).status === 'invalid') out.push(f.id);
    return out;
  };
  const anyAnswer = ex.parts.some((p) =>
    p.fields.some((f) => parseField(f, answers).status !== 'empty'),
  );

  useEffect(() => {
    if (exam || phase !== 'answering' || !anyAnswer) return;
    const onUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onUnload);
    return () => window.removeEventListener('beforeunload', onUnload);
  }, [exam, phase, anyAnswer]);

  const onCorrect = () => {
    setAttempted(true);
    const bad = invalidFields();
    if (bad.length) {
      setMessage('Correggi prima il formato dei campi segnalati (non conta come errore).');
      document.getElementById(fid(bad[0]!))?.focus();
      return;
    }
    duration.current = Math.round((Date.now() - started.getTime()) / 1000);
    setFrozenAnswers(answers);
    setMessage('');
    setPhase('corrected');
    saveAttempt('done', answers, self);
  };

  const onShowSolution = () => {
    duration.current = Math.round((Date.now() - started.getTime()) / 1000);
    setMessage('');
    setPhase('seen');
    saveAttempt('seen', answers, self);
  };

  const correctRef = useRef(onCorrect);
  correctRef.current = onCorrect;
  useEffect(() => {
    if (exam) return;
    const onShortcut = () => {
      if (phase === 'answering' && anyAnswer) correctRef.current();
    };
    window.addEventListener('app:correct', onShortcut);
    return () => window.removeEventListener('app:correct', onShortcut);
  }, [exam, phase, anyAnswer]);

  const copyLink = () => {
    const url = `${window.location.origin}${window.location.pathname}${href('allenamento', 'esercizio', ex.id)}`;
    copyText(url, 'Link esercizio copiato negli appunti');
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const onBookmark = () => {
    void toggleBookmark(ex).then((saved) => {
      setBookmarked(saved);
      showToast(saved ? 'Aggiunto ai preferiti' : 'Rimosso dai preferiti');
    });
  };

  const onClearAnswers = () => {
    setOwnAnswers({});
    setOwnSelf({});
    setHintsShown({});
    setAttempted(false);
    setMessage('');
    showToast('Risposte svuotate');
  };

  const onNewVariant = () => {
    const nextId = newVariantId(ex.id);
    if (!nextId) return;
    window.location.hash = href('allenamento', 'esercizio', nextId);
    window.scrollTo(0, 0);
  };

  const done = phase !== 'answering';
  const targetMin = TARGET_MINUTES[ex.rubricId] ?? 15;
  const canVariant = !exam && ex.id.startsWith('gen:');
  return (
    <article class="exercise">
      <header class="exercise-head">
        <h2>{ex.title}</h2>
        <p class="meta">
          {ex.examType && <span class="badge">{ex.examType}</span>} {fmtPts(ex.points)} punti ·
          difficoltà {DIFF[ex.difficulty]}
          {!exam && chronoOn && (
            <span class="mono">
              {' '}
              · ⏱ {fmtClock(elapsedSec)} <span class="muted">(~{targetMin} min)</span>
            </span>
          )}
        </p>
        <div class="toolbar">
          <button
            type="button"
            class="btn"
            disabled={!!exam && phase === 'answering'}
            title={
              exam && phase === 'answering' ? 'Disponibile dopo la consegna della prova' : undefined
            }
            onClick={() => setTheory(ex.topics[0] ?? null)}
          >
            Teoria
          </button>
          {!(exam && phase === 'answering') && GUIDE_BY_RUBRIC[ex.rubricId] && (
            <button
              type="button"
              class="btn"
              onClick={() => setTheory(`card:${GUIDE_BY_RUBRIC[ex.rubricId]!}`)}
            >
              Guida passo-passo
            </button>
          )}
          {!(exam && phase === 'answering') && (
            <button
              type="button"
              class="btn"
              aria-expanded={showRubric}
              onClick={() => setShowRubric(!showRubric)}
            >
              Criteri di valutazione
            </button>
          )}
          {!exam && (
            <>
              <button
                type="button"
                class="btn share-btn"
                aria-pressed={bookmarked}
                onClick={onBookmark}
              >
                {bookmarked ? '★ Preferito' : '☆ Preferito'}
              </button>
              <button
                type="button"
                class="btn share-btn"
                aria-pressed={chronoOn}
                onClick={() => setChronoOn((v) => !v)}
                title="Attiva o nascondi il cronometro personale"
              >
                {chronoOn ? '⏱ Nascondi tempo' : '⏱ Cronometro'}
              </button>
              <button type="button" class="btn share-btn" onClick={copyLink}>
                {copied ? 'Link copiato ✓' : 'Copia link'}
              </button>
              <button type="button" class="btn share-btn" onClick={() => window.print()}>
                Stampa
              </button>
            </>
          )}
        </div>
      </header>
      {showRubric && (
        <RubricPanel
          parts={ex.parts.map((p, i) => ({
            label: `Parte ${String.fromCharCode(97 + i)}`,
            resolved: resolved[p.id]!,
          }))}
          onOpenTheory={setTheory}
        />
      )}
      <Md src={ex.statement} class="statement" />
      {ex.figure && <FigureView figure={ex.figure} interactive={done} />}
      {ex.parts.map((p, i) => {
        const grade = grades?.[i];
        const corr = corrections?.[p.id] ?? null;
        const items = selfItemsOf(p, resolved[p.id]!);
        return (
          <section class="part" key={p.id} aria-labelledby={`part-${p.id}`}>
            <h3 id={`part-${p.id}`}>
              Parte {String.fromCharCode(97 + i)}{' '}
              <span class="muted">({fmtPts(resolved[p.id]!.max)} pt)</span>
            </h3>
            <Md src={p.prompt} />
            {p.fields.map((f) => (
              <FieldInput
                key={f.id}
                field={f}
                answers={answers}
                disabled={done}
                showIncomplete={attempted}
                verdict={corr && f.id in corr.fieldOk ? corr.fieldOk[f.id] : undefined}
                expected={phase === 'corrected' && corr ? p.expected : undefined}
                onChange={(k, v) => setAnswers((a) => ({ ...a, [k]: v }))}
                onPatch={(patch) => setAnswers((a) => ({ ...a, ...patch }))}
              />
            ))}
            {!exam &&
              phase === 'answering' &&
              (() => {
                const hints = progressiveHints(ex, p);
                const nHints = hintsShown[p.id] ?? 0;
                return (
                  <div class="hint-box">
                    {nHints < hints.length && (
                      <button
                        type="button"
                        class="btn small"
                        onClick={() =>
                          setHintsShown((h) => ({
                            ...h,
                            [p.id]: Math.min(hints.length, nHints + 1),
                          }))
                        }
                      >
                        Aiuto ({nHints}/{hints.length})
                      </button>
                    )}
                    {nHints > 0 && (
                      <ol class="hint-list">
                        {hints.slice(0, nHints).map((txt, hi) => (
                          <li key={hi}>{txt}</li>
                        ))}
                      </ol>
                    )}
                  </div>
                );
              })()}
            {phase === 'corrected' && grade && (
              <>
                <PartFeedback part={p} grade={grade} correction={corr} onOpenTheory={setTheory} />
                <SelfCheck
                  items={items}
                  showResultOnly={!!p.stepsRequired}
                  showNotDone={p.grading === 'self'}
                  value={self[p.id] ?? { errors: {}, resultOnly: false }}
                  onChange={(v) => {
                    const nextSelf = { ...self, [p.id]: v };
                    setSelf(() => nextSelf);
                    saveAttempt('done', checked ?? answers, nextSelf);
                  }}
                  onOpenTheory={setTheory}
                />
              </>
            )}
            {done && <Solution part={p} />}
          </section>
        );
      })}
      <footer class="exercise-foot">
        {phase === 'answering' && !exam && (
          <>
            <button type="button" class="btn primary" onClick={onCorrect} disabled={!anyAnswer}>
              Correggi
            </button>
            <button type="button" class="btn" onClick={onShowSolution}>
              Mostra soluzione
            </button>
            {anyAnswer && (
              <button type="button" class="btn" onClick={onClearAnswers}>
                Svuota risposte
              </button>
            )}
          </>
        )}
        {done && canVariant && (
          <p class="toolbar">
            <button type="button" class="btn primary" onClick={onNewVariant}>
              Rifai con nuovi dati
            </button>
          </p>
        )}
        {phase === 'seen' && (
          <p class="notice">
            Soluzione vista senza rispondere: il tentativo non conta come svolto.
          </p>
        )}
        {total && (
          <p class="total" role="status">
            Totale stimato: <strong>{fmtPts(total.score)}</strong> / {fmtPts(total.points)} pt
          </p>
        )}
        {message && (
          <p class="field-error" role="alert">
            {message}
          </p>
        )}
      </footer>
      <TheoryDrawer
        topicId={theory}
        related={[...new Set([...ex.topics, ...ex.parts.flatMap((p) => p.topics)])]}
        onClose={() => setTheory(null)}
      />
    </article>
  );
}
