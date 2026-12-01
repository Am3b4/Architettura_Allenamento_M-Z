// Structure of the written exam (PRD §3.1, F5): points per exercise as observed in the
// Massini exams 2025–2026 (only the numbers, no text), and which sources feed each slot.

import type { ExamType } from '../src/engine/exercise';

export const EXAM_TYPES: ExamType[] = ['E1', 'E2', 'E3', 'E4', 'E5', 'E6'];

/** Points of E1…E6 in the exams of the M-Z channel (each sums to 30). */
export const EXAM_DISTRIBUTIONS: { from: string; points: number[] }[] = [
  { from: 'gennaio 2025', points: [7, 4, 6, 4, 4, 5] },
  { from: 'febbraio 2025', points: [7, 4, 5, 6, 4, 4] },
  { from: 'giugno 2025', points: [7, 7, 5, 3, 4, 4] },
  { from: 'febbraio 2026', points: [7, 4, 6, 5, 4, 4] },
  { from: 'giugno 2026', points: [7, 5, 5, 5, 4, 4] },
];

/**
 * Generators used in the simulation for each type (E4 only "from a figure", as in the
 * exams). Bank exercises of the same exam type are added to the pool.
 */
export const EXAM_GENERATORS: Record<ExamType, string[]> = {
  E1: [],
  E2: ['comb-synth'],
  E3: ['seq-analysis'],
  E4: ['comb-figure'],
  E5: ['ieee-half'],
  E6: ['bool-e6', 'ca2'],
};

export const EXAM_DEFAULTS = {
  durationMin: 150,
  dsaCount: 4 as 3 | 4,
  /** Simulations whose bank exercises are not repeated (UAC-EXM-5). */
  recentExams: 3,
  passVote: 18,
};
