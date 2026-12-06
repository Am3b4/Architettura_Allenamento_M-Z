// Ripasso degli errori (PRD F6): voci scadute raggruppate per esercizio, "Ripassa" con un
// esercizio simile (nuovo seed) o lo stesso della banca, "Teoria" all'ancora dell'errore
// (UAC-REV-3/4); le prossime scadenze.

import { useEffect, useMemo, useState } from 'preact/hooks';
import { getBankMeta } from '../../../content/bank/lazy';
import { topic } from '../../../content/topics';
import { generator, newSeed } from '../../generators';
import {
  dueItems,
  endOfToday,
  isActive,
  sourceKey,
  type Attempt,
  type ReviewItem,
} from '../../storage';
import { rubricItem } from '../attempt';
import { loadExercise } from '../catalog';
import { ExerciseView } from '../components/ExerciseView';
import { href } from '../router';
import { getStore } from '../store';
import { showToast } from '../toast';
import { topicHref, topicLabel } from '../topics-ui';

interface Group {
  key: string;
  ref: string;
  title: string;
  items: ReviewItem[];
  dueAt: string;
  box: number;
}

function titleOf(ref: string, key: string): string {
  const bank = getBankMeta(ref);
  if (bank) return bank.title;
  if (key.startsWith('gen:')) return generator(key.split(':')[1] ?? '')?.label ?? ref;
  return ref;
}

function groups(items: ReviewItem[]): Group[] {
  const map = new Map<string, Group>();
  for (const it of items) {
    const key = sourceKey(it.exerciseRef);
    let g = map.get(key);
    if (!g) {
      g = { key, ref: it.exerciseRef, title: '', items: [], dueAt: it.dueAt, box: it.box };
      map.set(key, g);
    }
    g.items.push(it);
    if (it.dueAt < g.dueAt) g.dueAt = it.dueAt;
    g.box = Math.min(g.box, it.box);
  }
  return [...map.values()]
    .map((g) => ({ ...g, title: titleOf(g.ref, g.key) }))
    .sort((a, b) => (a.dueAt < b.dueAt ? -1 : a.dueAt > b.dueAt ? 1 : 0));
}

/** A similar exercise: same generator and difficulty with a new seed, or the same bank one. */
export function reviewExerciseId(key: string): string {
  return key.startsWith('gen:') ? `${key}:${newSeed()}` : key;
}

export function errorLabel(errorId: string): string {
  if (errorId.startsWith('part:'))
    return `Parte ${errorId.slice(5)}: risposta errata, incompleta o non svolta`;
  return rubricItem(errorId)?.label ?? errorId;
}

function ErrorList(props: { items: ReviewItem[] }) {
  return (
    <ul class="review-errors">
      {props.items.map((it) => (
        <li key={it.errorId}>
          {errorLabel(it.errorId)}
          {it.topic && topic(it.topic) && (
            <>
              {' '}
              — <a href={topicHref(it.topic)}>Teoria: {topicLabel(it.topic)}</a>
            </>
          )}
        </li>
      ))}
    </ul>
  );
}

function Queue() {
  const [queue, setQueue] = useState<ReviewItem[] | null>(null);
  const [confirmRemoveKey, setConfirmRemoveKey] = useState<string | null>(null);
  useEffect(() => {
    void getStore()
      .then((s) => s.listReview())
      .then(setQueue)
      .catch(() => setQueue([]));
  }, []);
  const removeGroup = async (key: string) => {
    if (!queue) return;
    const next = queue.filter((it) => sourceKey(it.exerciseRef) !== key);
    await (await getStore()).putReview(next);
    setQueue(next);
    setConfirmRemoveKey(null);
    showToast('Voce rimossa dal ripasso');
  };
  const active = useMemo(() => (queue ?? []).filter(isActive), [queue]);
  const dueSet = useMemo(() => new Set(dueItems(active, endOfToday())), [active]);
  const due = useMemo(() => groups(active.filter((i) => dueSet.has(i))), [active, dueSet]);
  const later = useMemo(() => groups(active.filter((i) => !dueSet.has(i))), [active, dueSet]);
  if (!queue) return <p>Caricamento…</p>;
  const archived = queue.length - active.length;
  return (
    <>
      <h1>Ripasso degli errori</h1>
      <p class="lead">
        Ogni errore torna a intervalli crescenti (1, 3, 7, 14 giorni) finché non risolvi senza
        errori un esercizio dello stesso tipo; se sbagli, riparte da 1 giorno.
      </p>
      {due.length === 0 ? (
        <p class="notice">
          Nessun ripasso da fare oggi.{' '}
          {active.length === 0 && (
            <>
              Gli errori degli esercizi di <a href={href('allenamento')}>allenamento</a> e delle{' '}
              <a href={href('simulazione')}>simulazioni</a> compariranno qui.
            </>
          )}
        </p>
      ) : (
        <section>
          <h2>Da fare oggi ({due.length})</h2>
          <ul class="review-list">
            {due.map((g) => (
              <li key={g.key} class="review-card">
                <p>
                  <strong>{g.title}</strong>{' '}
                  <span class="muted">
                    (box {g.box}
                    {g.key.startsWith('gen:') ? ', dati nuovi' : ', stesso esercizio'})
                  </span>
                </p>
                <ErrorList items={g.items} />
                <p class="toolbar">
                  <a
                    class="btn primary"
                    href={href('ripasso', 'esercizio', reviewExerciseId(g.key))}
                  >
                    Ripassa
                  </a>
                  {confirmRemoveKey === g.key ? (
                    <>
                      <button
                        type="button"
                        class="btn small danger"
                        onClick={() => void removeGroup(g.key)}
                      >
                        Conferma rimozione
                      </button>
                      <button
                        type="button"
                        class="btn small"
                        onClick={() => setConfirmRemoveKey(null)}
                      >
                        Annulla
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      class="btn small"
                      onClick={() => setConfirmRemoveKey(g.key)}
                    >
                      Rimuovi
                    </button>
                  )}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}
      {later.length > 0 && (
        <section>
          <h2>Prossimi ripassi</h2>
          <ul class="review-list">
            {later.map((g) => (
              <li key={g.key}>
                <div class="toolbar">
                  <span>
                    <strong>{g.title}</strong> — dal {new Date(g.dueAt).toLocaleDateString('it-IT')}{' '}
                    <span class="muted">(box {g.box})</span>
                  </span>
                  <span class="spacer" />
                  {confirmRemoveKey === g.key ? (
                    <>
                      <button
                        type="button"
                        class="btn small danger"
                        onClick={() => void removeGroup(g.key)}
                      >
                        Conferma rimozione
                      </button>
                      <button
                        type="button"
                        class="btn small"
                        onClick={() => setConfirmRemoveKey(null)}
                      >
                        Annulla
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      class="btn small"
                      onClick={() => setConfirmRemoveKey(g.key)}
                    >
                      Rimuovi
                    </button>
                  )}
                </div>
                <ErrorList items={g.items} />
              </li>
            ))}
          </ul>
        </section>
      )}
      {archived > 0 && <p class="muted">Errori superati e archiviati: {archived}.</p>}
    </>
  );
}

function ReviewExercise(props: { id: string }) {
  const ex = useMemo(() => loadExercise(props.id), [props.id]);
  const [saved, setSaved] = useState<Attempt | null>(null);
  if (!ex)
    return (
      <>
        <h1>Esercizio non trovato</h1>
        <p>Esercizio non trovato ({props.id}).</p>
      </>
    );
  const ok = saved && saved.status === 'done' && saved.result.every((r) => r.score >= r.max - 1e-9);
  return (
    <>
      <h1 class="visually-hidden">Ripasso: {ex.title}</h1>
      <p>
        <a href={href('ripasso')}>← Ripasso</a>
      </p>
      <ExerciseView key={ex.id} exercise={ex} mode="review" onSaved={setSaved} />
      {saved && (
        <p class="notice" role="status">
          {ok
            ? 'Tutto giusto: gli errori di questo tipo passano al box successivo.'
            : 'Non ancora: questi errori tornano tra 1 giorno.'}{' '}
          <a href={href('ripasso')}>Torna al ripasso</a>
        </p>
      )}
    </>
  );
}

export function Review(props: { params: string[] }) {
  const [first, id] = props.params;
  if (first === 'esercizio' && id) return <ReviewExercise key={id} id={id} />;
  return <Queue />;
}
