import type { Difficulty, ExamType, Exercise } from '../engine/exercise';
import type { TopicId } from '../engine/grading';

/**
 * A parametric exercise generator (PRD F2). `generate` must be deterministic in
 * (seed, difficulty) and return an exercise with id `gen:<id>:<difficulty>:<seed>`,
 * so that the exercise can be rebuilt from the history (UAC-TRN-2).
 */
export interface Generator {
  /** Stable id, kebab-case (saved in attempts: do not rename). */
  id: string;
  /** Italian label for the training page (e.g. "Codifica e somma IEEE 754"). */
  label: string;
  examType: ExamType | null;
  /** Key of RUBRICS in content/rubric.ts. */
  rubricId: string;
  /** Topics the generated exercises cover (subset of content/topics.ts). */
  topics: TopicId[];
  /** Suggested points (the exam points for exam types). */
  points: number;
  generate(seed: number, difficulty: Difficulty): Exercise;
}

export function generatedId(gen: string, difficulty: Difficulty, seed: number): string {
  return `gen:${gen}:${difficulty}:${seed >>> 0}`;
}

export function parseGeneratedId(
  id: string,
): { gen: string; difficulty: Difficulty; seed: number } | null {
  const m = /^gen:([a-z0-9-]+):([123]):(\d+)$/.exec(id);
  if (!m) return null;
  return { gen: m[1]!, difficulty: Number(m[2]) as Difficulty, seed: Number(m[3]) };
}
