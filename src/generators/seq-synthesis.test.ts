import { describe, expect, it } from 'vitest';
import { RUBRICS } from '../../content/rubric';
import { equivalent } from '../engine/bool';
import { validateNetlist } from '../engine/circuit';
import type { MealyFsm, MooreFsm } from '../engine/types';
import { layoutNetlist } from '../figures/netlist';
import { buildSeqSynthesis, synthesizeSequential, type SeqSynthesisSpec } from './seq-synthesis';
import { validateExercise } from './validate';

// Riconoscitore di 110 (con sovrapposizioni) su un ingresso x: Mealy, 3 stati.
const r110: MealyFsm = {
  kind: 'mealy',
  states: ['A', 'B', 'C'],
  inputs: ['0', '1'],
  initial: 'A',
  next: { A: { '0': 'A', '1': 'B' }, B: { '0': 'A', '1': 'C' }, C: { '0': 'A', '1': 'C' } },
  output: { A: { '0': '0', '1': '0' }, B: { '0': '0', '1': '0' }, C: { '0': '1', '1': '0' } },
};

const base: SeqSynthesisSpec = {
  id: 'test:e1',
  title: 'Riconoscitore',
  statement: 'Riconosci 110.',
  difficulty: 2,
  points: 7,
  inputs: ['x'],
  outputs: ['z'],
  fsm: r110,
  encoding: { A: '00', B: '01', C: '10' },
  ffTypes: ['JK', 'T'],
  combinational: 'gates',
};

describe('sintesi sequenziale (builder E1)', () => {
  it('circuito a porte valido, disegnabile e verificato', () => {
    const r = synthesizeSequential(base);
    expect(validateNetlist(r.netlist)).toEqual([]);
    layoutNetlist(r.netlist);
    expect(Object.keys(r.equations).sort()).toEqual(['J1', 'K1', 'T0', 'z']);
    // z = 1 solo in C (10) con x = 0; 11 non usato → don't care.
    expect(
      equivalent(r.equations['z']!, {
        kind: 'and',
        args: [
          { kind: 'var', name: 'y1' },
          { kind: 'not', arg: { kind: 'var', name: 'x' } },
        ],
      }).equivalent,
    ).toBe(true);
    const ex = buildSeqSynthesis(base);
    expect(validateExercise(ex, RUBRICS.E1)).toEqual([]);
    expect(ex.parts.map((p) => p.rubricPart)).toEqual([
      'automa',
      'tabella',
      'eccitazione',
      'equazioni',
      'circuito',
    ]);
  });

  it('variante ROM e FF SR', () => {
    const spec: SeqSynthesisSpec = { ...base, ffTypes: ['SR', 'D'], combinational: 'rom' };
    const r = synthesizeSequential(spec);
    expect(validateNetlist(r.netlist)).toEqual([]);
    const rom = r.netlist.components.find((c) => c.kind === 'rom');
    expect(rom?.kind === 'rom' && rom.words.length).toBe(8);
    expect(validateExercise(buildSeqSynthesis(spec), RUBRICS.E1)).toEqual([]);
  });

  it('Moore con stato iniziale non nullo', () => {
    const moore: MooreFsm = {
      kind: 'moore',
      states: ['P', 'Q'],
      inputs: ['0', '1'],
      initial: 'Q',
      next: { P: { '0': 'P', '1': 'Q' }, Q: { '0': 'P', '1': 'Q' } },
      output: { P: '0', Q: '1' },
    };
    const r = synthesizeSequential({
      ...base,
      fsm: moore,
      encoding: { P: '0', Q: '1' },
      ffTypes: ['D'],
    });
    const ff = r.netlist.components.find((c) => c.kind === 'ff');
    expect(ff?.kind === 'ff' && ff.init).toBe('set');
  });

  it('rifiuta un automa incompleto o una codifica sbagliata', () => {
    expect(() =>
      synthesizeSequential({ ...base, encoding: { A: '00', B: '00', C: '10' } }),
    ).toThrow();
    const broken: MealyFsm = { ...r110, next: { ...r110.next, C: { '0': 'A' } } };
    expect(() => synthesizeSequential({ ...base, fsm: broken })).toThrow();
  });
});

describe('E2 con realizzazione (MUX) in autovalutazione', () => {
  it('accetta uno schema corretto e rifiuta uno sbagliato', async () => {
    const { buildSynthesis } = await import('./synthesis');
    // f(a,b,c) = 1 se esattamente due ingressi valgono 1; MUX 4-a-1 con selettori a, b.
    const spec = {
      id: 'test:e2-mux',
      title: 't',
      statement: 's',
      difficulty: 2 as const,
      points: 5,
      inputs: ['a', 'b', 'c'],
      outputs: ['f'],
      fn: (r: number) => [(r.toString(2).split('1').length - 1 === 2 ? 1 : 0) as 0 | 1],
      realization: {
        prompt: 'Realizza f con un MUX 4-a-1.',
        netlist: {
          inputs: ['a', 'b', 'c'],
          outputs: ['f'],
          components: [
            { kind: 'gate' as const, id: 'g1', type: 'not' as const, inputs: ['c'], output: 'nc' },
            {
              kind: 'mux' as const,
              id: 'M',
              select: ['a', 'b'],
              data: ['0', 'c', 'c', 'nc'],
              output: 'f',
            },
          ],
        },
      },
    };
    const ex = buildSynthesis(spec);
    expect(ex.parts.at(-1)!.rubricPart).toBe('realizzazione');
    expect(validateExercise(ex, RUBRICS.E2)).toEqual([]);
    const bad = {
      ...spec,
      realization: {
        ...spec.realization,
        netlist: {
          ...spec.realization.netlist,
          components: [
            spec.realization.netlist.components[0]!,
            {
              kind: 'mux' as const,
              id: 'M',
              select: ['a', 'b'],
              data: ['0', 'c', 'c', 'c'],
              output: 'f',
            },
          ],
        },
      },
    };
    expect(() => buildSynthesis(bad)).toThrow(/riga 6/);
  });
});
