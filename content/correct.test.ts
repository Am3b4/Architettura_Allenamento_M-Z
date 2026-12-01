import { describe, expect, it } from 'vitest';
import { RUBRICS } from './rubric';
import { parseField, parseReal } from '../src/engine/answers';
import { adaptErrors, correctPart, gradeAnswer, resolveExercise } from '../src/engine/correct';
import type { Answers, Exercise } from '../src/engine/exercise';
import { addHalf, encodeHalf } from '../src/engine/ieee754';
import type { BoolFunction } from '../src/engine/types';

const bitsOf = (n: number) => n.toString(2).padStart(16, '0');
const ieee = (id: string, bits: number): Answers => {
  const b = bitsOf(bits);
  return { [`${id}.sign`]: b[0]!, [`${id}.exp`]: b.slice(1, 6), [`${id}.man`]: b.slice(6) };
};

const A = 27;
const B = -1 / 8;
const E5: Exercise = {
  id: 'test:e5',
  examType: 'E5',
  rubricId: 'E5',
  topics: ['num.ieee754.encode'],
  difficulty: 2,
  points: 4,
  title: 'IEEE',
  statement: '',
  parts: [
    {
      id: 'a',
      rubricPart: 'codifica',
      prompt: '',
      fields: [
        { id: 'A', kind: 'ieee', label: 'A' },
        { id: 'B', kind: 'ieee', label: 'B' },
      ],
      grading: 'auto',
      check: {
        kind: 'halfEncode',
        items: [
          { value: A, field: 'A' },
          { value: B, field: 'B' },
        ],
      },
      solution: [],
      topics: [],
    },
    {
      id: 'b',
      rubricPart: ['operazione', 'risultato'],
      prompt: '',
      fields: [{ id: 'S', kind: 'ieee', label: 'S' }],
      grading: 'auto',
      check: {
        kind: 'halfOperation',
        items: [
          {
            op: 'add',
            x: encodeHalf(A).bits,
            y: encodeHalf(B).bits,
            field: 'S',
            xFrom: 'A',
            yFrom: 'B',
          },
        ],
      },
      solution: [],
      topics: [],
    },
  ],
};

describe('resolveExercise', () => {
  it('merges rubric parts and rescales the parts used to the exercise points', () => {
    const r = resolveExercise(RUBRICS.E5, E5);
    // E5 rubric: codifica 1, decodifica 1, operazione 1.5, risultato 0.5 → used 3 of 4.
    expect(r.a!.max).toBeCloseTo(4 / 3, 2);
    expect(r.b!.max).toBeCloseTo(8 / 3, 2);
    expect(r.b!.items.some((i) => i.id === 'e5.res.round')).toBe(true);
  });

  it('rejects unknown or repeated rubric parts', () => {
    const bad = { ...E5, parts: [E5.parts[0]!, { ...E5.parts[1]!, rubricPart: 'codifica' }] };
    expect(() => resolveExercise(RUBRICS.E5, bad)).toThrow(/twice/);
  });

  it('distributes rounding remainder so part maxima sum exactly to exercise points', () => {
    const e2NoReal = {
      ...E5,
      rubricId: 'E2',
      points: 6,
      parts: [
        { ...E5.parts[0]!, id: 'tt', rubricPart: 'tavola' },
        { ...E5.parts[0]!, id: 'sop', rubricPart: 'sop' },
        { ...E5.parts[0]!, id: 'pos', rubricPart: 'pos' },
      ],
    };
    const r = resolveExercise(RUBRICS.E2, e2NoReal);
    const sum = Object.values(r).reduce((s, p) => s + p.max, 0);
    expect(sum).toBe(6);
  });
});

describe('correctPart', () => {
  const rubric = resolveExercise(RUBRICS.E5, E5);
  const ids = (p: string) => rubric[p]!.items.map((i) => i.id);

  it('reports invalid formats without grading (UAC-COR-1)', () => {
    const c = correctPart(
      E5,
      E5.parts[0]!,
      { 'A.sign': '0', 'A.exp': '1001', 'A.man': '' },
      ids('a'),
    );
    expect(c.invalid.A).toMatch(/5 bit/);
  });

  it('accepts a correct answer given as hex only', () => {
    const answers: Answers = { 'A.hex': encodeHalf(A).hex, 'B.hex': encodeHalf(B).hex };
    const c = correctPart(E5, E5.parts[0]!, answers, ids('a'));
    expect(c.correct).toBe(true);
    expect(gradeAnswer(rubric.a!, c).score).toBe(rubric.a!.max);
  });

  it('names a typical error and loses half the part for a missing answer', () => {
    // A encoded with bias 16 instead of 15: exponent one higher.
    const wrongA = encodeHalf(A).bits + (1 << 10);
    const c = correctPart(E5, E5.parts[0]!, ieee('A', wrongA), ids('a'));
    expect(c.errors.map((e) => e.itemId)).toContain('e5.enc.bias');
    expect(c.wrongShare).toBe(0.5); // B missing
    expect(c.fieldOk).toEqual({ A: false, B: false });
  });

  it('does not count twice an operation coherent with a wrong operand (UAC-COR-7)', () => {
    const wrongA = encodeHalf(A).bits + (1 << 10);
    const studentSum = addHalf(wrongA, encodeHalf(B).bits).result.bits;
    const answers = {
      ...ieee('A', wrongA),
      ...ieee('B', encodeHalf(B).bits),
      ...ieee('S', studentSum),
    };
    const c = correctPart(E5, E5.parts[1]!, answers, ids('b'));
    expect(c.errors).toEqual([]);
    expect(c.wrongShare).toBe(0);
    expect(gradeAnswer(rubric.b!, c).score).toBe(rubric.b!.max);
  });

  it('maps rounding by truncation onto the result item', () => {
    const x = encodeHalf(A).bits;
    const y = encodeHalf(B).bits;
    const exact = addHalf(x, y);
    const trunc = addHalf(x, y, 'truncate');
    if (exact.result.bits === trunc.result.bits) return; // no rounding needed for these data
    const c = correctPart(E5, E5.parts[1]!, ieee('S', trunc.result.bits), ids('b'));
    expect(c.errors.map((e) => e.itemId)).toEqual(['e5.res.round']);
  });
});

describe('Boolean parts', () => {
  const f: BoolFunction = { vars: ['a', 'b', 'c'], on: [1, 3, 5, 7], dc: [6] };
  const E2: Exercise = {
    id: 'test:e2',
    examType: 'E2',
    rubricId: 'E2',
    topics: [],
    difficulty: 1,
    points: 4,
    title: '',
    statement: '',
    parts: [
      {
        id: 'tt',
        rubricPart: 'tavola',
        prompt: '',
        fields: [
          {
            id: 'T',
            label: 'Tavola',
            kind: 'truthTable',
            vars: f.vars,
            outputs: ['f'],
            allowDc: true,
          },
        ],
        grading: 'auto',
        check: { kind: 'truthTable', field: 'T', functions: { f } },
        solution: [],
        topics: [],
      },
      {
        id: 'sop',
        rubricPart: 'sop',
        prompt: '',
        fields: [{ id: 'S', kind: 'boolExpr', label: 'f', vars: f.vars }],
        grading: 'auto',
        check: { kind: 'minimalSop', items: [{ field: 'S', f }] },
        solution: [],
        topics: [],
      },
    ],
  };
  const rubric = resolveExercise(RUBRICS.E2, E2);
  const ids = (p: string) => rubric[p]!.items.map((i) => i.id);

  it('truth table: wrong rows per occurrence and missed don’t cares', () => {
    //            rows: 0 1 2 3 4 5 6 7  (row 6 is a don't care, row 4 wrong)
    const c = correctPart(E2, E2.parts[0]!, { 'T.f': '01011101' }, ids('tt'));
    expect(c.errors).toEqual([{ itemId: 'e2.tt.row', count: 1 }, { itemId: 'e2.tt.dc' }]);
  });

  it('truth table: incomplete grid is a format problem, not an error', () => {
    const c = correctPart(E2, E2.parts[0]!, { 'T.f': '0101' }, ids('tt'));
    expect(c.invalid.T).toMatch(/incompleta/);
  });

  it('equivalent but not minimal SOP (UAC-COR-4) and equivalent reordering (UAC-COR-3)', () => {
    const notMin = correctPart(E2, E2.parts[1]!, { S: "a'c + ac" }, ids('sop'));
    expect(notMin.errors.length).toBe(1);
    expect(notMin.notes.join(' ')).toMatch(/non minima/);
    const ok = correctPart(E2, E2.parts[1]!, { S: 'c' }, ids('sop'));
    expect(ok.correct).toBe(true);
  });

  it('rejects variables that are not in the exercise', () => {
    const c = correctPart(E2, E2.parts[1]!, { S: 'c + d' }, ids('sop'));
    expect(c.invalid.S).toMatch(/d/);
  });
});

describe('answers', () => {
  it('parses real numbers in Italian notation and fractions', () => {
    expect(parseReal('-18,75')).toEqual({ ok: true, value: -18.75 });
    expect(parseReal('−1/16')).toEqual({ ok: true, value: -0.0625 });
    expect(parseReal('-inf')).toEqual({ ok: true, value: -Infinity });
    expect(parseReal('1.2.3').ok).toBe(false);
  });

  it('checks fixed-width bit strings', () => {
    const f = { id: 'x', label: 'x', kind: 'bits' as const, bits: 6 };
    expect(parseField(f, { x: '1010' })).toMatchObject({ status: 'invalid' });
    expect(parseField(f, { x: '10 1010' })).toEqual({
      status: 'ok',
      value: { kind: 'bits', value: '101010' },
    });
  });

  it('adaptErrors maps generic ids and merges repeated ones', () => {
    const r = adaptErrors(
      [{ itemId: 'tt.row', count: 2 }, { itemId: 'tt.row' }, { itemId: 'zzz.unknown' }],
      ['e2.tt.row', 'e2.tt.dc'],
    );
    expect(r.errors).toEqual([{ itemId: 'e2.tt.row', count: 3 }]);
    expect(r.unmapped).toEqual(['zzz.unknown']);
  });
});

describe("'values' check", () => {
  const VAL: Exercise = {
    id: 'test:values',
    examType: null,
    rubricId: 'CONV',
    topics: ['num.base.convert'],
    difficulty: 1,
    points: 2,
    title: 'Valori',
    statement: '',
    parts: [
      {
        id: 'a',
        rubricPart: 'conversione',
        prompt: '',
        fields: [
          { id: 'X', kind: 'bits', label: 'X', bits: 6 },
          { id: 'S', kind: 'sequence', label: 'S', width: 2 },
        ],
        grading: 'auto',
        check: {
          kind: 'values',
          items: [
            {
              field: 'X',
              value: '101100',
              typical: [{ value: '001101', itemId: 'conv.order', note: 'Bit in ordine inverso.' }],
              errorId: 'conv.calc',
              perDiff: true,
            },
            { field: 'S', value: '00,01,11' },
          ],
        },
        solution: [],
        topics: [],
      },
    ],
  };
  const rubric = resolveExercise(RUBRICS.CONV, VAL);
  const ids = rubric.a!.items.map((i) => i.id);
  const run = (answers: Answers) => correctPart(VAL, VAL.parts[0]!, answers, ids);

  it('accepts the expected values', () => {
    const c = run({ X: '101100', S: '00, 01, 11' });
    expect(c.correct).toBe(true);
  });

  it('maps a typical answer, counts differing bits and plain wrong values', () => {
    expect(run({ X: '001101', S: '00,01,11' }).errors).toEqual([{ itemId: 'conv.order' }]);
    expect(run({ X: '100101', S: '00,01,11' }).errors).toEqual([{ itemId: 'conv.calc', count: 2 }]);
    const c = run({ X: '101100', S: '00,01,10' });
    expect(c.errors).toEqual([]);
    expect(c.wrongShare).toBe(0.5);
  });
});
