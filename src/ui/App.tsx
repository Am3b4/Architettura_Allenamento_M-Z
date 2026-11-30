import type { ComponentType } from 'preact';
import { href, ROUTES, useLocation, type RouteId } from './router';
import { Home } from './pages/Home';
import { NotFound } from './pages/NotFound';
import { Placeholder } from './pages/Placeholder';

const PAGES: Record<RouteId, ComponentType<{ params: string[] }>> = {
  home: Home,
  allenamento: () => (
    <Placeholder title="Allenamento" phase="Fase 2">
      Esercizi per tipologia d’esame (E1–E6) con correzione immediata e punteggio secondo la
      rubrica.
    </Placeholder>
  ),
  simulazione: () => (
    <Placeholder title="Simulazione d’esame" phase="Fase 4">
      Uno scritto completo a tempo (default 2 h 30 m) con correzione finale e voto in trentesimi.
    </Placeholder>
  ),
  ripasso: () => (
    <Placeholder title="Ripasso degli errori" phase="Fase 4">
      Gli esercizi sbagliati tornano a intervalli crescenti finché non li risolvi senza errori.
    </Placeholder>
  ),
  statistiche: () => (
    <Placeholder title="Statistiche" phase="Fase 4">
      Andamento per tipologia, errori più frequenti e punti persi, salvati solo nel tuo browser.
    </Placeholder>
  ),
  teoria: () => (
    <Placeholder title="Teoria" phase="Fase 2">
      Schede sintetiche per argomento, con esempi verificati e collegamenti agli esercizi.
    </Placeholder>
  ),
};

export function App() {
  const { route, params } = useLocation();
  const Page = route ? PAGES[route] : NotFound;
  return (
    <>
      {/* Niente href="#main": con il router a hash cambierebbe pagina. */}
      <button
        type="button"
        class="skip-link"
        onClick={() => document.getElementById('main')?.focus()}
      >
        Vai al contenuto
      </button>
      <header class="site-header">
        <a class="brand" href={href('home')}>
          Allenamento Architettura <span class="brand-mz">M-Z</span>
        </a>
        <nav aria-label="Sezioni">
          <ul class="nav-list">
            {ROUTES.filter((r) => r.id !== 'home').map((r) => (
              <li key={r.id}>
                <a href={href(r.id)} aria-current={route === r.id ? 'page' : undefined}>
                  {r.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </header>
      <main id="main" tabIndex={-1}>
        <Page params={params} />
      </main>
      <footer class="site-footer">
        Progetto di studio non ufficiale. Nessun dato lascia il tuo browser.
      </footer>
    </>
  );
}
