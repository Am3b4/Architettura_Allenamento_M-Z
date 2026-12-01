// Exam simulation (PRD F5): composition E1…E6 with a real points distribution, DSA,
// no bank exercise of the last simulations (UAC-EXM-1/2/5), timer and vote out of 30.
// Pure functions (no DOM), tested in Node.

import { BANK_ENTRIES } from '../../content/bank/lazy';
import { EXAM_DEFAULTS, EXAM_DISTRIBUTIONS, EXAM_GENERATORS, EXAM_TYPES } from '../../content/exam';
import type { Difficulty, Exercise } from '../engine/exercise';
import { roundScore } from '../engine/grading';
import { generatedId, generator, newSeed, rng } from '../generators';
import type { ExamConfig, ExamItem, ExamSession } from '../storage';
import { loadExercise } from './catalog';

export const DEFAULT_CONFIG: ExamConfig = {
  durationMin: EXAM_DEFAULTS.durationMin,
  dsa: false,
  dsaCount: EXAM_DEFAULTS.dsaCount,
  allowPause: false,
};

/** Bank exercises used in the `n` most recent simulations (list is most recent first). */
export function recentBankIds(exams: ExamSession[], n = EXAM_DEFAULTS.recentExams): Set<string> {
  const out = new Set<string>();
  for (const e of exams.slice(0, n))
    for (const it of e.items) if (it.exerciseId.startsWith('bank:')) out.add(it.exerciseId);
  return out;
}

/**
 * Picks one exercise per exam type E1…E6 with the points of one of the observed exams.
 * Each slot draws from its generators or its bank (50/50 when both exist); bank exercises
 * in `recent` are skipped unless nothing else is available. DSA keeps the first n.
 */
export function composeExam(
  config: ExamConfig,
  recent: Set<string> = new Set(),
  seed = newSeed(),
): { items: ExamItem[]; from: string } {
  const r = rng(seed);
  const dist = r.pick(EXAM_DISTRIBUTIONS);
  const items: ExamItem[] = EXAM_TYPES.map((type, i) => {
    const gens = EXAM_GENERATORS[type];
    const all = BANK_ENTRIES.filter((b) => b.examType === type);
    const fresh = all.filter((b) => !recent.has(b.id));
    const bank = fresh.length || gens.length ? fresh : all;
    let id: string;
    let title: string;
    let rubricId: string;
    if (bank.length && (!gens.length || r.chance(0.5))) {
      const b = r.pick(bank);
      ({ id, title, rubricId } = b);
    } else {
      const g = generator(r.pick(gens));
      if (!g) throw new Error(`Generatore d'esame mancante per ${type}`);
      const d = r.pick([2, 3] as Difficulty[]);
      id = generatedId(g.id, d, r.int(0, 0xffffffff));
      title = g.label;
      rubricId = g.rubricId;
    }
    return { exerciseId: id, examType: type, rubricId, title, points: dist.points[i]! };
  });
  return { items: config.dsa ? items.slice(0, config.dsaCount) : items, from: dist.from };
}

/** The exercise of a slot, with the points of this simulation (the rubric is rescaled). */
export function examExercise(item: ExamItem): Exercise | null {
  const ex = loadExercise(item.exerciseId);
  if (!ex) return null;
  const title = ex.id.startsWith('gen:') ? ex.title : item.title;
  return { ...ex, title, points: item.points };
}

export interface ExamVote {
  score: number;
  max: number;
  /** Out of 30 (DSA: rescaled from the points of the exercises done), one decimal. */
  vote: number;
  passed: boolean;
}

export function examVote(items: ExamItem[], scores: number[]): ExamVote {
  const max = items.reduce((s, it) => s + it.points, 0);
  const score = roundScore(items.reduce((s, _it, i) => s + (scores[i] ?? 0), 0));
  const vote = max > 0 ? Math.round((score / max) * 300) / 10 : 0;
  return { score, max, vote, passed: vote >= EXAM_DEFAULTS.passVote };
}

/** Seconds used so far (counting the current run of the timer). */
export function elapsedSec(s: ExamSession, now = Date.now()): number {
  const run = s.runningSince ? Math.max(0, (now - Date.parse(s.runningSince)) / 1000) : 0;
  return Math.floor(s.elapsedSec + run);
}

export function remainingSec(s: ExamSession, now = Date.now()): number {
  return Math.max(0, s.config.durationMin * 60 - elapsedSec(s, now));
}

export function newExamSession(
  id: string,
  config: ExamConfig,
  items: ExamItem[],
  now = new Date(),
  seed?: number,
): ExamSession {
  return {
    id,
    createdAt: now.toISOString(),
    config,
    items,
    answers: items.map(() => ({})),
    elapsedSec: 0,
    runningSince: now.toISOString(),
    status: 'running',
    ...(seed !== undefined ? { seed } : {}),
  };
}

/** Stops the clock (pause or submission). */
export function stopClock(s: ExamSession, now = Date.now()): ExamSession {
  return {
    ...s,
    elapsedSec: Math.min(s.config.durationMin * 60, elapsedSec(s, now)),
    runningSince: null,
  };
}

export function formatClock(sec: number): string {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const ss = sec % 60;
  const p = (x: number) => String(x).padStart(2, '0');
  return `${h}:${p(m)}:${p(ss)}`;
}
