import { describe, expect, it } from 'vitest';
import {
  gradeExercise,
  gradePart,
  resolveRubric,
  type ExamRubric,
  type ResolvedPart,
} from './grading';

const rubric: ExamRubric = {
  id: 'T',
  title: 'Test',
  unit: 'points',
  points: 4,
  parts: [
    {
      id: 'a',
      label: 'A',
      weight: 1,
      items: [
        { id: 'a.big', label: 'grande', penalty: 0.5, theory: 't' },
        {
          id: 'a.small',
          label: 'piccolo',
          penalty: 0.25,
          perOccurrence: true,
          max: 0.5,
          theory: 't',
        },
      ],
    },
    {
      id: 'b',
      label: 'B',
      weight: 3,
      items: [{ id: 'b.err', label: 'errore', penalty: 0.75, theory: 't' }],
    },
  ],
};

const [A, B] = resolveRubric(rubric) as [ResolvedPart, ResolvedPart];

describe('grading', () => {
  it('scales point rubrics to different exercise points', () => {
    const parts = resolveRubric(rubric, 8);
    expect(parts[0]!.max).toBe(2);
    expect(parts[0]!.items[0]!.penalty).toBe(1);
  });

  it('applies penalties, per-occurrence counts and caps', () => {
    const g = gradePart(A, [{ itemId: 'a.small', count: 5 }]);
    expect(g.errors[0]!.penalty).toBe(0.5); // capped at max 0.5
    expect(g.score).toBe(0.5);
  });

  it('never goes below 0 in a part (UAC-RUB-3)', () => {
    const g = gradePart(A, [
      { itemId: 'a.big' },
      { itemId: 'a.small', count: 2 },
      { itemId: 'a.big' },
    ]);
    expect(g.score).toBe(0);
  });

  it('propagated errors are listed with no penalty (UAC-COR-7)', () => {
    const g = gradePart(B, [{ itemId: 'b.err', propagated: true }]);
    expect(g.score).toBe(3);
    expect(g.errors).toHaveLength(1);
    expect(g.errors[0]!.penalty).toBe(0);
  });

  it('result without steps is capped at 50% (UAC-COR-8)', () => {
    expect(gradePart(B, [], { resultOnly: true })).toMatchObject({ score: 1.5, cap: 'noSteps' });
    expect(
      gradePart(B, [{ itemId: 'b.err' }, { itemId: 'b.err' }], { resultOnly: true }).score,
    ).toBe(1.5);
    expect(
      gradePart(A, [{ itemId: 'a.big' }, { itemId: 'a.small' }], { resultOnly: true }).score,
    ).toBe(0.25);
  });

  it('wrong answer scores 0', () => {
    expect(gradePart(B, [], { wrong: true })).toMatchObject({ score: 0, cap: 'wrong' });
  });

  it('exercise total is clamped to [0, points]', () => {
    const g = gradeExercise(4, [gradePart(A, []), gradePart(B, [{ itemId: 'b.err' }])]);
    expect(g.score).toBe(3.25);
  });

  it('unknown item ids throw', () => {
    expect(() => gradePart(A, [{ itemId: 'nope' }])).toThrow();
  });
});
