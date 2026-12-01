import { useEffect, useState } from 'preact/hooks';
import { backupDue, dueItems, sourceKey, type ExamSession } from '../../storage';
import { href, type RouteId } from '../router';
import { getStore } from '../store';

const CARDS: { route: RouteId; title: string; text: string }[] = [
  {
    route: 'allenamento',
    title: 'Allenamento',
    text: 'Esercizi mirati per tipologia, corretti subito.',
  },
  { route: 'simulazione', title: 'Simulazione', text: 'Uno scritto completo a tempo, con voto.' },
  { route: 'ripasso', title: 'Ripasso', text: 'Rifai gli esercizi in cui hai sbagliato.' },
  { route: 'statistiche', title: 'Statistiche', text: 'Dove perdi punti e come stai migliorando.' },
  { route: 'teoria', title: 'Teoria', text: 'Schede brevi, esempi e guide passo-passo E1–E6.' },
  {
    route: 'laboratorio',
    title: 'Laboratorio',
    text: 'IEEE 754, K-map, Boole, numeri/Ca2, waveform, circuiti e automi.',
  },
];

const GUIDE_LINKS: { card: string; label: string }[] = [
  { card: 'guida.e1', label: 'Guida E1' },
  { card: 'guida.e2', label: 'Guida E2' },
  { card: 'guida.e3', label: 'Guida E3' },
  { card: 'guida.e4', label: 'Guida E4' },
  { card: 'guida.e5', label: 'Guida E5' },
  { card: 'guida.e6', label: 'Guida E6' },
  { card: 'guida.ca2', label: 'Guida E6-bis' },
];

function Status() {
  const [due, setDue] = useState(0);
  const [open, setOpen] = useState<ExamSession | null>(null);
  const [backup, setBackup] = useState(false);
  useEffect(() => {
    void getStore()
      .then(async (s) => {
        setDue(new Set(dueItems(await s.listReview()).map((i) => sourceKey(i.exerciseRef))).size);
        setOpen((await s.listExams()).find((e) => e.status !== 'graded') ?? null);
        setBackup(
          s.persistent &&
            backupDue((await s.listAttempts()).length, await s.getMeta('lastExportAt')),
        );
      })
      .catch(() => undefined);
  }, []);
  if (!due && !open && !backup) return null;
  return (
    <div class="home-status">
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

export function Home() {
  return (
    <>
      <h1>Preparati allo scritto di Architettura degli Elaboratori 1</h1>
      <p class="lead">
        Canale M-Z. Esercizi sulle tipologie degli esami recenti: numeri e IEEE 754, algebra di
        Boole e minimizzazione, circuiti combinatori e sequenziali, automi.
      </p>
      <Status />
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
          <a key={g.card} class="badge-link" href={href('teoria', g.card)}>
            {g.label}
          </a>
        ))}
        <span class="spacer" />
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
