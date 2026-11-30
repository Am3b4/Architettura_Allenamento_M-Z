import type { Exercise } from '../../src/engine/exercise';

/** Esercizio della banca curata (docs/CONTENUTI.md). */
export interface BankExercise extends Exercise {
  /** 'pending' finché `originality-check` non lo approva. */
  originality: 'pending' | 'ok';
  /** Tipologia ispiratrice, es. "tipologia E2, esame 06/2026" (mai testo copiato). */
  inspiredBy: string;
}
