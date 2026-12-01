import type { Difficulty, ExamType, Exercise } from '../../src/engine/exercise';
import type { TopicId } from '../../src/engine/grading';

/** Esercizio della banca curata (docs/CONTENUTI.md). */
export interface BankExercise extends Exercise {
  /** 'pending' finché `originality-check` non lo approva. */
  originality: 'pending' | 'ok';
  /** Tipologia ispiratrice, es. "tipologia E2, esame 06/2026" (mai testo copiato). */
  inspiredBy: string;
}

export interface BankMeta {
  id: string;
  title: string;
  examType: ExamType;
  rubricId: string;
  difficulty: Difficulty;
  points: number;
  topics: TopicId[];
}

export interface BankEntry extends BankMeta {
  get: () => BankExercise;
}

export function lazyBank(meta: BankMeta, build: () => BankExercise): BankEntry {
  let cached: BankExercise | undefined;
  return {
    ...meta,
    get() {
      cached ??= build();
      return cached;
    },
  };
}
