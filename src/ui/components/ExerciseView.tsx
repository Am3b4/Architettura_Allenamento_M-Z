// One exercise: statement, answer fields, "Correggi" / "Mostra soluzione", automatic
// correction + self-assessment, rubric, theory (UAC-TRN-4/5, COR-*, RUB-1, THE-3).

import { useMemo, useRef, useState } from 'preact/hooks';
import { parseField } from '../../engine/answers';
import {
  correctPart,
  gradeAnswer,
  resolveExercise,
  type PartCorrection,
} from '../../engine/correct';
import type { AnswerField, Answers, Exercise, ExercisePart } from '../../engine/exercise';
import { gradeExercise, type PartGrade, type ResolvedPart } from '../../engine/grading';
import { parseBool, toDisplay } from '../../engine/bool';
import type { Attempt, AttemptMode } from '../../storage';
import { rubricOf } from '../catalog';
import { getStore, newId } from '../store';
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

export function ExerciseView(props: {
  exercise: Exercise;
  mode?: AttemptMode;
  /** Answers of an earlier attempt (reopened from the history). */
  initial?: Attempt;
  onSaved?: (a: Attempt) => void;
}) {
  const ex = props.exercise;
  const mode = props.mode ?? 'training';
  const rubric = rubricOf(ex);
  const resolved = useMemo(() => resolveExercise(rubric, ex), [ex, rubric]);
  const [answers, setAnswers] = useState<Answers>(props.initial?.answers ?? {});
  const [phase, setPhase] = useState<Phase>('answering');
  const [self, setSelf] = useState<Record<string, SelfState>>({});
  const [showRubric, setShowRubric] = useState(false);
  const [theory, setTheory] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  // State, not refs: identity of the attempt survives re-renders (and hot reloads in dev).
  const [started] = useState(() => new Date());
  const [attemptId] = useState(() => newId());
  const duration = useRef(0);

  const corrections = useMemo(() => {
    if (phase !== 'corrected') return null;
    const out: Record<string, PartCorrection | null> = {};
    for (const p of ex.parts)
      out[p.id] = p.check
        ? correctPart(
            ex,
            p,
            answers,
            resolved[p.id]!.items.map((i) => i.id),
          )
        : null;
    return out;
    // Answers are frozen once corrected.
  }, [phase, ex, resolved]);

  const grades = useMemo(() => {
    if (!corrections) return null;
    return ex.parts.map((p) => {
      const s = self[p.id];
      const errors = Object.entries(s?.errors ?? {}).map(([itemId, count]) => ({ itemId, count }));
      return gradeAnswer(resolved[p.id]!, corrections[p.id] ?? null, {
        errors,
        resultOnly: s?.resultOnly ?? false,
      });
    });
  }, [corrections, self, ex, resolved]);
  const total = grades ? gradeExercise(ex.points, grades) : null;

  const save = (status: Attempt['status'], partGrades: PartGrade[] | null) => {
    const result = (partGrades ?? []).map((g, i) => ({
      partId: ex.parts[i]!.id,
      score: g.score,
      max: g.max,
      errors: g.errors.filter((e) => !e.propagated).map((e) => e.itemId),
      ...(self[ex.parts[i]!.id]?.resultOnly ? { resultOnly: true } : {}),
    }));
    const attempt: Attempt = {
      id: attemptId,
      exerciseId: ex.id,
      title: ex.title,
      examType: ex.examType,
      rubricId: ex.rubricId,
      topics: ex.topics,
      mode,
      startedAt: started.toISOString(),
      durationSec: duration.current,
      status,
      answers,
      result,
      score: status === 'seen' ? 0 : gradeExercise(ex.points, partGrades ?? []).score,
      max: ex.points,
    };
    void getStore()
      .then((s) => s.putAttempt(attempt))
      .then(() => props.onSaved?.(attempt))
      .catch(() => setMessage('Non è stato possibile salvare il tentativo nello storico.'));
  };

  // Self-assessment changes after the correction update the saved attempt (UAC-COR-6).
  const lastSaved = useRef<string>('');
  if (phase === 'corrected' && grades) {
    const key = JSON.stringify(grades.map((g) => [g.score, g.errors.map((e) => e.itemId)]));
    if (key !== lastSaved.current) {
      lastSaved.current = key;
      queueMicrotask(() => save('done', grades));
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
    save('seen', null);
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
          <button type="button" class="btn" onClick={() => setTheory(ex.topics[0] ?? null)}>
            Teoria
          </button>
          <button
            type="button"
            class="btn"
            aria-expanded={showRubric}
            onClick={() => setShowRubric(!showRubric)}
          >
            Criteri di valutazione
          </button>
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
        {phase === 'answering' && (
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
