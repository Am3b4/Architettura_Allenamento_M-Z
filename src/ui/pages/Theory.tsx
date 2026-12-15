// Teoria (PRD F8): index by area, search (UAC-THE-5), card with section anchors (UAC-THE-4),
// page outline, practice on the card's topics and "studied" marks.

import { useEffect, useMemo, useState } from 'preact/hooks';
import { AREAS, CARDS, TOPICS } from '../../../content/topics';
import { CardView } from '../components/CardView';
import { StudiedToggle } from '../components/StudiedToggle';
import { EXAM_GUIDES, guidesLinkingTo, type GuideMeta } from '../guides';
import { href } from '../router';
import { cardMarkdown, cardTitle, readingMinutes, searchTheory } from '../theory';
import { listStudied, THEORY_READ_EVENT } from '../theory-progress';

/** Theory cards proper (the exam guides have their own section). */
const THEORY_CARDS = CARDS.filter((c) => c.area !== 'guida');

/** Laboratory tab that lets you play with the subject of a card. */
const LAB_TAB: Record<string, GuideMeta['labTab']> = {
  'num.basi': 'num',
  'num.interi': 'num',
  'num.ieee754': 'ieee',
  cod: 'num',
  'bool.alg': 'bool',
  'bool.forme': 'bool',
  'bool.universali': 'bool',
  'min.kmap': 'kmap',
  comb: 'circuit',
  msi: 'circuit',
  ff: 'wave',
  fsm: 'fsm',
  seq: 'fsm',
  reg: 'wave',
};

function useStudied(): string[] {
  const [list, setList] = useState<string[]>([]);
  useEffect(() => {
    let alive = true;
    const load = () =>
      void listStudied().then((l) => {
        if (alive) setList(l);
      });
    load();
    window.addEventListener(THEORY_READ_EVENT, load);
    return () => {
      alive = false;
      window.removeEventListener(THEORY_READ_EVENT, load);
    };
  }, []);
  return list;
}

function Index() {
  const [q, setQ] = useState('');
  const hits = q.trim().length > 1 ? searchTheory(q) : null;
  const studied = useStudied();
  const available = THEORY_CARDS.filter((c) => cardMarkdown(c.id));
  const done = available.filter((c) => studied.includes(c.id)).length;
  return (
    <>
      <h1>Teoria</h1>
      <p class="lead">
        Schede di riferimento per ogni argomento del programma con formule, esempi svolti, esercizi
        «Prova tu» con soluzione ed errori tipici collegati alla correzione.
      </p>
      <p class="notice">
        Cerchi guide passo-passo per imparare a risolvere gli esercizi d’esame da zero?{' '}
        <a href={href('guide')}>Vai alla sezione Guide E1–E6</a>.
      </p>
      <div class="study-progress">
        <span>
          Schede studiate: <strong>{done}</strong> su {available.length}
        </span>
        <progress max={available.length} value={done} aria-label="Schede studiate" />
      </div>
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
                {cards.map((c) => {
                  const md = cardMarkdown(c.id);
                  const isDone = studied.includes(c.id);
                  return (
                    <li key={c.id} class={isDone ? 'is-studied' : undefined}>
                      {md ? (
                        <>
                          <a href={href('teoria', c.id)}>{c.title}</a>{' '}
                          <span class="muted small">· {readingMinutes(md)} min</span>
                          {isDone && (
                            <span class="studied-mark" title="Segnata come studiata">
                              {' '}
                              ✓ <span class="visually-hidden">studiata</span>
                            </span>
                          )}
                        </>
                      ) : (
                        <span class="muted">{c.title} (in arrivo)</span>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })
      )}
    </>
  );
}

function PracticePanel(props: { card: string; guide: GuideMeta | undefined }) {
  const { card, guide } = props;
  const [error, setError] = useState('');
  const topics = useMemo(() => TOPICS.filter((t) => t.card === card), [card]);
  const guides = useMemo(() => (guide ? [] : guidesLinkingTo(card, cardMarkdown)), [card, guide]);
  const lab = guide?.labTab ?? LAB_TAB[card];
  const train = (difficulty: 1 | 2) => {
    setError('');
    void import('./Training').then(({ startTraining }) => {
      const ok = startTraining(
        guide
          ? { kinds: [guide.rubricId], difficulty, count: 3 }
          : { topics: topics.map((t) => t.id), difficulty, count: 5 },
      );
      if (!ok) setError('Per questa scheda non ci sono ancora esercizi generati.');
    });
  };
  return (
    <section class="practice-panel" aria-labelledby="practice-title">
      <h2 id="practice-title">Mettiti alla prova</h2>
      <p>
        Hai fatto gli esercizi «Prova tu»? Ora allenati con esercizi sempre nuovi, corretti in
        automatico con il punteggio stimato.
      </p>
      {topics.length > 0 && (
        <div class="prereq-chips" aria-label="Argomenti della scheda">
          <span class="muted small">Argomenti:</span>
          {topics.map((t) => (
            <a key={t.id} class="prereq-chip" href={href('teoria', card, t.anchor)}>
              {t.label}
              {t.priority === 'P2' && <span class="muted"> · fuori esame</span>}
            </a>
          ))}
        </div>
      )}
      <div class="guide-actions">
        <button type="button" class="btn primary small" onClick={() => train(1)}>
          Allenati su questa scheda
        </button>
        <button type="button" class="btn small" onClick={() => train(2)}>
          Livello esame
        </button>
        {lab && (
          <a class="btn small" href={href('laboratorio', lab)}>
            Prova nel Laboratorio
          </a>
        )}
        <StudiedToggle card={card} />
      </div>
      {error && (
        <p class="field-error" role="status">
          {error}
        </p>
      )}
      {guides.length > 0 && (
        <p class="small practice-guides">
          Guide d’esame che usano questa scheda:{' '}
          {guides.map((g, i) => (
            <span key={g.slug}>
              {i > 0 && ', '}
              <a href={href('guide', g.slug)}>
                {g.badge} — {g.title}
              </a>
            </span>
          ))}
          .
        </p>
      )}
    </section>
  );
}

function Pager(props: { card: string }) {
  const idx = THEORY_CARDS.findIndex((c) => c.id === props.card);
  if (idx < 0) return null;
  const prev = THEORY_CARDS[idx - 1];
  const next = THEORY_CARDS[idx + 1];
  return (
    <nav class="toolbar exam-nav card-pager" aria-label="Altre schede di teoria">
      {prev ? (
        <a class="btn small" href={href('teoria', prev.id)} rel="prev">
          ← {prev.title}
        </a>
      ) : (
        <span />
      )}
      {next && (
        <a class="btn small" href={href('teoria', next.id)} rel="next">
          {next.title} →
        </a>
      )}
    </nav>
  );
}

export function Theory(props: { params: string[] }) {
  const [card, anchor] = props.params;
  if (!card) return <Index />;
  const meta = CARDS.find((c) => c.id === card);
  const area = meta && AREAS.find((a) => a.id === meta.area);
  const guide = EXAM_GUIDES.find((g) => g.card === card);
  return (
    <>
      <nav class="crumbs" aria-label="Percorso">
        <a href={href('teoria')}>Teoria</a>
        {guide ? (
          <>
            {' › '}
            <a href={href('guide', guide.slug)}>Guida {guide.badge}</a>
          </>
        ) : (
          area && <span> › {area.label}</span>
        )}
      </nav>
      <CardView id={card} outline {...(anchor ? { anchor } : {})} />
      {cardMarkdown(card) && <PracticePanel card={card} guide={guide} />}
      <Pager card={card} />
    </>
  );
}
