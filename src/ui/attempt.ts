// Building and recording an attempt (history + review queue), shared by the exercise view
// and the exam submission.

import type { ExerciseCorrection, SelfInput } from '../engine/correct';
import type { Answers, Exercise } from '../engine/exercise';
import type { Attempt, AttemptMode } from '../storage';
import { getStore } from './store';

export function buildAttempt(
  ex: Exercise,
  corrected: ExerciseCorrection | null,
  o: {
    id: string;
    mode: AttemptMode;
    examSessionId?: string;
    startedAt: string;
    durationSec: number;
    status: Attempt['status'];
    answers: Answers;
    self: Record<string, SelfInput>;
  },
): Attempt {
  const grades = o.status === 'seen' ? [] : (corrected?.grades ?? []);
  return {
    id: o.id,
    exerciseId: ex.id,
    title: ex.title,
    examType: ex.examType,
    rubricId: ex.rubricId,
    topics: ex.topics,
    mode: o.mode,
    ...(o.examSessionId ? { examSessionId: o.examSessionId } : {}),
    startedAt: o.startedAt,
    durationSec: o.durationSec,
    status: o.status,
    answers: o.answers,
    result: grades.map((g, i) => ({
      partId: ex.parts[i]!.id,
      score: g.score,
      max: g.max,
      errors: g.errors.filter((e) => !e.propagated).map((e) => e.itemId),
      ...(o.self[ex.parts[i]!.id]?.resultOnly ? { resultOnly: true } : {}),
    })),
    score: o.status === 'seen' || !corrected ? 0 : corrected.total.score,
    max: ex.points,
  };
}

/** Saves (or updates) an attempt in the history. */
export async function recordAttempt(a: Attempt): Promise<void> {
  const s = await getStore();
  await s.putAttempt(a);
}
