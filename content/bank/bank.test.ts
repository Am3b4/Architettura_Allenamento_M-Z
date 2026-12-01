import { describe, expect, it } from 'vitest';
import { validateExercise } from '../../src/generators/validate';
import { RUBRICS } from '../rubric';
import { BANK, E2_BANK } from './index';
import { BANK_ENTRIES } from './lazy';

describe('banca E2', () => {
  it('ha 10 esercizi con id unici nel formato bank:e2-NN', () => {
    expect(E2_BANK).toHaveLength(10);
    const ids = E2_BANK.map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
    ids.forEach((id) => expect(id).toMatch(/^bank:e2-\d{2}$/));
    for (const id of ids) expect(BANK.map((e) => e.id)).toContain(id);
    const all = BANK.map((e) => e.id);
    expect(new Set(all).size).toBe(all.length);
  });

  it.each(E2_BANK.map((e) => [e.id, e] as const))('%s è valido', (_id, ex) => {
    expect(validateExercise(ex, RUBRICS.E2)).toEqual([]);
    expect(ex.originality).toBe('ok');
    expect(ex.inspiredBy).toBeTruthy();
    expect(ex.points).toBeGreaterThanOrEqual(4);
    expect(ex.points).toBeLessThanOrEqual(6);
  });

  it('distribuzione di difficoltà 3/4/3', () => {
    const n = (d: number) => E2_BANK.filter((e) => e.difficulty === d).length;
    expect([n(1), n(2), n(3)]).toEqual([3, 4, 3]);
  });

  it("almeno 5 esercizi con don't care e almeno 4 con 2 uscite", () => {
    const withDc = E2_BANK.filter((e) => /don't care/.test(e.statement));
    expect(withDc.length).toBeGreaterThanOrEqual(5);
    const two = E2_BANK.filter((e) => {
      const f = e.parts[0]!.fields[0]!;
      return f.kind === 'truthTable' && f.outputs.length === 2;
    });
    expect(two.length).toBeGreaterThanOrEqual(4);
  });

  it('i metadati lazy della banca coincidono con gli esercizi costruiti', () => {
    expect(BANK_ENTRIES.length).toBe(BANK.length);
    for (const entry of BANK_ENTRIES) {
      const ex = entry.get();
      expect(entry.title).toBe(ex.title);
      expect(entry.examType).toBe(ex.examType);
      expect(entry.rubricId).toBe(ex.rubricId);
      expect(entry.difficulty).toBe(ex.difficulty);
      expect(entry.points).toBe(ex.points);
      expect(entry.topics).toEqual(ex.topics);
    }
  });
});
