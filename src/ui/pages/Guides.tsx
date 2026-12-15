import { useEffect, useMemo, useState } from 'preact/hooks';
import type { Attempt } from '../../storage';
import { CardView } from '../components/CardView';
import { StudiedToggle } from '../components/StudiedToggle';
import { EXAM_GUIDES, type GuideMeta } from '../guides';
import { cardMarkdown, readingMinutes } from '../theory';
import { href } from '../router';
import { getStore } from '../store';
import { listStudied, THEORY_READ_EVENT } from '../theory-progress';

export { EXAM_GUIDES, type GuideMeta } from '../guides';

function launchPractice(rubricId: string, difficulty: 1 | 2) {
  void import('./Training').then(({ startTraining }) =>
    startTraining({ kinds: [rubricId], difficulty, count: 3 }),
  );
}

function Index() {
  const [attempts, setAttempts] = useState<Attempt[] | null>(null);
  useEffect(() => {
    void getStore()
      .then((s) => s.listAttempts())
      .then(setAttempts)
      .catch(() => setAttempts([]));
  }, []);
  const [studied, setStudiedList] = useState<string[]>([]);
  useEffect(() => {
    let alive = true;
    const load = () =>
      void listStudied().then((l) => {
        if (alive) setStudiedList(l);
      });
    load();
    window.addEventListener(THEORY_READ_EVENT, load);
    return () => {
      alive = false;
      window.removeEventListener(THEORY_READ_EVENT, load);
    };
  }, []);

  const statsByRubric = useMemo(() => {
    const map = new Map<string, { n: number; sum: number }>();
    for (const a of attempts ?? []) {
      if (a.status !== 'done' || a.max <= 0) continue;
      const cur = map.get(a.rubricId) ?? { n: 0, sum: 0 };
      cur.n += 1;
      cur.sum += a.score / a.max;
      map.set(a.rubricId, cur);
    }
    return map;
  }, [attempts]);

  return (
    <>
      <h1>Guide passo-passo agli esercizi d’esame</h1>
      <p class="lead">
        Impara a risolvere da zero tutte le tipologie dello scritto seguendo un percorso ordinato:
        dalle basi binarie e booleane fino alla sintesi sequenziale completa (E1). Ogni guida ha un
        esempio guidato, un esempio a livello d’esame ed esercizi «Prova tu» con soluzione.
      </p>
      <div class="study-progress">
        <span>
          Guide studiate:{' '}
          <strong>{EXAM_GUIDES.filter((g) => studied.includes(g.card)).length}</strong> su{' '}
          {EXAM_GUIDES.length}
        </span>
        <progress
          max={EXAM_GUIDES.length}
          value={EXAM_GUIDES.filter((g) => studied.includes(g.card)).length}
          aria-label="Guide studiate"
        />
      </div>
      <ol class="guides-grid">
        {EXAM_GUIDES.map((g, idx) => {
          const st = statsByRubric.get(g.rubricId);
          return (
            <li key={g.slug} class="guide-card">
              <div class="guide-card-head">
                <span class="badge">{g.badge}</span>
                <strong>
                  {idx + 1}. {g.title}
                </strong>
                <span class="muted small">
                  {g.level} · {g.pointsHint} all’esame · lettura{' '}
                  {readingMinutes(cardMarkdown(g.card) ?? '')} min
                </span>
                {studied.includes(g.card) && <span class="studied-mark">✓ studiata</span>}
                <span class="spacer" />
                {st ? (
                  <span class="small">
                    Media <strong>{Math.round((st.sum / st.n) * 100)}%</strong> ({st.n}{' '}
                    {st.n === 1 ? 'tentativo' : 'tentativi'})
                  </span>
                ) : (
                  <span class="muted small">Da iniziare</span>
                )}
              </div>
              <p>{g.summary}</p>
              <div class="prereq-chips" aria-label="Concetti richiesti">
                <span class="muted small">Ti serve prima:</span>
                {g.prereqs.map((p) => (
                  <span key={p} class="prereq-chip">
                    {p}
                  </span>
                ))}
              </div>
              <div class="guide-actions">
                <a class="btn primary small" href={href('guide', g.slug)}>
                  Apri guida da zero
                </a>
                <button
                  type="button"
                  class="btn small"
                  onClick={() => launchPractice(g.rubricId, 1)}
                >
                  Allenati (facile)
                </button>
                <a class="btn small" href={href('laboratorio', g.labTab)}>
                  Laboratorio
                </a>
              </div>
            </li>
          );
        })}
      </ol>
    </>
  );
}

function Detail(props: { guide: GuideMeta; index: number }) {
  const { guide, index } = props;
  const prev = index > 0 ? EXAM_GUIDES[index - 1] : null;
  const next = index < EXAM_GUIDES.length - 1 ? EXAM_GUIDES[index + 1] : null;

  return (
    <>
      <div class="guide-actions">
        <a class="btn small" href={href('guide')}>
          ← Tutte le guide
        </a>
        <button
          type="button"
          class="btn primary small"
          onClick={() => launchPractice(guide.rubricId, 1)}
        >
          Pratica guidata: 3 facili
        </button>
        <button type="button" class="btn small" onClick={() => launchPractice(guide.rubricId, 2)}>
          Livello esame (media)
        </button>
        <a class="btn small" href={href('laboratorio', guide.labTab)}>
          Apri Laboratorio
        </a>
        <button type="button" class="btn small" onClick={() => window.print()}>
          Stampa PDF
        </button>
      </div>
      <div class="prereq-chips" aria-label="Concetti richiesti">
        <span class="muted small">Ti serve prima:</span>
        {guide.prereqs.map((p) => (
          <span key={p} class="prereq-chip">
            {p}
          </span>
        ))}
      </div>
      <CardView key={guide.card} id={guide.card} outline />
      <div class="guide-actions guide-end">
        <StudiedToggle card={guide.card} label="Segna la guida come studiata" />
        <button
          type="button"
          class="btn primary small"
          onClick={() => launchPractice(guide.rubricId, 1)}
        >
          Ora allenati: 3 esercizi facili
        </button>
      </div>
      <nav class="toolbar exam-nav" aria-label="Altre guide">
        {prev ? (
          <a class="btn small" href={href('guide', prev.slug)}>
            ← {prev.badge}: {prev.title}
          </a>
        ) : (
          <span />
        )}
        {next && (
          <a class="btn small" href={href('guide', next.slug)}>
            {next.badge}: {next.title} →
          </a>
        )}
      </nav>
    </>
  );
}

export function Guides(props: { params: string[] }) {
  const [slug] = props.params;
  if (!slug) return <Index />;
  const idx = EXAM_GUIDES.findIndex((g) => g.slug === slug);
  const guide = idx >= 0 ? EXAM_GUIDES[idx] : undefined;
  if (!guide) {
    return (
      <>
        <h1>Guida non trovata</h1>
        <p>
          La guida richiesta non esiste. <a href={href('guide')}>Torna all’elenco delle guide</a>.
        </p>
      </>
    );
  }
  return <Detail guide={guide} index={idx} />;
}
