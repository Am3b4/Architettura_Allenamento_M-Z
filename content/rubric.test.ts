import { describe, expect, it } from 'vitest';
import { RUBRICS } from './rubric';
import { gradeDetection, resolveRubric } from '../src/engine/grading';
import { detectHalfEncoding } from '../src/engine/detect-numbers';
import numbersSrc from '../src/engine/detect-numbers.ts?raw';
import boolSrc from '../src/engine/detect-bool.ts?raw';

describe('rubric (PRD §7)', () => {
  const all = Object.values(RUBRICS);

  it('part weights add up to the exercise total', () => {
    for (const r of all) {
      const sum = r.parts.reduce((s, p) => s + p.weight, 0);
      expect(sum, r.id).toBeCloseTo(r.unit === 'percent' ? 100 : r.points, 9);
    }
  });

  it('item ids are unique across all rubrics and penalties are within the part weight', () => {
    const seen = new Set<string>();
    for (const r of all) {
      for (const p of r.parts) {
        for (const item of p.items) {
          expect(seen.has(item.id), item.id).toBe(false);
          seen.add(item.id);
          expect(item.penalty).toBeGreaterThan(0);
          expect(item.penalty).toBeLessThanOrEqual(p.weight);
          expect(item.theory).toMatch(/^[a-z0-9]+(\.[a-z0-9]+)*$/);
        }
      }
    }
  });

  it('resolves E2 percentages to exercise points', () => {
    const parts = resolveRubric(RUBRICS.E2, 6);
    expect(parts.map((p) => p.max)).toEqual([2.1, 1.5, 1.5, 0.9]);
    expect(parts[0]!.items[0]!.max).toBe(1.5);
  });
});

describe('rubric × detectors', () => {
  it('E5: −21.76 truncated costs 0.25 of the encoding part (UAC-ENG-5)', () => {
    const part = resolveRubric(RUBRICS.E5).find((p) => p.id === 'codifica')!;
    expect(gradeDetection(part, detectHalfEncoding(-21.76, { hex: 0xcd70 })).score).toBe(0.75);
  });

  it('every item id emitted by the detectors exists in the rubric', () => {
    const known = new Set(
      Object.values(RUBRICS).flatMap((r) => r.parts.flatMap((p) => p.items.map((i) => i.id))),
    );
    const src = numbersSrc + '\n' + boolSrc;
    const literal = [...src.matchAll(/'((?:e\d|ca2)\.[a-z0-9]+\.[a-z0-9]+)'/g)].map((m) => m[1]!);
    expect(literal.length).toBeGreaterThan(20);
    const templated = ['nand', 'nor'].flatMap((op) =>
      ['notequiv', 'gates', 'not', 'notmin'].map((k) => `e6.${op}.${k}`),
    );
    const prefixed = ['e2.sop.notequiv', 'e4.min.notequiv'];
    for (const id of [...literal, ...templated, ...prefixed]) expect(known.has(id), id).toBe(true);
  });
});
