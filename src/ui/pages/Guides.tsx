import { useEffect, useMemo, useState } from 'preact/hooks';
import type { Attempt } from '../../storage';
import { CardView } from '../components/CardView';
import { href } from '../router';
import { getStore } from '../store';

export interface GuideMeta {
  slug: string;
  badge: string;
  title: string;
  card: string;
  rubricId: string;
  level: 'Base' | 'Intermedio' | 'Avanzato';
  pointsHint: string;
  summary: string;
  prereqs: string[];
  labTab: 'num' | 'ieee' | 'bool' | 'circuit' | 'kmap' | 'wave' | 'fsm';
}

export const EXAM_GUIDES: GuideMeta[] = [
  {
    slug: 'e6-ca2',
    badge: 'E6-bis',
    title: 'Complemento a 2 e operazioni binarie',
    card: 'guida.ca2',
    rubricId: 'E6-ca2',
    level: 'Base',
    pointsHint: '3–4 pt',
    summary:
      'Conversioni rapide, numeri negativi su n bit, somme/sottrazioni in colonna e controllo dell’overflow.',
    prereqs: ['Binario base'],
    labTab: 'num',
  },
  {
    slug: 'e5',
    badge: 'E5',
    title: 'IEEE 754 half-precision',
    card: 'guida.e5',
    rubricId: 'E5',
    level: 'Base',
    pointsHint: '5–6 pt',
    summary:
      'Formato 1+5+10 con bias 15, bit nascosto, arrotondamento RNE (G/R/S) e somma con allineamento.',
    prereqs: ['Binario & esadecimale', 'Virgola fissa'],
    labTab: 'ieee',
  },
  {
    slug: 'e6',
    badge: 'E6',
    title: 'Algebra di Boole: canoniche, semplificazione e NAND/NOR',
    card: 'guida.e6',
    rubricId: 'E6',
    level: 'Base',
    pointsHint: '3–4 pt',
    summary:
      'De Morgan, assorbimento, consenso, mintermini Σm / maxtermini ΠM e conversioni all-NAND / all-NOR.',
    prereqs: ['Tavole di verità', 'Assiomi di Boole'],
    labTab: 'bool',
  },
  {
    slug: 'e4',
    badge: 'E4',
    title: 'Analisi di circuiti combinatori da figura',
    card: 'guida.e4',
    rubricId: 'E4',
    level: 'Intermedio',
    pointsHint: '4–5 pt',
    summary:
      'Leggere porte logiche, MUX 4-a-1 / 2-a-1 e PLA dallo schema, ricavare la tavola e minimizzare f.',
    prereqs: ['Porte logiche', 'Tavole di verità', 'Mappe di Karnaugh'],
    labTab: 'circuit',
  },
  {
    slug: 'e2',
    badge: 'E2',
    title: 'Sintesi combinatoria e moduli MSI',
    card: 'guida.e2',
    rubricId: 'E2',
    level: 'Intermedio',
    pointsHint: '5–6 pt',
    summary:
      'Dalla specifica a parole alla tavola (con don’t care), SOP/POS minime con K-map e realizzazione con MUX/ROM/PLA.',
    prereqs: ['Tavole di verità', 'Mappe di Karnaugh'],
    labTab: 'kmap',
  },
  {
    slug: 'e3',
    badge: 'E3',
    title: 'Analisi di circuiti sequenziali',
    card: 'guida.e3',
    rubricId: 'E3',
    level: 'Avanzato',
    pointsHint: '5–6 pt',
    summary:
      'Equazioni caratteristiche dei flip-flop D/T/JK, tabella degli stati futuri, automa Mealy/Moore e BFS.',
    prereqs: ['Porte logiche', 'Flip-Flop D/T/JK', 'Automi Mealy/Moore'],
    labTab: 'wave',
  },
  {
    slug: 'e1',
    badge: 'E1',
    title: 'Sintesi completa di reti sequenziali',
    card: 'guida.e1',
    rubricId: 'E1',
    level: 'Avanzato',
    pointsHint: '7–8 pt',
    summary:
      'Progettazione completa da zero: automa riconoscitore, codifica stati, eccitazioni FF, K-map e circuito.',
    prereqs: ['Automi Mealy/Moore', 'Eccitazione Flip-Flop', 'Mappe di Karnaugh'],
    labTab: 'fsm',
  },
];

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
        dalle basi binarie e booleane fino alla sintesi sequenziale completa (E1).
      </p>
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
                  {g.level} · {g.pointsHint}
                </span>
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
      <CardView key={guide.card} id={guide.card} />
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
