import { href, type RouteId } from '../router';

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

export function Home() {
  return (
    <>
      <h1>Preparati allo scritto di Architettura degli Elaboratori 1</h1>
      <p class="lead">
        Canale M-Z. Esercizi sulle tipologie degli esami recenti: numeri e IEEE 754, algebra di
        Boole e minimizzazione, circuiti combinatori e sequenziali, automi.
      </p>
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
