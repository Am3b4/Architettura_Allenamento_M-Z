import { describe, expect, it } from 'vitest';
import { RUBRICS } from '../../content/rubric';
import { correctExercise } from '../engine/correct';
import type { Answers, Difficulty, Exercise } from '../engine/exercise';
import { invertBits, rippleCarryAdd } from '../engine/numbers';
import { ARITH_GENERATORS } from './arith';
import { validateExercise } from './validate';

const [adder, comparator] = ARITH_GENERATORS as [
  (typeof ARITH_GENERATORS)[0],
  (typeof ARITH_GENERATORS)[0],
];
const all = (ex: Exercise): Answers => Object.assign({}, ...ex.parts.map((p) => p.expected ?? {}));
const errs = (ex: Exercise, a: Answers, part: number) =>
  correctExercise(RUBRICS.ARIT, ex, a).corrections[ex.parts[part]!.id]!.errors.map(
    (e) => `${e.itemId}×${e.count ?? 1}`,
  );
const bitsOf = (ex: Exercise, name: 'A' | 'B') =>
  new RegExp(`${name} = \`([01]+)\``).exec(ex.statement)![1]!;

describe('generatori ARIT', () => {
  it.each([1, 2, 3] as Difficulty[])('difficoltà %i: 30 seed validi e deterministici', (d) => {
    for (const g of ARITH_GENERATORS)
      for (let seed = 1; seed <= 30; seed++) {
        const ex = g.generate(seed, d);
        expect(validateExercise(ex, RUBRICS.ARIT)).toEqual([]);
        expect(g.generate(seed, d)).toEqual(ex);
        expect(ex.examType).toBeNull();
      }
  });

  it('sommatore: la somma attesa è A ± B modulo 2ⁿ', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const ex = adder.generate(seed, 2);
      const A = bitsOf(ex, 'A');
      const B = bitsOf(ex, 'B');
      const n = A.length;
      const sub = ex.statement.includes('A − B');
      const want = (parseInt(A, 2) + (sub ? -parseInt(B, 2) : parseInt(B, 2)) + 2 ** n) % 2 ** n;
      expect(parseInt(all(ex).S!, 2)).toBe(want);
    }
  });

  it('sommatore: errori tipici riconosciuti', () => {
    const ex = adder.generate(7, 3); // sottrazione a 8 bit
    const A = bitsOf(ex, 'A');
    const Bop = invertBits(bitsOf(ex, 'B'));
    const a = all(ex);
    const noCin = rippleCarryAdd(A, Bop, 0);
    expect(errs(ex, { ...a, S: noCin.sum }, 1)).toEqual(['arit.sub.cin×1']);
    const r = rippleCarryAdd(A, Bop, 1);
    if (r.carriesIn !== r.carriesOut)
      expect(errs(ex, { ...a, C: r.carriesIn }, 0)).toEqual(['arit.carry.shift×1']);
    const flip = (s: string, i: number) =>
      s.slice(0, i) + (s[i] === '0' ? '1' : '0') + s.slice(i + 1);
    const twoWrong = flip(flip(a.S!, 0), 3);
    if (twoWrong !== noCin.sum) expect(errs(ex, { ...a, S: twoWrong }, 1)).toEqual(['arit.sum×2']);
  });

  it('comparatore: confronto dai bit bassi e XOR riconosciuti', () => {
    const ex = comparator.generate(3, 1); // 2 bit, G ed E
    const a = all(ex);
    expect(errs(ex, { ...a, G: "a0 b0' + xnor(a0, b0) a1 b1'" }, 0)).toEqual(['arit.cmp.order×1']);
    expect(errs(ex, { ...a, E: 'xor(a1, b1) xor(a0, b0)' }, 0)).toEqual(['arit.cmp.xor×1']);
    expect(errs(ex, { ...a, G: "a1 b1' + a0 b0'" }, 0)).toEqual([]); // sbagliato, non tipico
    expect(
      correctExercise(RUBRICS.ARIT, ex, { ...a, G: "a1 b1' + a0 b0'" }).total.score,
    ).toBeLessThan(ex.points);
  });
});
