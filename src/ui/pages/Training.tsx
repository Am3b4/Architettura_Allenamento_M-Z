// Allenamento (PRD F3): selection form, session of N exercises, single exercise by id.

import type { ComponentType } from 'preact';
import { useEffect, useMemo, useState } from 'preact/hooks';
import { AREAS, topic } from '../../../content/topics';
import type { Difficulty } from '../../engine/exercise';
import { weakTopics, type Attempt, type TopicStat } from '../../storage';
import {
  KINDS,
  loadExercise,
  pickExercises,
  trainableTopics,
  trainingTopics,
  type Selection,
} from '../catalog';
import { ExerciseView } from '../components/ExerciseView';
import { href } from '../router';
import { getStore } from '../store';
import { topicLabel } from '../topics-ui';

const SESSION_KEY = 'mz-training-session';

interface Session {
  ids: string[];
  index: number;
  sprint?: boolean;
  startedAt?: number;
}

function readSession(): Session | null {
  try {
    const s = JSON.parse(sessionStorage.getItem(SESSION_KEY) ?? 'null') as Partial<Session> | null;
    if (
      !s ||
      !Array.isArray(s.ids) ||
      !s.ids.length ||
      !s.ids.every((x): x is string => typeof x === 'string' && x.length > 0)
    )
      return null;
    const rawIdx =
      typeof s.index === 'number' && Number.isFinite(s.index) ? Math.trunc(s.index) : 0;
    const index = Math.max(0, Math.min(s.ids.length - 1, rawIdx));
    return {
      ids: s.ids,
      index,
      ...(s.sprint ? { sprint: true } : {}),
      ...(typeof s.startedAt === 'number' ? { startedAt: s.startedAt } : {}),
    };
  } catch {
    return null;
  }
}

function writeSession(s: Session) {
  try {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(s));
  } catch {
    // Quota or private mode: navigation still works for the current view.
  }
}

/** Starts a training session on a selection (also used by the statistics, UAC-STA-3). */
export function startTraining(sel: Selection): boolean {
  const list = pickExercises(sel);
  if (!list.length) return false;
  writeSession({ ids: list.map((x) => x.id), index: 0 });
  window.location.hash = href('allenamento', 'sessione');
  return true;
}

/** Starts a training session on an explicit list of exercise IDs (e.g. bookmarks). */
export function startExerciseIds(ids: string[]): boolean {
  const valid = ids.filter((id) => Boolean(loadExercise(id)));
  if (!valid.length) return false;
  writeSession({ ids: valid, index: 0 });
  window.location.hash = href('allenamento', 'sessione');
  return true;
}

/** Starts a quick 5-question sprint focused on weak topics (or a balanced mix). */
export function startSprint(attempts: Attempt[] = []): boolean {
  const weak = weakTopics(attempts);
  const weakIds = [...new Set(weak.flatMap((w) => trainingTopics(w.topic)))];
  let list = weakIds.length ? pickExercises({ topics: weakIds, difficulty: 1, count: 5 }) : [];
  if (list.length < 5) {
    const fallback = pickExercises({
      kinds: ['E5', 'E6', 'E6-ca2', 'E4', 'E2'],
      difficulty: 2,
      count: 5 - list.length,
    });
    const seen = new Set(list.map((x) => x.id));
    list = [...list, ...fallback.filter((x) => !seen.has(x.id))].slice(0, 5);
  }
  if (!list.length) return false;
  writeSession({ ids: list.map((x) => x.id), index: 0, sprint: true, startedAt: Date.now() });
  window.location.hash = href('allenamento', 'sessione');
  return true;
}

type By = 'kind' | 'topic' | 'weak';

function Setup() {
  const [by, setBy] = useState<By>('kind');
  const [kinds, setKinds] = useState<string[]>(['E5']);
  const [topics, setTopics] = useState<string[]>([]);
  const [difficulty, setDifficulty] = useState<Difficulty>(2);
  const [countText, setCountText] = useState('3');
  const [weak, setWeak] = useState<TopicStat[] | null>(null);
  const [error, setError] = useState('');
  const available = useMemo(() => trainableTopics(), []);
  const hasCustomFilters =
    by !== 'kind' ||
    difficulty !== 2 ||
    countText !== '3' ||
    kinds.length !== 1 ||
    kinds[0] !== 'E5' ||
    topics.length > 0;
  const [filtersOpen, setFiltersOpen] = useState(
    () => typeof window === 'undefined' || window.innerWidth > 780,
  );

  const resetFilters = () => {
    setBy('kind');
    setKinds(['E5']);
    setTopics([]);
    setDifficulty(2);
    setCountText('3');
    setError('');
  };

  useEffect(() => {
    void getStore()
      .then((s) => s.listAttempts())
      .then((a) => setWeak(weakTopics(a)))
      .catch(() => setWeak([]));
  }, []);

  const toggle = (list: string[], set: (x: string[]) => void, id: string) =>
    set(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);

  const clampCount = () => Math.min(10, Math.max(1, Math.round(Number(countText) || 1)));

  const start = (e: Event) => {
    e.preventDefault();
    const finalCount = clampCount();
    setCountText(String(finalCount));
    let sel: Selection;
    if (by === 'kind') sel = { kinds, difficulty, count: finalCount };
    else if (by === 'topic') sel = { topics, difficulty, count: finalCount };
    else {
      const weakExpanded = [...new Set((weak ?? []).flatMap((w) => trainingTopics(w.topic)))];
      sel = { topics: weakExpanded, difficulty, count: finalCount };
    }
    if ((sel.kinds && !sel.kinds.length) || (sel.topics && !sel.topics.length)) {
      setError(by === 'weak' ? 'Non ci sono ancora abbastanza dati.' : 'Scegli almeno una voce.');
      return;
    }
    if (!startTraining(sel)) setError('Nessun esercizio disponibile per questa scelta.');
  };

  return (
    <form class="setup" onSubmit={start}>
      <h1>Allenamento</h1>
      <p class="lead">
        Scegli cosa allenare: ogni esercizio è corretto subito, con il punteggio stimato secondo i
        criteri di valutazione.
      </p>
      <details
        class="filters"
        open={filtersOpen}
        onToggle={(e) => setFiltersOpen(e.currentTarget.open)}
      >
        <summary>Filtri {hasCustomFilters && <span class="badge">modificati</span>}</summary>
        <fieldset class="tabs-field">
          <legend>Scegli per</legend>
          {(
            [
              ['kind', 'Tipologia d’esame'],
              ['topic', 'Argomento'],
              ['weak', 'Punti deboli'],
            ] as const
          ).map(([v, l]) => (
            <label key={v} class="pill">
              <input
                type="radio"
                name="by"
                value={v}
                checked={by === v}
                onChange={() => setBy(v)}
              />{' '}
              {l}
            </label>
          ))}
        </fieldset>

        {by === 'kind' && (
          <fieldset>
            <legend>Tipologie</legend>
            {KINDS.map((k) => (
              <label key={k.rubricId} class="check">
                <input
                  type="checkbox"
                  checked={kinds.includes(k.rubricId)}
                  onChange={() => toggle(kinds, setKinds, k.rubricId)}
                />{' '}
                {k.exam ? (
                  <span class="badge">{k.exam}</span>
                ) : (
                  <span class="badge badge-off">fuori esame</span>
                )}{' '}
                {k.label}
              </label>
            ))}
            <p class="hint">
              E1 (sintesi sequenziale) è in autovalutazione: confronta il tuo svolgimento con la
              soluzione e spunta gli errori.
            </p>
          </fieldset>
        )}

        {by === 'topic' && (
          <fieldset>
            <legend>Argomenti</legend>
            {AREAS.map((area) => {
              const list = available.filter((t) => topic(t)?.area === area.id);
              if (!list.length) return null;
              return (
                <div key={area.id} class="topic-group">
                  <strong>{area.label}</strong>
                  {list.map((t) => (
                    <label key={t} class="check">
                      <input
                        type="checkbox"
                        checked={topics.includes(t)}
                        onChange={() => toggle(topics, setTopics, t)}
                      />{' '}
                      {topicLabel(t)}
                    </label>
                  ))}
                </div>
              );
            })}
          </fieldset>
        )}

        {by === 'weak' && (
          <fieldset>
            <legend>Punti deboli</legend>
            {weak === null ? (
              <p>Caricamento…</p>
            ) : weak.length === 0 ? (
              <p>
                Servono almeno 3 tentativi su un argomento per stimarne il punteggio medio. Allenati
                per tipologia o argomento e torna qui.
              </p>
            ) : (
              <ul>
                {weak.map((w) => (
                  <li key={w.topic}>
                    {topicLabel(w.topic)}: media {Math.round(w.avgPct * 100)}% su {w.attempts}{' '}
                    {w.attempts === 1 ? 'tentativo' : 'tentativi'}
                  </li>
                ))}
              </ul>
            )}
          </fieldset>
        )}

        <fieldset class="tabs-field">
          <legend>Difficoltà</legend>
          {(
            [
              [1, 'Facile'],
              [2, 'Media'],
              [3, 'Difficile'],
            ] as const
          ).map(([v, l]) => (
            <label key={v} class="pill">
              <input
                type="radio"
                name="diff"
                value={v}
                checked={difficulty === v}
                onChange={() => setDifficulty(v)}
              />{' '}
              {l}
            </label>
          ))}
        </fieldset>
        <label class="count-field">
          Numero di esercizi{' '}
          <input
            type="number"
            min={1}
            max={10}
            value={countText}
            onInput={(e) => setCountText(e.currentTarget.value)}
            onBlur={() => setCountText(String(clampCount()))}
          />
        </label>
        {hasCustomFilters && (
          <p class="toolbar">
            <button type="button" class="btn small" onClick={resetFilters}>
              Azzera filtri
            </button>
          </p>
        )}
      </details>
      {error && (
        <p class="field-error" role="alert">
          {error}
        </p>
      )}
      <p class="toolbar">
        <button type="submit" class="btn primary">
          Inizia
        </button>
        <button
          type="button"
          class="btn"
          onClick={() => {
            void getStore()
              .then((s) => s.listAttempts())
              .then((att) => {
                if (!startSprint(att)) setError('Nessun esercizio disponibile per lo sprint.');
              })
              .catch(() => startSprint([]));
          }}
        >
          Sprint lampo (5 domande)
        </button>
        <a class="btn" href={href('allenamento', 'trova-errore')}>
          Trova l’errore
        </a>
      </p>
    </form>
  );
}

function SprintClock(props: { startedAt: number }) {
  const [, tick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => tick((n) => n + 1), 1000);
    return () => clearInterval(id);
  }, []);
  const elapsed = Math.floor((Date.now() - props.startedAt) / 1000);
  const rem = Math.max(0, 300 - elapsed);
  const m = Math.floor(rem / 60);
  const s = rem % 60;
  return (
    <span class={`clock${rem === 0 ? ' warn' : ''}`} title="Obiettivo Sprint: 5 minuti">
      {m}:{String(s).padStart(2, '0')}
    </span>
  );
}

function SessionView() {
  const [session, setSession] = useState<Session | null>(() => readSession());
  useEffect(() => {
    if (!session) return;
    const onNav = (e: Event) => {
      const dir = (e as CustomEvent<number>).detail;
      const next = session.index + dir;
      if (next >= 0 && next < session.ids.length) {
        const s = { ...session, index: next };
        writeSession(s);
        setSession(s);
        window.scrollTo(0, 0);
      }
    };
    window.addEventListener('app:nav', onNav);
    return () => window.removeEventListener('app:nav', onNav);
  }, [session]);
  if (!session)
    return (
      <>
        <h1>Allenamento</h1>
        <p>Nessuna sessione in corso.</p>
        <p>
          <a class="btn primary" href={href('allenamento')}>
            Scegli gli esercizi
          </a>
        </p>
      </>
    );
  const id = session.ids[session.index]!;
  const ex = useMemo(() => loadExercise(id), [id]);
  const go = (index: number) => {
    const s = { ...session, index };
    writeSession(s);
    setSession(s);
    window.scrollTo(0, 0);
  };
  return (
    <>
      <h1 class="visually-hidden">Sessione di allenamento</h1>
      <nav class="session-nav" aria-label="Sessione di allenamento">
        <span>
          {session.sprint ? 'Sprint · ' : ''}Domanda {session.index + 1} di {session.ids.length}
        </span>
        {session.sprint && session.startedAt && <SprintClock startedAt={session.startedAt} />}
        <span class="spacer" />
        <button
          type="button"
          class="btn"
          disabled={session.index === 0}
          onClick={() => go(session.index - 1)}
        >
          Precedente
        </button>
        {session.index < session.ids.length - 1 ? (
          <button type="button" class="btn primary" onClick={() => go(session.index + 1)}>
            Successivo
          </button>
        ) : (
          <a class="btn primary" href={href('allenamento')}>
            Nuova sessione
          </a>
        )}
      </nav>
      {ex ? <ExerciseView key={id} exercise={ex} /> : <p>Esercizio non trovato ({id}).</p>}
    </>
  );
}

function SingleExercise(props: { id: string; attemptId?: string }) {
  const ex = useMemo(() => loadExercise(props.id), [props.id]);
  const [attempt, setAttempt] = useState<Attempt | null | undefined>(
    props.attemptId ? undefined : null,
  );
  useEffect(() => {
    if (!props.attemptId) return;
    void getStore()
      .then((s) => s.getAttempt(props.attemptId!))
      .then((a) => setAttempt(a ?? null))
      .catch(() => setAttempt(null));
  }, [props.attemptId]);
  if (!ex)
    return (
      <>
        <h1>Esercizio non trovato</h1>
        <p>
          L’identificativo <code>{props.id}</code> non corrisponde a nessun esercizio.
        </p>
      </>
    );
  if (attempt === undefined) return <p>Caricamento…</p>;
  return (
    <>
      <h1 class="visually-hidden">{ex.title}</h1>
      <p>
        <a href={href('statistiche')}>← Storico</a>
      </p>
      {attempt && (
        <p class="notice">
          Risposte del tentativo del {new Date(attempt.startedAt).toLocaleString('it-IT')}: puoi
          correggerle di nuovo o modificarle (sarà un nuovo tentativo).
        </p>
      )}
      <ExerciseView key={ex.id} exercise={ex} {...(attempt ? { initial: attempt } : {})} />
    </>
  );
}

let cachedSpot: ComponentType | null = null;

function LazySpotError() {
  const [Comp, setComp] = useState<ComponentType | null>(() => cachedSpot);
  useEffect(() => {
    if (cachedSpot) return;
    let alive = true;
    void import('./SpotError')
      .then((m) => {
        cachedSpot = m.SpotError;
        if (alive) setComp(() => m.SpotError);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);
  if (!Comp) return <p>Caricamento…</p>;
  return <Comp />;
}

export function Training(props: { params: string[] }) {
  const [first, id, attemptId] = props.params;
  if (first === 'sessione') return <SessionView />;
  if (first === 'trova-errore') return <LazySpotError />;
  if (first === 'esercizio' && id)
    return (
      <SingleExercise
        key={`${id}/${attemptId ?? ''}`}
        id={id}
        {...(attemptId ? { attemptId } : {})}
      />
    );
  return <Setup />;
}
