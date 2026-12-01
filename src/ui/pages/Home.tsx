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
  { route: 'teoria', title: 'Teoria', text: 'Schede brevi con esempi svolti.' },
];

function Status() {
  const [due, setDue] = useState(0);
  const [open, setOpen] = useState<ExamSession | null>(null);
  const [backup, setBackup] = useState(false);
  useEffect(() => {
    void getStore().then(async (s) => {
      setDue(new Set(dueItems(await s.listReview()).map((i) => sourceKey(i.exerciseRef))).size);
      setOpen((await s.listExams()).find((e) => e.status !== 'graded') ?? null);
      setBackup(
        s.persistent && backupDue((await s.listAttempts()).length, await s.getMeta('lastExportAt')),
      );
    });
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
    </>
  );
}
