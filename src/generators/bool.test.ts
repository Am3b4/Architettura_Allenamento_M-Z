import { describe, expect, it } from 'vitest';
import { RUBRICS } from '../../content/rubric';
import { cost, parseBool, truthTable } from '../engine/bool';
import { correctExercise } from '../engine/correct';
import { minimizePos, minimizeSop } from '../engine/minimize';
import type { BoolExpr } from '../engine/types';
import type { Difficulty } from '../engine/exercise';
import { BOOL_GENERATORS } from './bool';
import { buildSynthesis } from './synthesis';
import { validateExercise } from './validate';

const DIFFS: Difficulty[] = [1, 2, 3];
const SEEDS = Array.from({ length: 40 }, (_, i) => i * 7919 + 1);

describe.each(BOOL_GENERATORS)('generator $id', (gen) => {
  it.each(DIFFS)('difficulty %i: valid exercises for 40 seeds', (d) => {
    for (const seed of SEEDS) {
      const ex = gen.generate(seed, d);
      expect(ex.id).toBe(`gen:${gen.id}:${d}:${seed}`);
      expect(ex.examType).toBe(gen.examType);
      expect(validateExercise(ex, RUBRICS[ex.rubricId as keyof typeof RUBRICS])).toEqual([]);
      for (const p of ex.parts) {
        expect(p.topics.length).toBeGreaterThan(0);
        if (p.grading !== 'self') expect(p.expected).toBeDefined();
      }
    }
  });

  it('is deterministic', () => {
    for (const d of DIFFS)
      for (const seed of [1, 42, 123456])
        expect(JSON.stringify(gen.generate(seed, d))).toBe(JSON.stringify(gen.generate(seed, d)));
  });
});

describe('bool-e6 expressions', () => {
  it('are not constant and not already minimal', () => {
    const gen = BOOL_GENERATORS.find((g) => g.id === 'bool-e6')!;
    for (const d of DIFFS)
      for (const seed of SEEDS) {
        const ex = gen.generate(seed, d);
        const m = /`b:([^`]+)`/.exec(ex.statement);
        expect(m).not.toBeNull();
        const p = parseBool(m![1]!);
        expect(p.ok).toBe(true);
        if (!p.ok) continue;
        const vars = d === 1 ? ['a', 'b', 'c'] : ['a', 'b', 'c', 'd'];
        const t = truthTable(p.value, vars);
        const ones = t.values.filter((v) => v === 1).length;
        expect(ones).toBeGreaterThan(0);
        expect(ones).toBeLessThan(t.values.length);
        const f = { vars, on: t.values.flatMap((v, i) => (v === 1 ? [i] : [])), dc: [] };
        const best = Math.min(minimizeSop(f).cost.literals, minimizePos(f).cost.literals);
        expect(cost(p.value).literals).toBeGreaterThan(best);
      }
  });
});

describe('buildSynthesis', () => {
  // f = 1 when abc is a multiple of 3 (0, 3, 6); g = a XOR c, row 7 is a don't care.
  const ex = buildSynthesis({
    id: 'bank:test-synth',
    title: 'Test',
    statement: 'Specifica di prova.',
    difficulty: 2,
    points: 4,
    inputs: ['a', 'b', 'c'],
    outputs: ['f', 'g'],
    fn: (row) => [
      row === 7 ? '-' : row % 3 === 0 ? 1 : 0,
      row === 7 ? '-' : ((((row >> 2) & 1) ^ (row & 1)) as 0 | 1),
    ],
  });

  it('has the expected truth table', () => {
    const tt = ex.parts[0]!;
    expect(tt.expected).toEqual({ 'T.f': '1001001-', 'T.g': '0101101-' });
    const g = parseBool("ac' + a'c");
    expect(g.ok).toBe(true);
    if (g.ok) {
      const t = truthTable(g.value, ['a', 'b', 'c']);
      expect(t.values.map(String).join('').slice(0, 7)).toBe(tt.expected!['T.g']!.slice(0, 7));
    }
  });

  it('is valid and has the default parts', () => {
    expect(ex.parts.map((p) => p.id)).toEqual(['tavola', 'sop', 'pos']);
    expect(ex.rubricId).toBe('E2');
    expect(validateExercise(ex, RUBRICS.E2)).toEqual([]);
  });

  it('supports a single form', () => {
    const only = buildSynthesis({
      id: 'bank:test-sop',
      title: 'T',
      statement: 'x',
      difficulty: 1,
      points: 4,
      inputs: ['a', 'b'],
      outputs: ['f'],
      forms: ['sop'],
      fn: (row) => [row === 3 ? 1 : 0],
    });
    expect(only.parts.map((p) => p.id)).toEqual(['tavola', 'sop']);
    expect(validateExercise(only, RUBRICS.E2)).toEqual([]);
  });
});

describe('text and expression style', () => {
  const dupInAnd = (e: BoolExpr): boolean => {
    if (e.kind === 'var' || e.kind === 'const') return false;
    if (e.kind === 'not') return dupInAnd(e.arg);
    if (e.kind === 'and') {
      const names: string[] = [];
      const walk = (x: BoolExpr) => {
        if (x.kind === 'var') names.push(x.name);
        else if (x.kind === 'not') walk(x.arg);
        else if (x.kind !== 'const') x.args.forEach(walk);
      };
      walk(e);
      if (new Set(names).size !== names.length) return true;
    }
    return e.args.some(dupInAnd);
  };
  it('has no repeated variable inside a product', () => {
    for (const id of ['bool-e6', 'comb-analysis']) {
      const gen = BOOL_GENERATORS.find((g) => g.id === id)!;
      for (const d of DIFFS)
        for (const seed of SEEDS) {
          const ex = gen.generate(seed, d);
          const m = /`b:([^`]+)`/.exec(ex.statement)!;
          const p = parseBool(m[1]!);
          expect(p.ok).toBe(true);
          if (p.ok) expect(dupInAnd(p.value)).toBe(false);
        }
    }
  });
  it('inline b: code always starts with b:', () => {
    for (const gen of BOOL_GENERATORS)
      for (const d of DIFFS)
        for (const seed of SEEDS.slice(0, 15)) {
          const ex = gen.generate(seed, d);
          const texts = [ex.statement, ...ex.parts.map((p) => p.prompt)];
          for (const text of texts)
            for (const m of text.matchAll(/`([^`]*)`/g))
              if (m[1]!.includes('b:')) expect(m[1]!.startsWith('b:')).toBe(true);
        }
  });

  it('bool-e6 simp: passaggi opzionali vuoti validi, passaggio errato diagnosticato', () => {
    const gen = BOOL_GENERATORS.find((g) => g.id === 'bool-e6')!;
    const ex = Array.from({ length: 50 }, (_, s) => gen.generate(s + 1, 2)).find(
      (e) => e.parts[0]?.check?.kind === 'simplified' && e.parts[0].check.stepsField,
    )!;
    expect(ex).toBeDefined();
    const part = ex.parts[0]!;
    const baseAnswers = Object.assign({}, ...ex.parts.map((p) => p.expected ?? {}));

    const okRes = correctExercise(RUBRICS.E6, ex, { ...baseAnswers });
    expect(okRes.total.score).toBe(ex.points);
    expect(okRes.corrections[part.id]!.correct).toBe(true);

    const badStepRes = correctExercise(RUBRICS.E6, ex, {
      ...baseAnswers,
      'simp_steps.n': '1',
      'simp_steps.0.expr': '0',
      'simp_steps.0.rule': 'De Morgan',
    });
    expect(badStepRes.total.score).toBe(ex.points);
    expect(badStepRes.corrections[part.id]!.notes.some((n) => n.includes('Passaggio 1'))).toBe(
      true,
    );
  });
});
