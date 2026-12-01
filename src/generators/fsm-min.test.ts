import { describe, expect, it } from 'vitest';
import { RUBRICS } from '../../content/rubric';
import { fsmToAnswers } from '../engine/answers';
import { correctExercise } from '../engine/correct';
import type { Answers, Difficulty } from '../engine/exercise';
import { fsmEquivalent } from '../engine/fsm';
import { minimizeFsm } from '../engine/fsm-min';
import type { Fsm } from '../engine/types';
import { FSM_MIN_GENERATORS } from './fsm-min';
import { validateExercise } from './validate';

const gen = FSM_MIN_GENERATORS[0]!;
const all = (ex: ReturnType<typeof gen.generate>): Answers =>
  Object.assign({}, ...ex.parts.map((p) => p.expected ?? {}));
const errs = (ex: ReturnType<typeof gen.generate>, a: Answers, part: number) =>
  correctExercise(RUBRICS.FSMMIN, ex, a).corrections[ex.parts[part]!.id]!.errors.map(
    (e) => `${e.itemId}×${e.count ?? 1}`,
  );

describe('generatore fsm-min (UAC-ENG-14)', () => {
  it.each([1, 2, 3] as Difficulty[])(
    'difficoltà %i: 25 seed validi, deterministici, ridondanti',
    (d) => {
      for (let seed = 1; seed <= 25; seed++) {
        const ex = gen.generate(seed, d);
        expect(validateExercise(ex, RUBRICS.FSMMIN)).toEqual([]);
        expect(gen.generate(seed, d)).toEqual(ex);
        const check = ex.parts[0]!.check!;
        if (check.kind !== 'fsmMinimize') throw new Error('check');
        const fsm: Fsm = check.fsm;
        const m = minimizeFsm(fsm);
        expect(m.classes.length).toBeLessThan(fsm.states.length);
        expect(m.unreachable).toEqual([]);
        // l'automa minimo atteso è equivalente e ha il numero di stati dichiarato
        expect(fsmEquivalent(fsm, m.minimal).equivalent).toBe(true);
        expect(m.minimal.states).toHaveLength(Number(all(ex).N));
      }
    },
  );

  it('errori: cella sbagliata, numero di stati, automa non minimo', () => {
    const ex = gen.generate(5, 2);
    const a = all(ex);
    const key = Object.keys(a).find((k) => k.startsWith('T.'))!;
    expect(errs(ex, { ...a, [key]: a[key] === 'x' ? '=' : 'x' }, 0)).toEqual(['fmin.cell×1']);
    expect(errs(ex, { ...a, N: String(Number(a.N) + 1) }, 0)).toEqual(['fmin.count×1']);
    const check = ex.parts[1]!.check!;
    if (check.kind !== 'automaton') throw new Error('check');
    const original = fsmToAnswers('MIN', check.fsm);
    expect(errs(ex, { ...a, ...original }, 1)).toEqual(['fmin.aut.states×1']);
  });
});
