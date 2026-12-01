// Allenamento (PRD F3): selection form, session of N exercises, single exercise by id.

import { useEffect, useMemo, useState } from 'preact/hooks';
import { AREAS, topic } from '../../../content/topics';
import type { Difficulty } from '../../engine/exercise';
import { weakTopics, type Attempt, type TopicStat } from '../../storage';
import { KINDS, loadExercise, pickExercises, trainableTopics, type Selection } from '../catalog';
import { ExerciseView } from '../components/ExerciseView';
import { href } from '../router';
import { getStore } from '../store';
import { topicLabel } from '../theory';

const SESSION_KEY = 'mz-training-session';

interface Session {
  ids: string[];
  index: number;
}

function readSession(): Session | null {
  try {
    const s = JSON.parse(sessionStorage.getItem(SESSION_KEY) ?? 'null') as Session | null;
    return s && Array.isArray(s.ids) && s.ids.length ? s : null;
  } catch {
    return null;
  }
}

function writeSession(s: Session) {
  sessionStorage.setItem(SESSION_KEY, JSON.stringify(s));
}

/** Starts a training session on a selection (also used by the statistics, UAC-STA-3). */
export function startTraining(sel: Selection): boolean {
  const list = pickExercises(sel);
  if (!list.length) return false;
  writeSession({ ids: list.map((x) => x.id), index: 0 });
  window.location.hash = href('allenamento', 'sessione');
  return true;
}

type By = 'kind' | 'topic' | 'weak';

function Setup() {
  const [by, setBy] = useState<By>('kind');
  const [kinds, setKinds] = useState<string[]>(['E5']);
  const [topics, setTopics] = useState<string[]>([]);
  const [difficulty, setDifficulty] = useState<Difficulty>(2);
  const [count, setCount] = useState(3);
  const [weak, setWeak] = useState<TopicStat[] | null>(null);
  const [error, setError] = useState('');
  const available = useMemo(() => trainableTopics(), []);

  useEffect(() => {
    void getStore()
      .then((s) => s.listAttempts())
      .then((a) => setWeak(weakTopics(a)))
      .catch(() => setWeak([]));
  }, []);

  const toggle = (list: string[], set: (x: string[]) => void, id: string) =>
    set(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);

  const start = (e: Event) => {
    e.preventDefault();
    let sel: Selection;
    if (by === 'kind') sel = { kinds, difficulty, count };
    else if (by === 'topic') sel = { topics, difficulty, count };
    else sel = { topics: (weak ?? []).map((w) => w.topic), difficulty, count };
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
            <input type="radio" name="by" checked={by === v} onChange={() => setBy(v)} /> {l}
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
          value={count}
          onInput={(e) => setCount(Math.min(10, Math.max(1, Number(e.currentTarget.value) || 1)))}
        />
      </label>
      {error && (
        <p class="field-error" role="alert">
          {error}
        </p>
      )}
      <p>
        <button type="submit" class="btn primary">
          Inizia
        </button>
      </p>
    </form>
  );
}

function SessionView() {
  const [session, setSession] = useState<Session | null>(() => readSession());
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
  const ex = loadExercise(id);
  const go = (index: number) => {
    const s = { ...session, index };
    writeSession(s);
    setSession(s);
    window.scrollTo(0, 0);
  };
  return (
    <>
      <nav class="session-nav" aria-label="Sessione di allenamento">
        <span>
          Esercizio {session.index + 1} di {session.ids.length}
        </span>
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
  const ex = loadExercise(props.id);
  const [attempt, setAttempt] = useState<Attempt | null | undefined>(
    props.attemptId ? undefined : null,
  );
  useEffect(() => {
    if (!props.attemptId) return;
    void getStore()
      .then((s) => s.getAttempt(props.attemptId!))
      .then((a) => setAttempt(a ?? null));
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

export function Training(props: { params: string[] }) {
  const [first, id, attemptId] = props.params;
  if (first === 'sessione') return <SessionView />;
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
