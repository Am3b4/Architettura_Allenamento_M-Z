// Exam guides (E1–E6, E6-bis): metadata shared by the Guides page and the theory cards.

import { EXAM_DISTRIBUTIONS, EXAM_TYPES } from '../../content/exam';

/** "4 pt" or "4–7 pt": points of an exam type across the observed exams. */
export function pointsRange(rubricId: string): string {
  const idx = EXAM_TYPES.indexOf(rubricId.slice(0, 2) as (typeof EXAM_TYPES)[number]);
  if (idx < 0) return '';
  const pts = EXAM_DISTRIBUTIONS.map((d) => d.points[idx]!);
  const lo = Math.min(...pts);
  const hi = Math.max(...pts);
  return lo === hi ? `${lo} pt` : `${lo}–${hi} pt`;
}

export interface GuideMeta {
  slug: string;
  badge: string;
  title: string;
  card: string;
  rubricId: string;
  level: 'Base' | 'Intermedio' | 'Avanzato';
  /** Points of this exercise in the real exams (range over EXAM_DISTRIBUTIONS). */
  pointsHint: string;
  summary: string;
  prereqs: string[];
  labTab: 'num' | 'ieee' | 'bool' | 'circuit' | 'kmap' | 'wave' | 'fsm';
}

const GUIDES: Omit<GuideMeta, 'pointsHint'>[] = [
  {
    slug: 'e6-ca2',
    badge: 'E6-bis',
    title: 'Complemento a 2 e operazioni binarie',
    card: 'guida.ca2',
    rubricId: 'E6-ca2',
    level: 'Base',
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
    summary:
      'Progettazione completa da zero: automa riconoscitore, codifica stati, eccitazioni FF, K-map e circuito.',
    prereqs: ['Automi Mealy/Moore', 'Eccitazione Flip-Flop', 'Mappe di Karnaugh'],
    labTab: 'fsm',
  },
];

export const EXAM_GUIDES: GuideMeta[] = GUIDES.map((g) => ({
  ...g,
  pointsHint: pointsRange(g.rubricId),
}));

/** Guides whose text links to a section of the theory card `card`. */
export function guidesLinkingTo(card: string, markdownOf: (id: string) => string | undefined) {
  return EXAM_GUIDES.filter((g) => markdownOf(g.card)?.includes(`(#/teoria/${card}/`));
}
