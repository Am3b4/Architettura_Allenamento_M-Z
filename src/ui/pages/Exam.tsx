// Simulazione d'esame (PRD F5): configurazione, prova a tempo con salvataggio automatico,
// consegna, correzione + autovalutazione e voto stimato (UAC-EXM-1…5, THE-3).

import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { EXAM_DEFAULTS } from '../../../content/exam';
import { parseField } from '../../engine/answers';
import { correctExercise, dropInvalid } from '../../engine/correct';
import type { Answers, Exercise } from '../../engine/exercise';
import type { Attempt, ExamConfig, ExamSession } from '../../storage';
import { buildAttempt, recordAttempt } from '../attempt';
import { rubricOf } from '../catalog';
import { ExerciseView } from '../components/ExerciseView';
import { fmtPts, type SelfState } from '../components/rubric';
import {
  composeExam,
  DEFAULT_CONFIG,
  examExercise,
  examVote,
  formatClock,
  newExamSession,
  recentBankIds,
  remainingSec,
  stopClock,
} from '../exam';
import { href } from '../router';
import { getStore, newId } from '../store';

const STATUS: Record<ExamSession['status'], string> = {
  running: 'in corso',
  submitted: 'da correggere',
  graded: 'corretta',
};

// ---------------------------------------------------------------- start page

function Start() {
  const [config, setConfig] = useState<ExamConfig>(DEFAULT_CONFIG);
  const [exams, setExams] = useState<ExamSession[] | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    void getStore()
      .then((s) => s.listExams())
      .then(setExams);
  }, []);

  const start = async () => {
    setBusy(true);
    const s = await getStore();
    const { items } = composeExam(config, recentBankIds(await s.listExams()));
    const session = newExamSession(newId(), config, items);
    await s.putExam(session);
    window.location.hash = href('simulazione', session.id);
  };

  const open = exams?.find((e) => e.status !== 'graded');
  return (
    <>
      <h1>Simulazione d’esame</h1>
      <p class="lead">
        Uno scritto completo: 6 esercizi nell’ordine dell’esame (E1…E6) per 30 punti, con la
        distribuzione dei punti di un appello recente. Niente correzioni né soluzioni finché non
        consegni; le risposte si salvano da sole.
      </p>
      {open && (
        <p class="notice">
          Hai una simulazione {STATUS[open.status]}.{' '}
          <a href={href('simulazione', open.id)}>Riprendila</a>.
        </p>
      )}
      <form
        class="exam-config"
        onSubmit={(e) => {
          e.preventDefault();
          void start();
        }}
      >
        <label>
          Durata (minuti){' '}
          <input
            type="number"
            min={10}
            max={300}
            step={5}
            value={config.durationMin}
            onInput={(e) =>
              setConfig({
                ...config,
                durationMin: Math.min(300, Math.max(10, Number(e.currentTarget.value) || 150)),
              })
            }
          />
        </label>
        <div>
          <label>
            <input
              type="checkbox"
              checked={config.dsa}
              onChange={(e) => setConfig({ ...config, dsa: e.currentTarget.checked })}
            />{' '}
            Prova DSA (voto riscalato su 30)
          </label>{' '}
          <label>
            esercizi svolti:{' '}
            <select
              value={config.dsaCount}
              disabled={!config.dsa}
              onChange={(e) =>
                setConfig({ ...config, dsaCount: Number(e.currentTarget.value) as 3 | 4 })
              }
            >
              <option value={3}>i primi 3</option>
              <option value={4}>i primi 4</option>
            </select>
          </label>
        </div>
        <label>
          <input
            type="checkbox"
            checked={config.allowPause}
            onChange={(e) => setConfig({ ...config, allowPause: e.currentTarget.checked })}
          />{' '}
          Consenti la pausa del timer
        </label>
        <p>
          <button type="submit" class="btn primary" disabled={busy}>
            Inizia la simulazione
          </button>
        </p>
        <p class="hint">
          Il tempo scorre anche se chiudi la pagina. Durante la prova la Teoria è disabilitata.
        </p>
      </form>
      {exams && exams.length > 0 && (
        <section>
          <h2>Simulazioni precedenti</h2>
          <ul class="exam-list">
            {exams.map((e) => (
              <li key={e.id}>
                <a href={href('simulazione', e.id)}>
                  {new Date(e.createdAt).toLocaleString('it-IT')}
                </a>{' '}
                — {e.config.dsa ? `DSA (${e.items.length} esercizi), ` : ''}
                {e.status === 'graded' && e.vote !== undefined
                  ? `voto ${fmtPts(e.vote)}/30${e.vote >= EXAM_DEFAULTS.passVote ? '' : ' (insufficiente)'}`
                  : STATUS[e.status]}
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

// ---------------------------------------------------------------- clock

function Clock(props: { session: ExamSession; onExpire: () => void }) {
  const [, tick] = useState(0);
  const expired = useRef(false);
  const left = remainingSec(props.session);
  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 1000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    if (left <= 0 && !expired.current) {
      expired.current = true;
      props.onExpire();
    }
  });
  const warn = left <= 10 * 60;
  return (
    <span class={`clock${warn ? ' warn' : ''}`} role="timer" aria-live="off">
      {formatClock(left)}
    </span>
  );
}

// ---------------------------------------------------------------- session page

function answered(ex: Exercise, a: Answers): boolean {
  return ex.parts.some((p) => p.fields.some((f) => parseField(f, a).status !== 'empty'));
}

function invalidCount(ex: Exercise, a: Answers): number {
  return ex.parts.reduce(
    (n, p) => n + p.fields.filter((f) => parseField(f, a).status === 'invalid').length,
    0,
  );
}

function Session(props: { id: string }) {
  const [session, setSession] = useState<ExamSession | null | undefined>(undefined);
  const [current, setCurrent] = useState(0);
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState('');
  const viewStart = useRef(Date.now());

  useEffect(() => {
    void getStore()
      .then((s) => s.getExam(props.id))
      .then((s) => setSession(s ?? null));
  }, [props.id]);

  const exercises = useMemo(
    () => (session ? session.items.map((it) => examExercise(it)) : []),
    [session?.id],
  );

  // Autosave: every change is written (debounced) and flushed when the page is hidden.
  const latest = useRef<ExamSession | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flush = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    const s = latest.current;
    if (s)
      void getStore()
        .then((st) => st.putExam(s))
        .catch(() => setError('Salvataggio non riuscito: non chiudere la pagina.'));
  };
  useEffect(() => {
    if (!session) return;
    latest.current = session;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(flush, 250);
  }, [session]);
  useEffect(() => {
    const onHide = () => flush();
    window.addEventListener('pagehide', onHide);
    document.addEventListener('visibilitychange', onHide);
    return () => {
      window.removeEventListener('pagehide', onHide);
      document.removeEventListener('visibilitychange', onHide);
      flush();
    };
  }, []);

  /** Adds the time spent on the visible exercise (only while the clock runs). */
  const withItemTime = (s: ExamSession): ExamSession => {
    const now = Date.now();
    const delta = s.runningSince ? Math.round((now - viewStart.current) / 1000) : 0;
    viewStart.current = now;
    if (!delta) return s;
    const itemSec = s.items.map((_, i) => s.itemSec?.[i] ?? 0);
    itemSec[current] = (itemSec[current] ?? 0) + delta;
    return { ...s, itemSec };
  };

  if (session === undefined) return <p>Caricamento…</p>;
  if (session === null)
    return (
      <>
        <h1>Simulazione non trovata</h1>
        <p>
          <a href={href('simulazione')}>Inizia una nuova simulazione</a>
        </p>
      </>
    );
  if (exercises.some((e) => !e))
    return <p class="notice">Un esercizio di questa simulazione non è più disponibile.</p>;
  const exs = exercises as Exercise[];

  const go = (i: number) => {
    setSession((s) => (s ? withItemTime(s) : s));
    setCurrent(i);
    window.scrollTo(0, 0);
  };

  const submit = async () => {
    setConfirm(false);
    const s = stopClock(withItemTime(session));
    const attemptIds = s.items.map(() => newId());
    // Self-assessed parts start as "not done" (0 points): the student unticks the ones done.
    const self = exs.map((ex) =>
      Object.fromEntries(
        ex.parts
          .filter((p) => p.grading === 'self')
          .map((p) => [p.id, { errors: {}, resultOnly: false, notDone: true }]),
      ),
    );
    const results = exs.map((ex, i) =>
      correctExercise(rubricOf(ex), ex, dropInvalid(ex, s.answers[i] ?? {}), self[i]),
    );
    const submittedAt = new Date().toISOString();
    try {
      for (const [i, ex] of exs.entries())
        await recordAttempt(
          buildAttempt(ex, results[i]!, {
            id: attemptIds[i]!,
            mode: 'exam',
            examSessionId: s.id,
            startedAt: s.createdAt,
            durationSec: s.itemSec?.[i] ?? 0,
            status: 'done',
            answers: s.answers[i] ?? {},
            self: self[i]!,
          }),
        );
    } catch {
      setError('Non è stato possibile salvare i risultati nello storico.');
    }
    setSession({
      ...s,
      status: 'submitted',
      submittedAt,
      attemptIds,
      scores: results.map((r) => r.total.score),
      self,
    });
    setCurrent(0);
    window.scrollTo(0, 0);
  };

  const togglePause = () =>
    setSession((s) => {
      if (!s) return s;
      if (s.runningSince) return stopClock(withItemTime(s));
      viewStart.current = Date.now();
      return { ...s, runningSince: new Date().toISOString() };
    });

  const running = session.status === 'running';
  const paused = running && !session.runningSince;
  const vote = examVote(session.items, session.scores ?? []);
  const ex = exs[current]!;
  const invalid = exs.reduce((n, e, i) => n + invalidCount(e, session.answers[i] ?? {}), 0);
  const unanswered = exs.filter((e, i) => !answered(e, session.answers[i] ?? {})).length;

  const onSaved = (i: number) => (a: Attempt) =>
    setSession((s) => {
      if (!s || s.status === 'running') return s;
      const scores = s.items.map((_, k) => (k === i ? a.score : (s.scores?.[k] ?? 0)));
      const v = examVote(s.items, scores);
      return { ...s, scores, ...(s.status === 'graded' ? { vote: v.vote } : {}) };
    });

  return (
    <>
      <div class="exam-bar">
        <strong>Simulazione</strong>
        {running ? (
          <>
            <Clock session={session} onExpire={() => void submit()} />
            {session.config.allowPause && (
              <button type="button" class="btn" onClick={togglePause}>
                {paused ? 'Riprendi' : 'Pausa'}
              </button>
            )}
            <button type="button" class="btn primary" onClick={() => setConfirm(true)}>
              Consegna
            </button>
          </>
        ) : (
          <span>
            Voto stimato: <strong>{fmtPts(vote.vote)}</strong>/30 —{' '}
            {vote.passed ? 'sufficiente' : 'insufficiente'}
          </span>
        )}
      </div>
      {confirm && (
        <div class="confirm" role="alertdialog" aria-labelledby="submit-q">
          <p id="submit-q">
            Consegnare la prova? Dopo la consegna non potrai più modificare le risposte.
            {unanswered > 0 && ` Esercizi senza risposte: ${unanswered}.`}
            {invalid > 0 &&
              ` ${invalid} ${invalid === 1 ? 'campo ha' : 'campi hanno'} un formato non valido e ${invalid === 1 ? 'sarà considerato vuoto' : 'saranno considerati vuoti'}.`}
          </p>
          <button type="button" class="btn primary" onClick={() => void submit()}>
            Sì, consegna
          </button>{' '}
          <button type="button" class="btn" onClick={() => setConfirm(false)}>
            Continua la prova
          </button>
        </div>
      )}
      {error && (
        <p class="field-error" role="alert">
          {error}
        </p>
      )}
      {!running && (
        <section class="exam-summary">
          <h1>Risultato della simulazione</h1>
          <p>
            Le parti automatiche sono già corrette. Le parti in <strong>autovalutazione</strong>{' '}
            partono da 0 punti («non svolta»): in ogni esercizio confronta il tuo foglio con la
            soluzione, togli la spunta alle parti che hai svolto e segna gli errori. Il voto si
            aggiorna.
          </p>
          <table class="history">
            <thead>
              <tr>
                <th scope="col">Esercizio</th>
                <th scope="col">Punteggio</th>
              </tr>
            </thead>
            <tbody>
              {session.items.map((it, i) => (
                <tr key={i}>
                  <td>
                    <button type="button" class="linklike" onClick={() => go(i)}>
                      <span class="badge">{it.examType}</span> {exs[i]!.title}
                    </button>
                  </td>
                  <td>
                    {fmtPts(session.scores?.[i] ?? 0)} / {fmtPts(it.points)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row">Totale</th>
                <td>
                  {fmtPts(vote.score)} / {fmtPts(vote.max)}
                  {session.config.dsa && ` → ${fmtPts(vote.vote)}/30`}
                </td>
              </tr>
            </tfoot>
          </table>
          <p class="hint">
            Voto stimato con criteri di correzione ipotetici (non quelli ufficiali della docente).
          </p>
          {session.status === 'submitted' ? (
            <p>
              <button
                type="button"
                class="btn primary"
                onClick={() => setSession({ ...session, status: 'graded', vote: vote.vote })}
              >
                Ho finito l’autovalutazione
              </button>
            </p>
          ) : (
            <p role="status">
              Simulazione corretta: <strong>{fmtPts(vote.vote)}/30</strong>,{' '}
              {vote.passed ? 'sufficiente' : 'insufficiente'}.{' '}
              <a href={href('simulazione')}>Nuova simulazione</a> ·{' '}
              <a href={href('statistiche')}>Statistiche</a>
            </p>
          )}
        </section>
      )}
      <nav class="exam-tabs" aria-label="Esercizi della prova">
        {session.items.map((it, i) => (
          <button
            key={i}
            type="button"
            class={`btn${i === current ? ' primary' : ''}`}
            aria-current={i === current ? 'step' : undefined}
            onClick={() => go(i)}
          >
            {it.examType} · {fmtPts(it.points)} pt
            {running && answered(exs[i]!, session.answers[i] ?? {}) && ' ✓'}
          </button>
        ))}
      </nav>
      {paused ? (
        <p class="notice">Prova in pausa: il testo è nascosto finché non riprendi.</p>
      ) : (
        <ExerciseView
          key={`${session.id}-${current}-${running ? 'a' : 'c'}`}
          exercise={ex}
          exam={{
            phase: running ? 'answering' : 'corrected',
            answers: session.answers[current] ?? {},
            onAnswers: (update) =>
              setSession((s) =>
                s && s.status === 'running'
                  ? {
                      ...s,
                      answers: s.answers.map((a, k) => (k === current ? update(a) : a)),
                    }
                  : s,
              ),
            self: (session.self?.[current] ?? {}) as Record<string, SelfState>,
            onSelf: (update) =>
              setSession((s) => {
                if (!s) return s;
                const self = s.items.map((_, k) => s.self?.[k] ?? {});
                self[current] = update(self[current] as Record<string, SelfState>);
                return { ...s, self };
              }),
            sessionId: session.id,
            attemptId: session.attemptIds?.[current] ?? `${session.id}-${current}`,
            startedAt: session.createdAt,
            durationSec: session.itemSec?.[current] ?? 0,
          }}
          onSaved={onSaved(current)}
        />
      )}
      <p class="toolbar exam-nav">
        <button type="button" class="btn" disabled={current === 0} onClick={() => go(current - 1)}>
          ← Precedente
        </button>
        <button
          type="button"
          class="btn"
          disabled={current === exs.length - 1}
          onClick={() => go(current + 1)}
        >
          Successivo →
        </button>
      </p>
    </>
  );
}

export function Exam(props: { params: string[] }) {
  const [id] = props.params;
  return id ? <Session key={id} id={id} /> : <Start />;
}
