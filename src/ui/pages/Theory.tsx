// Teoria (PRD F8): index by area, search (UAC-THE-5), card with section anchors (UAC-THE-4).

import { useState } from 'preact/hooks';
import { AREAS, CARDS } from '../../../content/topics';
import { CardView } from '../components/CardView';
import { href } from '../router';
import { cardMarkdown, cardTitle, searchTheory } from '../theory';

function Index() {
  const [q, setQ] = useState('');
  const hits = q.trim().length > 1 ? searchTheory(q) : null;
  return (
    <>
      <h1>Teoria</h1>
      <p class="lead">
        Schede di riferimento per ogni argomento del programma con formule, esempi svolti ed errori
        tipici collegati alla correzione.
      </p>
      <p class="notice">
        Cerchi guide passo-passo per imparare a risolvere gli esercizi d’esame da zero?{' '}
        <a href={href('guide')}>Vai alla sezione Guide E1–E6</a>.
      </p>
      <form role="search" onSubmit={(e) => e.preventDefault()}>
        <label for="theory-search">Cerca nella teoria</label>
        <input
          id="theory-search"
          type="search"
          placeholder="es. bias, consenso, overflow"
          value={q}
          onInput={(e) => setQ(e.currentTarget.value)}
        />
      </form>
      {hits ? (
        <section aria-live="polite">
          <h2>
            {hits.length} risultat{hits.length === 1 ? 'o' : 'i'}
          </h2>
          <ul class="search-results">
            {hits.map((h, i) => (
              <li key={i}>
                <a href={h.anchor ? href('teoria', h.card, h.anchor) : href('teoria', h.card)}>
                  {cardTitle(h.card)} › {h.title}
                </a>
                <p class="muted">{h.snippet}</p>
              </li>
            ))}
          </ul>
        </section>
      ) : (
        AREAS.filter((a) => a.id !== 'guida').map((area) => {
          const cards = CARDS.filter((c) => c.area === area.id);
          return (
            <section key={area.id} class="theory-area">
              <h2>{area.label}</h2>
              <ul>
                {cards.map((c) => (
                  <li key={c.id}>
                    {cardMarkdown(c.id) ? (
                      <a href={href('teoria', c.id)}>{c.title}</a>
                    ) : (
                      <span class="muted">{c.title} (in arrivo)</span>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          );
        })
      )}
    </>
  );
}

export function Theory(props: { params: string[] }) {
  const [card, anchor] = props.params;
  if (!card) return <Index />;
  return (
    <>
      <p>
        <a href={href('teoria')}>← Indice della teoria</a>
      </p>
      <CardView id={card} {...(anchor ? { anchor } : {})} />
    </>
  );
}
