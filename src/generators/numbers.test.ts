import { describe, expect, it } from 'vitest';
import { RUBRICS } from '../../content/rubric';
import type { Difficulty } from '../engine/exercise';
import { encodeHalf } from '../engine/ieee754';
import { NUMBER_GENERATORS } from './numbers';
import { parseGeneratedId } from './types';
import { validateExercise } from './validate';

const DIFFS: Difficulty[] = [1, 2, 3];
const SEEDS = Array.from({ length: 60 }, (_, i) => i * 7919 + 3);

describe.each(NUMBER_GENERATORS)('generator $id', (gen) => {
  it.each(DIFFS)('difficulty %i: valid and deterministic', (d) => {
    for (const seed of SEEDS) {
      const ex = gen.generate(seed, d);
      expect(validateExercise(ex, RUBRICS[ex.rubricId as keyof typeof RUBRICS])).toEqual([]);
      expect(gen.generate(seed, d)).toEqual(ex);
      expect(parseGeneratedId(ex.id)).toEqual({ gen: gen.id, difficulty: d, seed });
      expect(ex.rubricId).toBe(gen.rubricId);
      expect(ex.points).toBe(gen.points);
    }
  });
});

const byId = (id: string) => NUMBER_GENERATORS.find((g) => g.id === id)!;

describe('ieee-half', () => {
  it('difficulty 1 is exact, difficulty 3 always needs rounding somewhere', () => {
    for (const seed of SEEDS) {
      const c1 = byId('ieee-half').generate(seed, 1).parts[0]!.check;
      if (c1?.kind !== 'halfEncode') throw new Error('check');
      for (const it of c1.items) expect(encodeHalf(it.value).inexact).toBe(false);
      const c3 = byId('ieee-half').generate(seed, 3).parts[0]!.check;
      if (c3?.kind !== 'halfEncode') throw new Error('check');
      expect(c3.items.some((it) => encodeHalf(it.value).inexact)).toBe(true);
    }
  });
  it('has a decoding part only from difficulty 2', () => {
    expect(
      byId('ieee-half')
        .generate(1, 1)
        .parts.map((p) => p.id),
    ).toEqual(['a', 'c']);
    expect(
      byId('ieee-half')
        .generate(1, 2)
        .parts.map((p) => p.id),
    ).toEqual(['a', 'b', 'c']);
  });
});

describe('ca2', () => {
  it('produces overflow and out-of-range Y often at difficulty 3', () => {
    let ovf = 0;
    let out = 0;
    for (const seed of SEEDS) {
      const ex = byId('ca2').generate(seed, 3);
      const o = ex.parts[3]!.expected!;
      if (o.Os === 'yes' || o.Od === 'yes') ovf++;
      if (ex.parts[1]!.expected!.Yo === 'yes') out++;
    }
    expect(ovf).toBeGreaterThan(20);
    expect(out).toBeGreaterThan(8);
  });
});
