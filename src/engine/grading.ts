// Grading engine: applies the rubric (PRD §7) to the errors found in an answer.
// Pure functions; the rubric data lives in content/rubric.ts and is passed in.
//
// Rules (PRD §7):
// - penalties are relative to the exercise points; a part never goes below 0 and the
//   exercise never exceeds its maximum (UAC-RUB-3);
// - an error propagated from an earlier one costs nothing (UAC-COR-7);
// - "result without steps" caps the part at 50% (UAC-COR-8).

/** Topic id of the taxonomy (PRD F1), e.g. 'num.ieee754.encode'. */
export type TopicId = string;

export type PenaltyUnit = 'points' | 'percent';

export interface RubricItem {
  /** Stable id, saved in attempts and in the review queue (e.g. 'e5.enc.bias'). */
  id: string;
  label: string;
  /** Penalty in the rubric unit (points or percent of the exercise points). */
  penalty: number;
  /** "cad." in the rubric: the penalty applies to each occurrence. */
  perOccurrence?: boolean;
  /** Cap on the total penalty of this item, in the rubric unit (e.g. "max −2"). */
  max?: number;
  theory: TopicId;
}

export interface RubricPart {
  id: string;
  label: string;
  /** Weight in the rubric unit (points or percent). */
  weight: number;
  items: RubricItem[];
}

export interface ExamRubric {
  id: string;
  title: string;
  unit: PenaltyUnit;
  /** Points the rubric weights refer to (for unit 'points'); typical points otherwise. */
  points: number;
  parts: RubricPart[];
}

export interface ResolvedItem {
  id: string;
  label: string;
  /** Penalty in exercise points. */
  penalty: number;
  perOccurrence: boolean;
  /** Cap in exercise points (Infinity if none). */
  max: number;
  theory: TopicId;
}

export interface ResolvedPart {
  id: string;
  label: string;
  /** Maximum score of the part, in exercise points. */
  max: number;
  items: ResolvedItem[];
}

/** An error found in a part (automatically or ticked by the student). */
export interface FoundError {
  itemId: string;
  /** Occurrences, for per-occurrence items (default 1). */
  count?: number;
  /** True if it only follows from an earlier error: listed, but no penalty. */
  propagated?: boolean;
  /** Extra explanation shown to the student (Italian). */
  detail?: string;
}

export interface AppliedError {
  itemId: string;
  label: string;
  count: number;
  propagated: boolean;
  /** Penalty actually applied, in exercise points (after caps). */
  penalty: number;
  theory: TopicId;
  detail?: string;
}

export interface PartGrade {
  partId: string;
  max: number;
  score: number;
  errors: AppliedError[];
  /** Why the score was limited beyond the penalties, if it was. */
  cap?: 'noSteps' | 'wrong';
}

export interface ExerciseGrade {
  points: number;
  score: number;
  parts: PartGrade[];
}

/** Output of a typical-error detector (detect-numbers.ts, detect-bool.ts). */
export interface Detection {
  /** The answer is exactly right (possibly relative to the student's own earlier data). */
  correct: boolean;
  /** Wrong and not explained by any typical error: the part scores 0. */
  wrong: boolean;
  errors: FoundError[];
  /** Explanations for the student (Italian). */
  notes: string[];
}

export interface GradeOptions {
  /** Only the result was written where steps were required: part capped at 50%. */
  resultOnly?: boolean;
  /** Answer missing or not recognisable as any typical error: part scores 0. */
  wrong?: boolean;
  /**
   * Fraction (0..1) of the part lost because some of its answers (e.g. one of two
   * encodings) are missing or not explained by a typical error.
   */
  wrongShare?: number;
}

/** Rounds to 2 decimals to avoid floating point noise in displayed scores. */
export function roundScore(x: number): number {
  return Math.round(x * 100) / 100;
}

/** Converts a rubric to exercise points, for display (UAC-RUB-1) and for grading. */
export function resolveRubric(rubric: ExamRubric, points: number = rubric.points): ResolvedPart[] {
  const scale = rubric.unit === 'percent' ? points / 100 : points / rubric.points;
  return rubric.parts.map((part) => ({
    id: part.id,
    label: part.label,
    max: roundScore(part.weight * scale),
    items: part.items.map((item) => ({
      id: item.id,
      label: item.label,
      penalty: roundScore(item.penalty * scale),
      perOccurrence: item.perOccurrence ?? false,
      max: item.max === undefined ? Infinity : roundScore(item.max * scale),
      theory: item.theory,
    })),
  }));
}

/** Applies the found errors to one resolved part. Unknown item ids throw (rubric bug). */
export function gradePart(
  part: ResolvedPart,
  errors: FoundError[],
  options: GradeOptions = {},
): PartGrade {
  const applied: AppliedError[] = [];
  const totals = new Map<string, number>();
  for (const err of errors) {
    const item = part.items.find((i) => i.id === err.itemId);
    if (!item) throw new Error(`Rubric item '${err.itemId}' not found in part '${part.id}'`);
    const count = item.perOccurrence ? Math.max(1, err.count ?? 1) : 1;
    const propagated = err.propagated ?? false;
    let penalty = 0;
    if (!propagated) {
      const already = totals.get(item.id) ?? 0;
      penalty = Math.max(0, Math.min(item.penalty * count, item.max - already));
      totals.set(item.id, already + penalty);
    }
    applied.push({
      itemId: item.id,
      label: item.label,
      count,
      propagated,
      penalty: roundScore(penalty),
      theory: item.theory,
      ...(err.detail === undefined ? {} : { detail: err.detail }),
    });
  }
  const totalPenalty = applied.reduce((s, e) => s + e.penalty, 0);
  let score = Math.max(0, part.max - totalPenalty);
  let cap: PartGrade['cap'];
  const share = Math.min(1, Math.max(0, options.wrongShare ?? 0));
  if (options.wrong || share >= 1) {
    score = 0;
    cap = 'wrong';
  } else {
    if (share > 0) {
      score = Math.max(0, score - part.max * share);
      cap = 'wrong';
    }
    if (options.resultOnly && score > part.max / 2) {
      score = part.max / 2;
      cap = 'noSteps';
    }
  }
  return {
    partId: part.id,
    max: part.max,
    score: roundScore(score),
    errors: applied,
    ...(cap ? { cap } : {}),
  };
}

/** Sums part grades; the total is clamped to [0, points]. */
export function gradeExercise(points: number, parts: PartGrade[]): ExerciseGrade {
  const sum = parts.reduce((s, p) => s + p.score, 0);
  return { points, score: roundScore(Math.min(points, Math.max(0, sum))), parts };
}

/** Grades a part from a detector's output (automatic correction, PRD F4 mode A). */
export function gradeDetection(
  part: ResolvedPart,
  detection: Detection,
  options: Omit<GradeOptions, 'wrong'> = {},
): PartGrade {
  return gradePart(part, detection.errors, { ...options, wrong: detection.wrong });
}
