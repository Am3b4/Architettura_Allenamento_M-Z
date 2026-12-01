// Structural checks for an exercise (generated or from the bank), used by the tests:
// unique ids, checks pointing to existing fields, rubric parts resolvable and the model
// answer (`expected`) graded with full marks by the automatic correction.

import { correctExercise, correctPart, gradeAnswer, resolveExercise } from '../engine/correct';
import type { Exercise } from '../engine/exercise';
import { roundScore, type ExamRubric } from '../engine/grading';

function checkFields(check: NonNullable<Exercise['parts'][number]['check']>): string[] {
  switch (check.kind) {
    case 'values':
    case 'convert':
    case 'halfEncode':
    case 'halfDecode':
    case 'minimalSop':
    case 'minimalPos':
    case 'equivalentEach':
      return check.items.map((i) => i.field);
    case 'registerChain':
      return check.ops.map((o) => o.field);
    case 'simplified':
      return [check.field, check.stepsField].filter((x): x is string => !!x);
    case 'halfOperation':
      return check.items.flatMap((i) =>
        [i.field, i.xFrom, i.yFrom].filter((x): x is string => !!x),
      );
    case 'ca2Interpret':
      return [check.unsigned, check.signed].filter((x): x is string => !!x);
    case 'ca2Represent':
      return [check.field, check.outOfRange].filter((x): x is string => !!x);
    case 'ca2Operation':
      return [...check.items.map((i) => i.field), check.bFrom].filter((x): x is string => !!x);
    case 'ca2Overflow':
      return check.items.map((i) => i.field);
    case 'shortestSequence':
      return [check.field, check.initialField].filter((x): x is string => !!x);
    case 'seqTable':
      return [check.field, check.fsmField, check.encodingField];
    case 'seqExcitation':
      return [check.field, check.fsmField, check.encodingField, check.tableField];
    case 'seqEquations':
      return [
        ...check.items.map((i) => i.field),
        check.fsmField,
        check.encodingField,
        check.tableField,
        check.excitationField,
      ];
    case 'fsmMinimize':
      return [check.tableField, check.countField].filter((x): x is string => !!x);
    default:
      return [check.field];
  }
}

/** Returns a list of problems (empty = valid). */
export function validateExercise(ex: Exercise, rubric: ExamRubric): string[] {
  const problems: string[] = [];
  const p = (msg: string) => problems.push(`${ex.id}: ${msg}`);
  if (ex.rubricId !== rubric.id) p(`rubricId ${ex.rubricId} ≠ ${rubric.id}`);
  if (!ex.statement.trim()) p('empty statement');
  if (ex.parts.length === 0) p('no parts');
  const partIds = new Set<string>();
  const fieldIds = new Set<string>();
  for (const part of ex.parts) {
    if (partIds.has(part.id)) p(`duplicate part id ${part.id}`);
    partIds.add(part.id);
    for (const f of part.fields) {
      if (fieldIds.has(f.id)) p(`duplicate field id ${f.id}`);
      fieldIds.add(f.id);
    }
  }
  let resolved: ReturnType<typeof resolveExercise>;
  try {
    resolved = resolveExercise(rubric, ex);
  } catch (e) {
    p((e as Error).message);
    return problems;
  }
  const sumMax = roundScore(Object.values(resolved).reduce((s, x) => s + x.max, 0));
  if (sumMax !== roundScore(ex.points)) {
    p(`sum of part max (${sumMax}) ≠ exercise points (${ex.points})`);
  }
  const answers = Object.assign({}, ...ex.parts.map((x) => x.expected ?? {}));
  for (const part of ex.parts) {
    if (part.solution.length === 0) p(`part ${part.id}: no solution steps`);
    if (part.grading === 'self') continue;
    if (!part.check) {
      p(`part ${part.id}: ${part.grading} without check`);
      continue;
    }
    for (const id of checkFields(part.check))
      if (!fieldIds.has(id)) p(`part ${part.id}: check refers to unknown field ${id}`);
    const items = resolved[part.id]!.items;
    if (part.check.kind === 'values') {
      for (const it of part.check.items) {
        for (const id of [it.errorId, ...(it.typical ?? []).map((t) => t.itemId)])
          if (id && !items.some((i) => i.id === id)) p(`part ${part.id}: unknown item ${id}`);
        for (const t of it.typical ?? [])
          if (t.value === it.value)
            p(`part ${part.id}: typical answer equals expected (${it.field})`);
      }
    }
    for (const id of part.selfItems ?? [])
      if (!items.some((i) => i.id === id)) p(`part ${part.id}: unknown self item ${id}`);
    if (!part.expected) {
      p(`part ${part.id}: no expected answer`);
      continue;
    }
    // The model answer of every part, so that cross-part references see correct data.
    const c = correctPart(
      ex,
      part,
      answers,
      items.map((i) => i.id),
    );
    if (Object.keys(c.invalid).length)
      p(`part ${part.id}: expected invalid ${JSON.stringify(c.invalid)}`);
    const g = gradeAnswer(resolved[part.id]!, c);
    if (!c.correct || g.score !== g.max)
      p(`part ${part.id}: expected answer not graded correct (${c.notes.join(' ')})`);
  }
  if (ex.parts.every((part) => part.grading === 'auto')) {
    const total = correctExercise(rubric, ex, answers).total;
    if (total.score !== roundScore(ex.points)) {
      p(`expected total score ${total.score} ≠ exercise points (${ex.points})`);
    }
  }
  return problems;
}
