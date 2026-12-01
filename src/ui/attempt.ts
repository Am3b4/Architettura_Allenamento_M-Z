// Building and recording an attempt (history + review queue), shared by the exercise view
// and the exam submission.

import type { ExerciseCorrection, SelfInput } from '../engine/correct';
import type { Answers, Exercise } from '../engine/exercise';
import { RUBRICS } from '../../content/rubric';
import type { RubricItem } from '../engine/grading';
import { applyAttempt, type Attempt, type AttemptMode } from '../storage';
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

const ITEMS = new Map<string, RubricItem>();
for (const r of Object.values(RUBRICS))
  for (const p of r.parts) for (const i of p.items) if (!ITEMS.has(i.id)) ITEMS.set(i.id, i);

/** Rubric item by id (label and theory topic for the review queue and statistics). */
export function rubricItem(id: string): RubricItem | undefined {
  return ITEMS.get(id);
}

let queue: Promise<void> = Promise.resolve();

/**
 * Saves (or updates) an attempt in the history and applies it to the review queue.
 * Calls are serialised: the queue is read-modify-written.
 */
export function recordAttempt(a: Attempt): Promise<void> {
  const run = queue.then(async () => {
    const s = await getStore();
    await s.putAttempt(a);
    const review = await s.listReview();
    await s.putReview(applyAttempt(review, a, (id) => rubricItem(id)?.theory));
  });
  queue = run.catch(() => undefined);
  return run;
}
