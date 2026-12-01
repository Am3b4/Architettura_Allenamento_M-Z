import { describe, expect, it } from 'vitest';
import { RUBRICS } from '../../content/rubric';
import { correctExercise } from '../engine/correct';
import type { Answers, Difficulty, Exercise } from '../engine/exercise';
import { registerStep, universalStep } from '../engine/registers';
import { REGISTER_GENERATORS } from './registers';
import { validateExercise } from './validate';

const [shift, inter] = REGISTER_GENERATORS as [
  (typeof REGISTER_GENERATORS)[0],
  (typeof REGISTER_GENERATORS)[0],
];
const all = (ex: Exercise): Answers => Object.assign({}, ...ex.parts.map((p) => p.expected ?? {}));
const errs = (rubric: 'REG' | 'BUS', ex: Exercise, a: Answers, part: number) =>
  correctExercise(RUBRICS[rubric], ex, a).corrections[ex.parts[part]!.id]!.errors.map(
    (e) => e.itemId,
  );
const rubricOf = (g: (typeof REGISTER_GENERATORS)[0]) => RUBRICS[g.rubricId as 'REG' | 'BUS'];

describe('generatori registri e interconnessione', () => {
  it.each([1, 2, 3] as Difficulty[])('difficoltà %i: 30 seed validi e deterministici', (d) => {
    for (const g of REGISTER_GENERATORS)
      for (let seed = 1; seed <= 30; seed++) {
        const ex = g.generate(seed, d);
        expect(validateExercise(ex, rubricOf(g))).toEqual([]);
        expect(g.generate(seed, d)).toEqual(ex);
        expect(ex.examType).toBeNull();
        expect(ex.id).toBe(`gen:${g.id}:${d}:${seed}`);
      }
  });

  it('registri: ogni errore tipico dà il proprio item', () => {
    const seen = new Set<string>();
    for (const d of [1, 2, 3] as Difficulty[])
      for (let seed = 1; seed <= 40; seed++) {
        const ex = shift.generate(seed, d);
        const a = all(ex);
        const check = ex.parts[0]!.check;
        if (check?.kind !== 'registerChain') throw new Error('registerChain expected');
        for (const it of check.ops)
          for (const t of it.typical ?? []) {
            expect(t.value).not.toBe(it.value);
            expect(errs('REG', ex, { ...a, [it.field]: t.value }, 0)).toEqual([t.itemId]);
            seen.add(t.itemId);
          }
      }
    for (const id of ['reg.dir', 'reg.rot', 'reg.serial', 'reg.arith', 'reg.code'])
      expect(seen).toContain(id);
  });

  it('registri: bit sbagliati contati per occorrenza e errore propagato non ripenalizzato', () => {
    const ex = shift.generate(5, 1);
    const a = all(ex);
    const flip = (s: string) => [...s].map((c) => (c === '0' ? '1' : '0')).join('');
    const check = ex.parts[0]!.check;
    if (check?.kind !== 'registerChain') throw new Error('registerChain expected');
    const it = check.ops[0]!;
    const wrong = flip(it.value); // complement: never a typical answer here
    if (!it.typical?.some((t) => t.value === wrong)) {
      expect(
        correctExercise(RUBRICS.REG, ex, { ...a, S1: wrong }).corrections['a']!.errors[0],
      ).toMatchObject({
        itemId: 'reg.bit',
        count: it.value.length,
      });
    }

    // Errore al clock 1 propagato coerentemente ai clock successivi
    let found = false;
    for (let seed = 1; seed <= 30 && !found; seed++) {
      const exProp = shift.generate(seed, 2);
      const propCheck = exProp.parts[0]!.check;
      if (propCheck?.kind !== 'registerChain') continue;
      const baseAns = all(exProp);
      const wrong1 = flip(propCheck.ops[0]!.value);
      const propAns: Answers = { ...baseAns, S1: wrong1 };
      let prev = wrong1;
      let anyDiffLater = false;
      for (let k = 1; k < propCheck.ops.length; k++) {
        const spec = propCheck.ops[k]!;
        const next = spec.universal
          ? universalStep(prev, spec.universal.code, spec.universal).next
          : registerStep(prev, spec.op).next;
        propAns[spec.field] = next;
        if (next !== spec.value) anyDiffLater = true;
        prev = next;
      }
      if (!anyDiffLater) continue;
      const corr = correctExercise(RUBRICS.REG, exProp, propAns).corrections['a']!;
      expect(corr.errors).toEqual([{ itemId: 'reg.bit', count: wrong1.length }]);
      expect(corr.notes.some((n) => n.includes('errore propagato'))).toBe(true);
      found = true;
    }
    expect(found).toBe(true);
  });

  it('interconnessione: errori tipici e punteggio pieno', () => {
    const seen = new Set<string>();
    for (const d of [1, 2, 3] as Difficulty[])
      for (let seed = 1; seed <= 40; seed++) {
        const ex = inter.generate(seed, d);
        const a = all(ex);
        expect(correctExercise(RUBRICS.BUS, ex, a).total.score).toBe(ex.points);
        ex.parts.forEach((p, pi) => {
          if (p.check?.kind !== 'values') throw new Error('values expected');
          for (const it of p.check.items)
            for (const t of it.typical ?? []) {
              expect(errs('BUS', ex, { ...a, [it.field]: t.value }, pi)).toEqual([t.itemId]);
              seen.add(t.itemId);
            }
        });
      }
    expect(seen).toContain('bus.sel.swap');
    expect(seen).toContain('bus.order');
  });

  it('interconnessione: gli altri errori sono bus.sel / bus.load / bus.reg', () => {
    const ex = inter.generate(3, 2);
    const a = all(ex);
    const flip = (s: string) => [...s].map((c) => (c === '0' ? '1' : '0')).join('');
    const field = ex.parts[0]!.fields[0]!.id;
    const wrong = flip(a[field]!);
    const check = ex.parts[0]!.check;
    if (check?.kind !== 'values') throw new Error('values expected');
    if (!check.items[0]!.typical?.some((t) => t.value === wrong))
      expect(errs('BUS', ex, { ...a, [field]: wrong }, 0)).toEqual(['bus.sel']);
    const reg = ex.parts[1]!.fields[0]!.id;
    expect(errs('BUS', ex, { ...a, [reg]: flip(a[reg]!) }, 1)).toContain('bus.reg');
  });

  it('mesh (d3): lo scambio simultaneo scambia davvero i contenuti', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const ex = inter.generate(seed, 3);
      const check = ex.parts[1]!.check;
      if (check?.kind !== 'values') throw new Error('values expected');
      expect(check.items.some((i) => i.typical?.some((t) => t.itemId === 'bus.order'))).toBe(true);
    }
  });
});
