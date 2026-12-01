import { describe, expect, it } from 'vitest';
import { fsmEquivalent, simulateFsm } from '../../src/engine/fsm';
import { validateExercise } from '../../src/generators/validate';
import { RUBRICS } from '../rubric';
import { E1_SPECS } from './e1';
import { E1_BANK } from './index';

function sequences(symbols: string[], maxLen: number): string[][] {
  const out: string[][] = [];
  let layer: string[][] = [[]];
  for (let n = 1; n <= maxLen; n++) {
    layer = layer.flatMap((h) => symbols.map((s) => [...h, s]));
    out.push(...layer);
  }
  return out;
}

describe('banca E1', () => {
  it('ha 12 esercizi con id unici nel formato bank:e1-NN', () => {
    expect(E1_BANK).toHaveLength(12);
    const ids = E1_BANK.map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
    ids.forEach((id) => expect(id).toMatch(/^bank:e1-\d{2}$/));
    expect(E1_SPECS.map((s) => s.spec.id)).toEqual(ids);
  });

  it.each(E1_BANK.map((e) => [e.id, e] as const))('%s è valido', (_id, ex) => {
    expect(validateExercise(ex, RUBRICS.E1)).toEqual([]);
    expect(ex.originality).toBe('ok');
    expect(ex.inspiredBy).toBeTruthy();
    expect(ex.points).toBe(7);
    expect(ex.examType).toBe('E1');
  });

  it('distribuzione di difficoltà 3/6/3', () => {
    const n = (d: number) => E1_BANK.filter((e) => e.difficulty === d).length;
    expect([n(1), n(2), n(3)]).toEqual([3, 6, 3]);
  });

  it('almeno 3 ROM, almeno 2 Moore, FF vari', () => {
    const specs = E1_SPECS.map((s) => s.spec);
    expect(specs.filter((s) => s.combinational === 'rom').length).toBeGreaterThanOrEqual(3);
    expect(specs.filter((s) => s.fsm.kind === 'moore').length).toBeGreaterThanOrEqual(2);
    const ff = new Set(specs.flatMap((s) => s.ffTypes));
    expect([...ff].sort()).toEqual(['D', 'JK', 'SR', 'T']);
  });

  describe.each(E1_SPECS.map((s) => [s.spec.id, s] as const))('%s', (_id, { spec, ref }) => {
    const fsm = spec.fsm;
    it("l'automa rispetta la specifica su tutte le sequenze corte", () => {
      expect(fsm.states.length).toBeGreaterThan(1);
      const maxLen = fsm.inputs.length > 2 ? 5 : 7;
      for (const h of sequences(fsm.inputs, maxLen)) {
        const { outputs } = simulateFsm(fsm, fsm.initial!, h);
        if (fsm.kind === 'mealy') {
          expect(outputs).toHaveLength(h.length);
          for (let k = 0; k < h.length; k++)
            expect(outputs[k], `${h.join(',')} @${k}`).toBe(ref(h.slice(0, k + 1)));
        } else {
          expect(outputs).toHaveLength(h.length + 1);
          for (let k = 0; k <= h.length; k++)
            expect(outputs[k], `${h.join(',')} @${k}`).toBe(ref(h.slice(0, k)));
        }
      }
    });

    it('i simboli 1- (10 e 11) si comportano allo stesso modo', () => {
      if (fsm.inputs.length !== 4 || !/x1/.test(spec.inputs[0]!)) return;
      for (const s of fsm.states) {
        expect(fsm.next[s]!['10']).toBe(fsm.next[s]!['11']);
        if (fsm.kind === 'mealy') expect(fsm.output[s]!['10']).toBe(fsm.output[s]!['11']);
      }
    });

    it("l'automa è minimo: ogni coppia di stati è distinguibile", () => {
      for (const s of fsm.states)
        for (const t of fsm.states) {
          if (s >= t) continue;
          const r = fsmEquivalent({ ...fsm, initial: s }, { ...fsm, initial: t });
          expect(r.equivalent, `${s} ≡ ${t}`).toBe(false);
        }
    });

    it('tutti gli stati sono raggiungibili e la codifica è completa', () => {
      const seen = new Set([fsm.initial!]);
      for (const s of seen) for (const t of Object.values(fsm.next[s]!)) seen.add(t);
      expect(seen.size).toBe(fsm.states.length);
      expect(Object.keys(spec.encoding).sort()).toEqual([...fsm.states].sort());
    });
  });
});
