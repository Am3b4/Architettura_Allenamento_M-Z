// Persistent data model (PRD §8). Changing it requires bumping SCHEMA_VERSION and adding
// a migration (UAC-STA-6).

import type { ExamType } from '../engine/exercise';
import type { TopicId } from '../engine/grading';

export const SCHEMA_VERSION = 1;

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
  exerciseRef: string;
  topic: TopicId;
  errorId: string;
  box: 1 | 2 | 3 | 4;
  /** ISO 8601. */
  dueAt: string;
}

/** Export file (UAC-STA-4): everything needed to restore history, statistics and review. */
export interface ExportFile {
  app: 'allenamento-architettura-mz';
  schemaVersion: number;
  exportedAt: string;
  attempts: Attempt[];
  review: ReviewItem[];
}
