import { useEffect, useState } from 'preact/hooks';
import { backupDue, dueItems, sourceKey, studyPlan, type ExamSession } from '../../storage';
import { BOOKMARKS_EVENT, listBookmarks, removeBookmark, type Bookmark } from '../bookmarks';
import { href, type RouteId } from '../router';
import { getStore } from '../store';
import { showToast } from '../toast';

const CARDS: { route: RouteId; title: string; text: string }[] = [
  {
    route: 'allenamento',
    title: 'Allenamento',
    text: 'Esercizi mirati per tipologia, corretti subito.',
  },
  { route: 'simulazione', title: 'Simulazione', text: 'Uno scritto completo a tempo, con voto.' },
  { route: 'ripasso', title: 'Ripasso', text: 'Rifai gli esercizi in cui hai sbagliato.' },
  { route: 'teoria', title: 'Teoria', text: 'Schede di riferimento, formule ed esempi svolti.' },
  {
    route: 'guide',
    title: 'Guide da zero',
    text: 'Impara passo dopo passo a svolgere tutti gli esercizi E1–E6.',
  },
  {
    route: 'laboratorio',
    title: 'Laboratorio',
    text: 'IEEE 754, K-map, Boole, numeri/Ca2, waveform, circuiti e automi.',
  },
  { route: 'statistiche', title: 'Statistiche', text: 'Dove perdi punti e come stai migliorando.' },
  {
    route: 'preferiti',
    title: 'Preferiti',
    text: 'Gli esercizi salvati con ☆ da rivedere prima dell’appello.',
  },
];

const GUIDE_LINKS: { slug: string; label: string }[] = [
  { slug: 'e6-ca2', label: 'Guida E6-bis' },
  { slug: 'e5', label: 'Guida E5' },
  { slug: 'e6', label: 'Guida E6' },
  { slug: 'e4', label: 'Guida E4' },
  { slug: 'e2', label: 'Guida E2' },
  { slug: 'e3', label: 'Guida E3' },
  { slug: 'e1', label: 'Guida E1' },
];

function Status() {
  const [due, setDue] = useState(0);
  const [open, setOpen] = useState<ExamSession | null>(null);
  const [backup, setBackup] = useState(false);
  const [examDate, setExamDate] = useState<string>('');
  useEffect(() => {
    void getStore()
      .then(async (s) => {
        setDue(new Set(dueItems(await s.listReview()).map((i) => sourceKey(i.exerciseRef))).size);
        setOpen((await s.listExams()).find((e) => e.status !== 'graded') ?? null);
        setBackup(
          s.persistent &&
            backupDue((await s.listAttempts()).length, await s.getMeta('lastExportAt')),
        );
        const d = await s.getMeta('examDate');
        if (typeof d === 'string') setExamDate(d);
      })
      .catch(() => undefined);
  }, []);
  const plan = examDate ? studyPlan([], examDate) : null;
  const countdownText = plan
    ? plan.daysLeft < 0
      ? 'L’appello impostato è già passato'
      : plan.daysLeft === 0
        ? 'L’appello è oggi: in bocca al lupo!'
        : plan.daysLeft === 1
          ? 'Manca 1 giorno all’appello'
          : `Mancano ${plan.daysLeft} giorni all’appello`
    : null;

  return (
    <div class="home-status">
      {countdownText ? (
        <p class="countdown">
          <strong>{countdownText}</strong>{' '}
          <span class="muted small">
            ({new Date(`${examDate}T12:00:00`).toLocaleDateString('it-IT', { dateStyle: 'long' })})
          </span>
        </p>
      ) : (
        <p class="countdown muted small">
          Imposta la data dell’appello in <a href={href('statistiche')}>Statistiche</a> per vedere
          il conto alla rovescia.
        </p>
      )}
      {due > 0 && (
        <p class="notice">
          <a href={href('ripasso')}>
            <strong>{due}</strong> {due === 1 ? 'ripasso da fare' : 'ripassi da fare'} oggi
          </a>
        </p>
      )}
      {backup && (
        <p class="notice">
          I dati sono salvati solo in questo browser:{' '}
          <a href={href('statistiche')}>esporta un backup</a> (l’ultimo ha più di 14 giorni o non
          c’è).
        </p>
      )}
      {open && (
        <p class="notice">
          <a href={href('simulazione', open.id)}>
            Simulazione {open.status === 'running' ? 'in corso' : 'da correggere'}: riprendila
          </a>
        </p>
      )}
    </div>
  );
}

function BookmarksSection() {
  const [items, setItems] = useState<Bookmark[]>([]);
  useEffect(() => {
    void listBookmarks().then(setItems);
    const onUpdate = (e: Event) => {
      const detail = (e as CustomEvent<Bookmark[]>).detail;
      if (Array.isArray(detail)) setItems(detail);
      else void listBookmarks().then(setItems);
    };
    window.addEventListener(BOOKMARKS_EVENT, onUpdate);
    return () => window.removeEventListener(BOOKMARKS_EVENT, onUpdate);
  }, []);
  if (!items.length) return null;
  return (
    <section class="bookmarks-strip" aria-label="Esercizi preferiti">
      <strong>★ Preferiti ({items.length}):</strong>
      <ul class="bookmarks-list">
        {items.map((b) => (
          <li key={b.id} class="bookmark-chip">
            <a href={href('allenamento', 'esercizio', b.id)}>
              {b.examType && <span class="badge">{b.examType}</span>} {b.title}
            </a>
            <button
              type="button"
              class="linklike"
              aria-label={`Rimuovi ${b.title} dai preferiti`}
              onClick={() => {
                void removeBookmark(b.id).then((next) => {
                  setItems(next);
                  showToast('Rimosso dai preferiti');
                });
              }}
            >
              ✕
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function Home() {
  return (
    <>
      <p class="hub-back">
        <a href="https://am3b4.github.io/AllenamentoInformatica/">← Tutte le materie</a>
      </p>
      <h1>Preparati allo scritto di Architettura degli Elaboratori 1</h1>
      <p class="lead">
        Canale M-Z. Esercizi sulle tipologie degli esami recenti: numeri e IEEE 754, algebra di
        Boole e minimizzazione, circuiti combinatori e sequenziali, automi.
      </p>
      <Status />
      <BookmarksSection />
      <ul class="cards">
        {CARDS.map((c) => (
          <li key={c.route}>
            <a class="card" href={href(c.route)}>
              <strong>{c.title}</strong>
              <span>{c.text}</span>
            </a>
          </li>
        ))}
      </ul>
      <section class="guide-strip" aria-label="Guide passo-passo agli esercizi d’esame">
        <strong>Come risolvere gli esercizi d’esame:</strong>{' '}
        {GUIDE_LINKS.map((g) => (
          <a key={g.slug} class="badge-link" href={href('guide', g.slug)}>
            {g.label}
          </a>
        ))}
        <span class="spacer" />
        <a class="btn small" href={href('allenamento', 'trova-errore')}>
          🔍 Trova l’errore
        </a>
        <button
          type="button"
          class="btn small"
          onClick={() => {
            void Promise.all([import('./Training'), getStore()])
              .then(([{ startSprint }, s]) => s.listAttempts().then((att) => startSprint(att)))
              .catch(() => import('./Training').then(({ startSprint }) => startSprint([])));
          }}
        >
          ⚡ Sprint lampo (5 domande)
        </button>
      </section>
    </>
  );
}
