// Persistent data model (PRD §8). Changing it requires bumping SCHEMA_VERSION and adding
// a migration (UAC-STA-6).

import type { Answers, ExamType } from '../engine/exercise';
import type { TopicId } from '../engine/grading';

export const SCHEMA_VERSION = 2;

export type AttemptMode = 'training' | 'exam' | 'review';

export interface PartResult {
  partId: string;
  score: number;
  max: number;
  /** Rubric item ids of the errors (automatic + ticked), propagated ones excluded. */
  errors: string[];
  /** The student declared "solo il risultato" (UAC-COR-8). */
  resultOnly?: boolean;
}

export interface Attempt {
  /** Unique id (e.g. crypto.randomUUID()). */
  id: string;
  /** 'gen:…' or 'bank:…': regenerates the exercise (UAC-TRN-2). */
  exerciseId: string;
  /** Snapshot for lists and statistics, so they work without regenerating. */
  title: string;
  examType: ExamType | null;
  rubricId: string;
  topics: TopicId[];
  mode: AttemptMode;
  examSessionId?: string;
  /** ISO 8601. */
  startedAt: string;
  durationSec: number;
  /** 'done' = corrected; 'seen' = solution shown without answering (UAC-TRN-5). */
  status: 'done' | 'seen';
  answers: Record<string, string>;
  result: PartResult[];
  score: number;
  max: number;
}

export interface ReviewItem {
  /** Exercise id of the attempt that created/last updated the item. */
  exerciseRef: string;
  topic: TopicId;
  /** Rubric item id, or `part:<partId>` when the part lost points without a known error. */
  errorId: string;
  box: 1 | 2 | 3 | 4;
  /** ISO 8601. */
  dueAt: string;
  /** Set when the item left the queue (solved at box 4). */
  archivedAt?: string;
  /**
   * Last attempt applied to the item and the item before it (null = created by it), so that
   * re-saving the same attempt (self-assessment changed) is idempotent (see review.ts).
   */
  lastAttempt?: string;
  before?: {
    box: 1 | 2 | 3 | 4;
    dueAt: string;
    archivedAt?: string;
    exerciseRef?: string;
  } | null;
}

/** Self-assessment of one exercise part (checklist state). */
export interface SelfAssessment {
  errors: Record<string, number>;
  resultOnly: boolean;
  notDone?: boolean;
}

export interface ExamConfig {
  durationMin: number;
  /** DSA: only the first `dsaCount` exercises, vote rescaled to 30 (UAC-EXM-2). */
  dsa: boolean;
  dsaCount: 3 | 4;
  allowPause: boolean;
}

export interface ExamItem {
  exerciseId: string;
  examType: ExamType;
  rubricId: string;
  title: string;
  /** Points in this simulation (from the exam distribution, may differ from the exercise's). */
  points: number;
}

/** A simulated exam (PRD F5), saved at every change so that a reload loses nothing. */
export interface ExamSession {
  id: string;
  /** ISO 8601. */
  createdAt: string;
  config: ExamConfig;
  items: ExamItem[];
  /** Answers per item (same index as items). */
  answers: Answers[];
  /** Seconds counted before `runningSince`. */
  elapsedSec: number;
  /** ISO 8601 of the last (re)start of the timer; null when paused or finished. */
  runningSince: string | null;
  status: 'running' | 'submitted' | 'graded';
  /** Seconds spent on each item (time per exam type in the statistics). */
  itemSec?: number[];
  /** Active exercise index when paused/reloaded. */
  currentIndex?: number;
  /** Scratchpad notes per item (same index as items). */
  notes?: string[];
  /** Seed used to generate this exam session (for sharing deterministic exams). */
  seed?: number;
  submittedAt?: string;
  /** After submission: attempt id per item (history), score and self-assessment. */
  attemptIds?: string[];
  scores?: number[];
  self?: Record<string, SelfAssessment>[];
  /** Vote out of 30 (DSA: rescaled), set when graded. */
  vote?: number;
}

/** Export file (UAC-STA-4): everything needed to restore history, statistics and review. */
export interface ExportFile {
  app: 'allenamento-architettura-mz';
  schemaVersion: number;
  exportedAt: string;
  attempts: Attempt[];
  review: ReviewItem[];
  exams: ExamSession[];
}
