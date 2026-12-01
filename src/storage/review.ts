// Review queue with Leitner boxes (PRD F6, UAC-REV-1/2). Pure functions over the stored
// queue: `applyAttempt` is idempotent for the same attempt (an attempt is saved again
// every time its self-assessment changes), because it first undoes its own previous effect.

import type { TopicId } from '../engine/grading';
import type { Attempt, ReviewItem } from './types';

/** Days until the next review for each box (1 → 3 → 7 → 14). */
export const BOX_DAYS: Record<ReviewItem['box'], number> = { 1: 1, 2: 3, 3: 7, 4: 14 };

const EPS = 1e-9;

/**
 * Exercises that review each other: the same generator and difficulty (a new seed gives
 * "an exercise of the same type with different data", UAC-REV-3) or the same bank exercise.
 */
export function sourceKey(exerciseId: string): string {
  const m = /^(gen:[a-z0-9-]+:[123]):\d+$/.exec(exerciseId);
  return m ? m[1]! : exerciseId;
}

export const isActive = (it: ReviewItem) => !it.archivedAt;

/** Active items due by `until` (default: end of today, local time). */
export function dueItems(queue: ReviewItem[], until = endOfToday()): ReviewItem[] {
  return queue.filter((it) => isActive(it) && Date.parse(it.dueAt) <= until.getTime());
}

export function endOfToday(now = new Date()): Date {
  const d = new Date(now);
  d.setHours(23, 59, 59, 999);
  return d;
}

function due(now: Date, box: ReviewItem['box']): string {
  const d = new Date(now);
  d.setDate(d.getDate() + BOX_DAYS[box]);
  return d.toISOString();
}

/** Parts that lost points and the error ids to review for each. */
function wrongErrors(a: Attempt): string[] {
  if (a.status !== 'done') return [];
  const out: string[] = [];
  for (const p of a.result) {
    if (p.score >= p.max - EPS) continue;
    const ids = p.errors.length ? p.errors : [`part:${p.partId}`];
    for (const id of ids) if (!out.includes(id)) out.push(id);
  }
  return out;
}

/**
 * Updates the queue with an attempt (any mode):
 * - every error of a part below 100% creates or resets an item to box 1, due in 1 day;
 * - a review attempt moves the items of the same exercise source: all correct → next box
 *   (after box 4 the item is archived), otherwise back to box 1.
 * `topicOf` gives the theory topic of a rubric item id (fallback: the exercise topic).
 */
export function applyAttempt(
  queue: ReviewItem[],
  a: Attempt,
  topicOf: (errorId: string) => TopicId | undefined,
  now = new Date(),
): ReviewItem[] {
  // 1. Undo the previous application of this same attempt.
  const items: ReviewItem[] = [];
  for (const it of queue) {
    if (it.lastAttempt !== a.id) {
      items.push(it);
      continue;
    }
    if (!it.before) continue; // created by this attempt
    const { lastAttempt, before, archivedAt, ...rest } = it;
    void lastAttempt;
    void archivedAt;
    items.push({
      ...rest,
      box: before.box,
      dueAt: before.dueAt,
      ...(before.exerciseRef ? { exerciseRef: before.exerciseRef } : {}),
      ...(before.archivedAt ? { archivedAt: before.archivedAt } : {}),
    });
  }

  const src = sourceKey(a.exerciseId);
  const touch = (i: number, change: Partial<ReviewItem>) => {
    const it = items[i]!;
    const before =
      it.lastAttempt === a.id
        ? it.before
        : {
            box: it.box,
            dueAt: it.dueAt,
            exerciseRef: it.exerciseRef,
            ...(it.archivedAt ? { archivedAt: it.archivedAt } : {}),
          };
    const next: ReviewItem = { ...it, ...change, lastAttempt: a.id, before: before ?? null };
    if (!('archivedAt' in change)) delete next.archivedAt;
    items[i] = next;
  };

  const errors = wrongErrors(a);
  // 2. Review: move the items of this source.
  if (a.mode === 'review') {
    const ok = a.status === 'done' && errors.length === 0;
    const limit = endOfToday(now).getTime();
    const hasDue =
      ok &&
      items.some(
        (it) => isActive(it) && sourceKey(it.exerciseRef) === src && Date.parse(it.dueAt) <= limit,
      );
    items.forEach((it, i) => {
      if (!isActive(it) || sourceKey(it.exerciseRef) !== src) return;
      if (!ok) {
        touch(i, { box: 1, dueAt: due(now, 1) });
        return;
      }
      if (hasDue && Date.parse(it.dueAt) > limit) return;
      if (it.box === 4) touch(i, { archivedAt: now.toISOString() });
      else {
        const box = (it.box + 1) as ReviewItem['box'];
        touch(i, { box, dueAt: due(now, box) });
      }
    });
  }

  // 3. Errors of this attempt: create or reset to box 1.
  for (const errorId of errors) {
    const i = items.findIndex(
      (it) => isActive(it) && it.errorId === errorId && sourceKey(it.exerciseRef) === src,
    );
    if (i >= 0) {
      touch(i, { box: 1, dueAt: due(now, 1), exerciseRef: a.exerciseId });
    } else {
      items.push({
        exerciseRef: a.exerciseId,
        topic: topicOf(errorId) ?? a.topics[0] ?? '',
        errorId,
        box: 1,
        dueAt: due(now, 1),
        lastAttempt: a.id,
        before: null,
      });
    }
  }
  return items;
}
