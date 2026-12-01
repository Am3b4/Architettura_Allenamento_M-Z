// Generatori parametrici di esercizi con seed (PRD F2). Usano solo src/engine/.
import type { Difficulty, Exercise } from '../engine/exercise';
import { ARITH_GENERATORS } from './arith';
import { BOOL_GENERATORS } from './bool';
import { CIRCUIT_GENERATORS } from './circuits';
import { CODE_GENERATORS } from './codes';
import { COUNTER_GENERATORS } from './counters';
import { FSM_MIN_GENERATORS } from './fsm-min';
import { SEQUENTIAL_GENERATORS } from './sequential';
import { NUMBER_GENERATORS } from './numbers';
import { REGISTER_GENERATORS } from './registers';
import { parseGeneratedId, type Generator } from './types';

export type { Generator } from './types';
export { generatedId, parseGeneratedId } from './types';
export { rng, newSeed } from './random';
export { buildSynthesis } from './synthesis';
export { buildSeqSynthesis, synthesizeSequential } from './seq-synthesis';
export { validateExercise } from './validate';

/** Tutti i generatori, nell'ordine in cui compaiono nella pagina Allenamento. */
export const GENERATORS: Generator[] = [
  ...NUMBER_GENERATORS,
  ...BOOL_GENERATORS,
  ...CIRCUIT_GENERATORS,
  ...SEQUENTIAL_GENERATORS,
  ...FSM_MIN_GENERATORS,
  ...ARITH_GENERATORS,
  ...CODE_GENERATORS,
  ...REGISTER_GENERATORS,
  ...COUNTER_GENERATORS,
];

export function generator(id: string): Generator | undefined {
  return GENERATORS.find((g) => g.id === id);
}

/** Rigenera un esercizio dal suo id `gen:…` (UAC-TRN-2); null se l'id non è valido. */
export function regenerate(id: string): Exercise | null {
  const p = parseGeneratedId(id);
  if (!p) return null;
  const g = generator(p.gen);
  return g ? g.generate(p.seed, p.difficulty) : null;
}

export function generate(gen: Generator, seed: number, difficulty: Difficulty): Exercise {
  return gen.generate(seed, difficulty);
}
