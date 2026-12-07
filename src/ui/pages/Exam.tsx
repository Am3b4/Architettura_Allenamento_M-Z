// Simulazione d'esame (PRD F5): configurazione, prova a tempo con salvataggio automatico,
// consegna, correzione + autovalutazione e voto stimato (UAC-EXM-1…5, THE-3).

import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { EXAM_DEFAULTS } from '../../../content/exam';
import { parseField } from '../../engine/answers';
import { correctExercise, dropInvalid } from '../../engine/correct';
import type { Answers, Exercise } from '../../engine/exercise';
import { newSeed } from '../../generators';
import type { Attempt, ExamConfig, ExamSession } from '../../storage';
import { buildAttempt, recordAttempt } from '../attempt';
import { rubricOf } from '../catalog';
import { ExerciseView } from '../components/ExerciseView';
import { FigureView } from '../components/FigureView';
import { Md } from '../components/Md';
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
import { showToast } from '../toast';

const STATUS: Record<ExamSession['status'], string> = {
  running: 'in corso',
  submitted: 'da correggere',
  graded: 'corretta',
};

// ---------------------------------------------------------------- start page

function Start() {
  const [config, setConfig] = useState<ExamConfig>(DEFAULT_CONFIG);
  const [durationText, setDurationText] = useState(String(DEFAULT_CONFIG.durationMin));
  const [exams, setExams] = useState<ExamSession[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    void getStore()
      .then((s) => s.listExams())
      .then(setExams)
      .catch(() => {
        setError('Non è stato possibile caricare le simulazioni salvate.');
        setExams([]);
      });
  }, []);

  const clampDuration = () =>
    Math.min(300, Math.max(10, Math.round(Number(durationText) || DEFAULT_CONFIG.durationMin)));

  const start = async () => {
    setBusy(true);
    setError('');
    try {
      const durationMin = clampDuration();
      const finalConfig = { ...config, durationMin };
      const s = await getStore();
      const seed = newSeed();
      const { items } = composeExam(finalConfig, recentBankIds(await s.listExams()), seed);
      const session = newExamSession(newId(), finalConfig, items, new Date(), seed);
      await s.putExam(session);
      window.location.hash = href('simulazione', session.id);
    } catch {
      setError('Non è stato possibile avviare la simulazione.');
    } finally {
      setBusy(false);
    }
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
      {error && (
        <p class="field-error" role="alert">
          {error}
        </p>
      )}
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
            value={durationText}
            onInput={(e) => setDurationText(e.currentTarget.value)}
            onBlur={() => {
              const n = clampDuration();
              setDurationText(String(n));
              setConfig((c) => ({ ...c, durationMin: n }));
            }}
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
  const active = !!props.session.runningSince && left > 0;
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => tick((n) => n + 1), 1000);
    return () => clearInterval(t);
  }, [active]);
  useEffect(() => {
    if (left <= 0 && !expired.current) {
      expired.current = true;
      props.onExpire();
    }
  }, [left, props.onExpire]);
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
  const [confirmAction, setConfirmAction] = useState<'submit' | 'abandon' | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [printSolutions, setPrintSolutions] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const submittingRef = useRef(false);
  const [error, setError] = useState('');
  const viewStart = useRef(Date.now());

  useEffect(() => {
    void getStore()
      .then((s) => s.getExam(props.id))
      .then((s) => {
        setSession(s ?? null);
        if (s && typeof s.currentIndex === 'number') {
          setCurrent(Math.max(0, Math.min(s.items.length - 1, s.currentIndex)));
        }
      })
      .catch(() => {
        setError('Errore nel caricamento della simulazione.');
        setSession(null);
      });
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
        {error && (
          <p class="field-error" role="alert">
            {error}
          </p>
        )}
        <p>
          <a href={href('simulazione')}>Inizia una nuova simulazione</a>
        </p>
      </>
    );
  if (exercises.some((e) => !e))
    return (
      <>
        <h1>Simulazione non disponibile</h1>
        <p class="notice">Un esercizio di questa simulazione non è più disponibile.</p>
      </>
    );
  const exs = exercises as Exercise[];

  const go = (i: number) => {
    setSession((s) => (s ? { ...withItemTime(s), currentIndex: i } : s));
    setCurrent(i);
    window.scrollTo(0, 0);
  };

  const submit = async () => {
    if (submittingRef.current || session.status !== 'running') return;
    submittingRef.current = true;
    setSubmitting(true);
    setConfirmAction(null);
    try {
      if (timer.current) {
        clearTimeout(timer.current);
        timer.current = null;
      }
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
      const nextSession: ExamSession = {
        ...s,
        status: 'submitted',
        submittedAt,
        attemptIds,
        scores: results.map((r) => r.total.score),
        self,
      };
      latest.current = nextSession;
      try {
        await (await getStore()).putExam(nextSession);
      } catch {
        setError('Non è stato possibile salvare lo stato della simulazione.');
      }
      setSession(nextSession);
      setCurrent(0);
      window.scrollTo(0, 0);
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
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
  const answeredList = exs.map((e, i) => (running ? answered(e, session.answers[i] ?? {}) : false));
  const invalid =
    confirmAction === 'submit'
      ? exs.reduce((n, e, i) => n + invalidCount(e, session.answers[i] ?? {}), 0)
      : 0;
  const unanswered = confirmAction === 'submit' ? answeredList.filter((a) => !a).length : 0;

  const onSaved = (i: number) => (a: Attempt) =>
    setSession((s) => {
      if (!s || s.status === 'running') return s;
      const scores = s.items.map((_, k) => (k === i ? a.score : (s.scores?.[k] ?? 0)));
      const v = examVote(s.items, scores);
      return { ...s, scores, ...(s.status === 'graded' ? { vote: v.vote } : {}) };
    });

  const copyExamLink = () => {
    if (session?.seed === undefined) return;
    const tag = session.config.dsa
      ? `${session.seed}-${session.config.dsaCount}`
      : String(session.seed);
    const url = `${window.location.origin}${window.location.pathname}${href('simulazione', 'condivisa', tag)}`;
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard
        .writeText(url)
        .then(() => {
          setCopiedLink(true);
          setTimeout(() => setCopiedLink(false), 2000);
        })
        .catch(() => window.prompt('Copia questo link appello:', url));
    } else {
      window.prompt('Copia questo link appello:', url);
    }
  };

  useEffect(() => {
    const onNav = (e: Event) => {
      if (!exs.length) return;
      const dir = (e as CustomEvent<number>).detail;
      const next = current + dir;
      if (next >= 0 && next < exs.length) go(next);
    };
    window.addEventListener('app:nav', onNav);
    return () => window.removeEventListener('app:nav', onNav);
  }, [current, exs.length]);

  return (
    <>
      <div class="exam-live">
        {running && <h1 class="visually-hidden">Simulazione d’esame</h1>}
        <div class="exam-bar">
          <div class="exam-bar-meta">
            <strong>Simulazione</strong>
            {running ? (
              <Clock session={session} onExpire={() => void submit()} />
            ) : (
              <span>
                Voto stimato: <strong>{fmtPts(vote.vote)}</strong>/30 —{' '}
                {vote.passed ? 'sufficiente' : 'insufficiente'}
              </span>
            )}
          </div>
          <div class="exam-bar-actions">
            {running ? (
              <>
                {session.config.allowPause && (
                  <button
                    type="button"
                    class="btn small"
                    onClick={togglePause}
                    disabled={submitting}
                  >
                    {paused ? 'Riprendi' : 'Pausa'}
                  </button>
                )}
                <button type="button" class="btn small share-btn" onClick={() => window.print()}>
                  Stampa traccia
                </button>
                {session.seed !== undefined && (
                  <button type="button" class="btn small share-btn" onClick={copyExamLink}>
                    {copiedLink ? 'Link copiato ✓' : 'Copia link appello'}
                  </button>
                )}
                <button
                  type="button"
                  class="btn small danger"
                  onClick={() => setConfirmAction('abandon')}
                  disabled={submitting}
                >
                  Abbandona
                </button>
                <button
                  type="button"
                  class="btn small primary"
                  onClick={() => setConfirmAction('submit')}
                  disabled={submitting}
                >
                  Consegna
                </button>
              </>
            ) : (
              <>
                <label class="choice-opt share-btn">
                  <input
                    type="checkbox"
                    checked={printSolutions}
                    onChange={(e) => setPrintSolutions(e.currentTarget.checked)}
                  />{' '}
                  Includi soluzioni
                </label>
                <button type="button" class="btn small share-btn" onClick={() => window.print()}>
                  Stampa PDF
                </button>
                {session.seed !== undefined && (
                  <button type="button" class="btn small share-btn" onClick={copyExamLink}>
                    {copiedLink ? 'Link copiato ✓' : 'Copia link appello'}
                  </button>
                )}
              </>
            )}
          </div>
        </div>
        {confirmAction === 'submit' && (
          <div class="confirm" role="alertdialog" aria-labelledby="submit-q">
            <p id="submit-q">
              Consegnare la prova? Dopo la consegna non potrai più modificare le risposte.
              {unanswered > 0 && ` Esercizi senza risposte: ${unanswered}.`}
              {invalid > 0 &&
                ` ${invalid} ${invalid === 1 ? 'campo ha' : 'campi hanno'} un formato non valido e ${invalid === 1 ? 'sarà considerato vuoto' : 'saranno considerati vuoti'}.`}
            </p>
            <button
              type="button"
              class="btn primary"
              onClick={() => void submit()}
              disabled={submitting}
            >
              Sì, consegna
            </button>{' '}
            <button
              type="button"
              class="btn"
              onClick={() => setConfirmAction(null)}
              disabled={submitting}
            >
              Continua la prova
            </button>
          </div>
        )}
        {confirmAction === 'abandon' && (
          <div class="confirm" role="alertdialog" aria-labelledby="abandon-q">
            <p id="abandon-q">
              <strong>Abbandonare la simulazione in corso?</strong> I dati di questa prova verranno
              eliminati e non entreranno nelle statistiche.
            </p>
            <button
              type="button"
              class="btn danger"
              disabled={submitting}
              onClick={() => {
                setSubmitting(true);
                if (timer.current) clearTimeout(timer.current);
                timer.current = null;
                latest.current = null;
                void getStore()
                  .then((st) => st.deleteExam(session.id))
                  .then(() => {
                    showToast('Simulazione abbandonata');
                    window.location.hash = href('simulazione');
                  })
                  .catch(() => {
                    setSubmitting(false);
                    setError('Non è stato possibile abbandonare la simulazione.');
                  });
              }}
            >
              Sì, abbandona
            </button>{' '}
            <button
              type="button"
              class="btn"
              onClick={() => setConfirmAction(null)}
              disabled={submitting}
            >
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
                  onClick={() => {
                    const next: ExamSession = { ...session, status: 'graded', vote: vote.vote };
                    latest.current = next;
                    setSession(next);
                    void getStore()
                      .then((st) => st.putExam(next))
                      .catch(() =>
                        setError('Non è stato possibile salvare il voto della simulazione.'),
                      );
                  }}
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
              {answeredList[i] && ' ✓'}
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
                  const nextSelf = update(self[current] as Record<string, SelfState>);
                  self[current] = nextSelf;
                  const nextScore = correctExercise(
                    rubricOf(ex),
                    ex,
                    dropInvalid(ex, s.answers[current] ?? {}),
                    nextSelf,
                  ).total.score;
                  const scores = s.items.map((_, k) =>
                    k === current ? nextScore : (s.scores?.[k] ?? 0),
                  );
                  const v = examVote(s.items, scores);
                  return {
                    ...s,
                    self,
                    scores,
                    ...(s.status === 'graded' ? { vote: v.vote } : {}),
                  };
                }),
              sessionId: session.id,
              attemptId: session.attemptIds?.[current] ?? `${session.id}-${current}`,
              startedAt: session.createdAt,
              durationSec: session.itemSec?.[current] ?? 0,
            }}
            onSaved={onSaved(current)}
          />
        )}
        {!paused && (running || Boolean(session.notes?.[current])) && (
          <details class="exam-notes">
            <summary>Foglio di brutta ({ex.examType ?? `Esercizio ${current + 1}`})</summary>
            <textarea
              rows={4}
              maxLength={8192}
              disabled={!running}
              placeholder="Appunti, passaggi intermedi o codifiche temporanee (salvati in locale)…"
              aria-label={`Foglio di brutta per ${ex.title}`}
              value={session.notes?.[current] ?? ''}
              onInput={(e) => {
                const val = e.currentTarget.value;
                setSession((s) => {
                  if (!s || s.status !== 'running') return s;
                  const notes = s.items.map((_, k) => s.notes?.[k] ?? '');
                  notes[current] = val;
                  return { ...s, notes };
                });
              }}
            />
          </details>
        )}
        <p class="toolbar exam-nav">
          <button
            type="button"
            class="btn"
            disabled={current === 0}
            onClick={() => go(current - 1)}
          >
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
      </div>
      <section class="print-sheet" aria-hidden="true">
        <h1>Simulazione d’esame — Architettura degli Elaboratori 1 (M-Z)</h1>
        <p class="muted">
          Totale: {fmtPts(vote.max)} punti · Durata: {session.config.durationMin} minuti
          {session.seed !== undefined ? ` · Codice traccia: #${session.seed}` : ''}
        </p>
        {exs.map((itemEx, idx) => (
          <article key={idx} class="print-ex">
            <h2>
              {itemEx.examType ?? `E${idx + 1}`} — {itemEx.title} ({fmtPts(itemEx.points)} pt)
            </h2>
            <Md src={itemEx.statement} class="statement" />
            {itemEx.figure && <FigureView figure={itemEx.figure} />}
            {itemEx.parts.map((pt, pi) => (
              <div key={pt.id} class="print-part">
                <p>
                  <strong>Parte {String.fromCharCode(97 + pi)}:</strong>{' '}
                  <Md src={pt.prompt} inline />
                </p>
                {!running && printSolutions && (
                  <ol class="steps">
                    {pt.solution.map((st, si) => (
                      <li key={si}>
                        <strong>{st.label}:</strong> <span class="mono">{st.value}</span>
                        {st.note && ` (${st.note})`}
                      </li>
                    ))}
                  </ol>
                )}
              </div>
            ))}
          </article>
        ))}
      </section>
    </>
  );
}

function SharedExam(props: { code: string }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const parts = props.code.split('-');
  const seed = Number(parts[0]);
  const dsaCount = parts[1] === '3' ? 3 : parts[1] === '4' ? 4 : null;
  const valid = Number.isInteger(seed) && seed >= 0 && seed <= 0xffffffff;
  const cfg: ExamConfig = {
    ...DEFAULT_CONFIG,
    ...(dsaCount ? { dsa: true, dsaCount } : {}),
  };
  const composed = useMemo(
    () => (valid ? composeExam(cfg, new Set(), seed) : null),
    [valid, seed, dsaCount],
  );

  if (!valid || !composed) {
    return (
      <>
        <h1>Link appello non valido</h1>
        <p class="field-error">Il codice condiviso non è valido.</p>
        <p>
          <a href={href('simulazione')}>Torna alla simulazione</a>
        </p>
      </>
    );
  }

  const startShared = async () => {
    setBusy(true);
    setErr('');
    try {
      const s = await getStore();
      const session = newExamSession(newId(), cfg, composed.items, new Date(), seed);
      await s.putExam(session);
      window.location.hash = href('simulazione', session.id);
    } catch {
      setErr('Non è stato possibile avviare la simulazione condivisa.');
      setBusy(false);
    }
  };

  return (
    <>
      <h1>Simulazione condivisa (#{seed})</h1>
      <p class="lead">
        Traccia generata in modo deterministico ({composed.items.length} esercizi,{' '}
        {composed.items.reduce((a, b) => a + b.points, 0)} punti, distribuzione {composed.from}).
      </p>
      <ul>
        {composed.items.map((it, i) => (
          <li key={i}>
            <span class="badge">{it.examType}</span> {it.title} ({it.points} pt)
          </li>
        ))}
      </ul>
      {err && <p class="field-error">{err}</p>}
      <p>
        <button
          type="button"
          class="btn primary"
          disabled={busy}
          onClick={() => void startShared()}
        >
          Avvia questa prova cronometrata
        </button>{' '}
        <a class="btn" href={href('simulazione')}>
          Annulla
        </a>
      </p>
    </>
  );
}

export function Exam(props: { params: string[] }) {
  const [first, second] = props.params;
  if (first === 'condivisa' && second) return <SharedExam key={second} code={second} />;
  return first ? <Session key={first} id={first} /> : <Start />;
}
