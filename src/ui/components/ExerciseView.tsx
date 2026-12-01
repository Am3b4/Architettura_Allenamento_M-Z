// One exercise: statement, answer fields, "Correggi" / "Mostra soluzione", automatic
// correction + self-assessment, rubric, theory (UAC-TRN-4/5, COR-*, RUB-1, THE-3).

import { useMemo, useRef, useState } from 'preact/hooks';
import { parseField, stateNamesOf } from '../../engine/answers';
import {
  correctExercise,
  dropInvalid,
  resolveExercise,
  type PartCorrection,
} from '../../engine/correct';
import type { AnswerField, Answers, Exercise, ExercisePart } from '../../engine/exercise';
import type { PartGrade, ResolvedPart } from '../../engine/grading';
import { formatBool, parseBool, toDisplay } from '../../engine/bool';
import type { Attempt, AttemptMode } from '../../storage';
import { rubricOf } from '../catalog';
import { buildAttempt, recordAttempt } from '../attempt';
import { newId } from '../store';
import { topicHref, topicLabel } from '../theory';
import { FieldInput } from './fields';
import { FigureView } from './FigureView';
import { BoolView, Md } from './Md';
import { RubricPanel, SelfCheck, fmtPts, type SelfState } from './rubric';
import { TheoryDrawer } from './TheoryDrawer';

type Phase = 'answering' | 'corrected' | 'seen';

const DIFF = ['', 'facile', 'media', 'difficile'];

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
            <li key={i}>
              <Md src={n} inline />
            </li>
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
  const [ownPhase, setPhase] = useState<Phase>('answering');
  const [ownSelf, setOwnSelf] = useState<Record<string, SelfState>>({});
  const answers = exam ? exam.answers : ownAnswers;
  const setAnswers = exam ? exam.onAnswers : setOwnAnswers;
  const self = exam ? exam.self : ownSelf;
  const setSelf = exam ? exam.onSelf : setOwnSelf;
  const phase: Phase = exam ? exam.phase : ownPhase;
  const [showRubric, setShowRubric] = useState(false);
  const [theory, setTheory] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  // State, not refs: identity of the attempt survives re-renders (and hot reloads in dev).
  const [started] = useState(() => (exam ? new Date(exam.startedAt) : new Date()));
  const [ownAttemptId] = useState(() => newId());
  const attemptId = exam ? exam.attemptId : ownAttemptId;
  const duration = useRef(exam?.durationSec ?? 0);

  // Answers are frozen once corrected; in the exam, invalid formats count as missing.
  const checked = useMemo(
    () => (phase === 'corrected' ? (exam ? dropInvalid(ex, answers) : answers) : null),
    [phase, ex],
  );
  const corrected = useMemo(
    () => (checked ? correctExercise(rubric, ex, checked, self) : null),
    [checked, self, ex, rubric],
  );
  const corrections = corrected?.corrections ?? null;
  const grades = corrected?.grades ?? null;
  const total = corrected?.total ?? null;

  const save = (status: Attempt['status']) => {
    const attempt = buildAttempt(ex, status === 'seen' ? null : corrected, {
      id: attemptId,
      mode,
      ...(exam ? { examSessionId: exam.sessionId } : {}),
      startedAt: started.toISOString(),
      durationSec: duration.current,
      status,
      answers,
      self,
    });
    void recordAttempt(attempt)
      .then(() => props.onSaved?.(attempt))
      .catch(() => setMessage('Non è stato possibile salvare il tentativo nello storico.'));
  };

  // Self-assessment changes after the correction update the saved attempt (UAC-COR-6).
  const lastSaved = useRef<string>('');
  if (phase === 'corrected' && grades) {
    const key = JSON.stringify(grades.map((g) => [g.score, g.errors.map((e) => e.itemId)]));
    if (key !== lastSaved.current) {
      lastSaved.current = key;
      queueMicrotask(() => save('done'));
    }
  }

  const invalidFields = () => {
    const out: string[] = [];
    for (const p of ex.parts)
      for (const f of p.fields) if (parseField(f, answers).status === 'invalid') out.push(f.id);
    return out;
  };
  const anyAnswer = ex.parts.some((p) =>
    p.fields.some((f) => parseField(f, answers).status !== 'empty'),
  );

  const onCorrect = () => {
    const bad = invalidFields();
    if (bad.length) {
      setMessage('Correggi prima il formato dei campi segnalati (non conta come errore).');
      document.getElementById(`fld-${bad[0]}`)?.focus();
      return;
    }
    duration.current = Math.round((Date.now() - started.getTime()) / 1000);
    setMessage('');
    setPhase('corrected');
  };

  const onShowSolution = () => {
    duration.current = Math.round((Date.now() - started.getTime()) / 1000);
    setPhase('seen');
    save('seen');
  };

  const done = phase !== 'answering';
  return (
    <article class="exercise">
      <header class="exercise-head">
        <h2>{ex.title}</h2>
        <p class="meta">
          {ex.examType && <span class="badge">{ex.examType}</span>} {fmtPts(ex.points)} punti ·
          difficoltà {DIFF[ex.difficulty]}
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
      {ex.figure && <FigureView figure={ex.figure} />}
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
                verdict={corr && f.id in corr.fieldOk ? corr.fieldOk[f.id] : undefined}
                onChange={(k, v) => setAnswers((a) => ({ ...a, [k]: v }))}
              />
            ))}
            {phase === 'corrected' && grade && (
              <>
                <PartFeedback part={p} grade={grade} correction={corr} onOpenTheory={setTheory} />
                <SelfCheck
                  items={items}
                  showResultOnly={!!p.stepsRequired}
                  showNotDone={p.grading === 'self'}
                  value={self[p.id] ?? { errors: {}, resultOnly: false }}
                  onChange={(v) => setSelf((s) => ({ ...s, [p.id]: v }))}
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
          </>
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
