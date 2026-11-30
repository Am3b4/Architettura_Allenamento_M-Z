import { describe, expect, it } from 'vitest';
import { evaluate } from './bool';
import { nextState, simulateComb } from './circuit';
import {
  allShortestSequences,
  analyzeSequential,
  characteristicTable,
  excitationTable,
  ffExcitation,
  ffNext,
  fsmEquivalent,
  mooreToMealy,
  reachableStates,
  shortestInputSequence,
  simulateFsm,
} from './fsm';
import type { Fsm, MealyFsm, MooreFsm, Netlist } from './types';

type Bit = 0 | 1;

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Original example: 3 D flip-flops (Q2 with set, Q1/Q0 with reset), input A, output Z = Q2.Q0.
// D2 = Q1, D1 = Q0 xor A, D0 = Q2' + A.
const threeD: Netlist = {
  inputs: ['A'],
  outputs: ['Z'],
  components: [
    { kind: 'gate', id: 'x1', type: 'xor', inputs: ['Q0', 'A'], output: 'd1' },
    { kind: 'gate', id: 'n2', type: 'not', inputs: ['Q2'], output: 'nq2' },
    { kind: 'gate', id: 'o0', type: 'or', inputs: ['nq2', 'A'], output: 'd0' },
    { kind: 'gate', id: 'a1', type: 'and', inputs: ['Q2', 'Q0'], output: 'Z' },
    { kind: 'ff', id: 'F2', type: 'D', inputs: { D: 'Q1' }, q: 'Q2', init: 'set' },
    { kind: 'ff', id: 'F1', type: 'D', inputs: { D: 'd1' }, q: 'Q1', init: 'reset' },
    { kind: 'ff', id: 'F0', type: 'D', inputs: { D: 'd0' }, q: 'Q0', init: 'reset' },
  ],
};

// Hand-computed table (state Q2Q1Q0, input A) -> next state.
const handNext: Record<string, [string, string]> = {
  '000': ['001', '011'],
  '001': ['011', '001'],
  '010': ['101', '111'],
  '011': ['111', '101'],
  '100': ['000', '011'],
  '101': ['010', '001'],
  '110': ['100', '111'],
  '111': ['110', '101'],
};

/** For every table row, the netlist next state equals fsm.next and equations agree. */
function checkTableAgainstNetlist(n: Netlist): void {
  const a = analyzeSequential(n);
  for (const row of a.table) {
    const state: Record<string, Bit> = {};
    a.stateVars.forEach((q, k) => (state[q] = Number(row.state[k]) as Bit));
    const inputs: Record<string, Bit> = {};
    a.inputVars.forEach((x, k) => (inputs[x] = Number(row.input[k]) as Bit));
    const env = { ...state, ...inputs };
    if (row.forbidden) {
      expect(row.next).toContain('X');
      expect(a.fsm.next[row.state]![row.input]).toBeUndefined();
      continue;
    }
    const nx = nextState(n, inputs, state);
    expect(a.stateVars.map((q) => nx[q]).join('')).toBe(row.next);
    expect(a.fsm.next[row.state]![row.input]).toBe(row.next);
    a.stateVars.forEach((q, k) => {
      expect(evaluate(a.nextStateEq[q]!, env)).toBe(Number(row.next[k]));
    });
    const sim = simulateComb(n, inputs, state);
    n.outputs.forEach((o, k) => {
      expect(evaluate(a.outputEq[o]!, env)).toBe(Number(row.output[k]));
      expect(sim[o]).toBe(Number(row.output[k]));
    });
  }
}

describe('flip-flop tables', () => {
  it('excitation of JK, T, SR, D', () => {
    expect(ffExcitation('JK', 0, 1)).toEqual({ J: 1, K: '-' });
    expect(ffExcitation('JK', 1, 0)).toEqual({ J: '-', K: 1 });
    expect(ffExcitation('JK', 1, 1)).toEqual({ J: '-', K: 0 });
    expect(ffExcitation('T', 1, 0)).toEqual({ T: 1 });
    expect(ffExcitation('SR', 0, 1)).toEqual({ S: 1, R: 0 });
    expect(ffExcitation('SR', 1, 1)).toEqual({ S: '-', R: 0 });
    expect(ffExcitation('D', 0, 1)).toEqual({ D: 1 });
  });

  it("excitation drives the flip-flop to the requested value (all choices of don't cares)", () => {
    for (const type of ['D', 'JK', 'T', 'SR'] as const) {
      for (const q of [0, 1] as Bit[]) {
        for (const qn of [0, 1] as Bit[]) {
          const ex = ffExcitation(type, q, qn);
          const names = Object.keys(ex);
          for (let m = 0; m < 1 << names.length; m++) {
            const pins: Record<string, Bit> = {};
            names.forEach((p, k) => {
              const v = ex[p]!;
              pins[p] = v === '-' ? (((m >> k) & 1) as Bit) : v;
            });
            expect(ffNext(type, pins, q)).toBe(qn);
          }
        }
      }
    }
  });

  it('characteristic table rows', () => {
    const sr = characteristicTable('SR');
    expect(sr.rows).toHaveLength(8);
    expect(sr.rows.filter((r) => r.qNext === '-')).toHaveLength(2);
    const jk = characteristicTable('JK');
    expect(jk.rows.find((r) => r.pins['J'] === 1 && r.pins['K'] === 1 && r.q === 0)!.qNext).toBe(1);
    expect(excitationTable('T').rows).toHaveLength(4);
  });
});

describe('three D flip-flops example (set + reset)', () => {
  const a = analyzeSequential(threeD);

  it('table equals the hand-computed one', () => {
    expect(a.stateVars).toEqual(['Q2', 'Q1', 'Q0']);
    for (const row of a.table) {
      expect(row.next).toBe(handNext[row.state]![Number(row.input)]);
      expect(row.output).toBe(row.state[0] === '1' && row.state[2] === '1' ? '1' : '0');
    }
    expect(a.table).toHaveLength(16);
  });

  it('is a Moore machine with reset state 100', () => {
    expect(a.fsm.kind).toBe('moore');
    expect(a.fsm.initial).toBe('100');
    expect((a.fsm as MooreFsm).output['101']).toBe('1');
    expect(a.steps.some((s) => s.label === 'Tipo di automa' && s.value === 'Moore')).toBe(true);
  });

  it('shortest sequences from reset (hand-computed)', () => {
    expect(shortestInputSequence(a.fsm, '100', '100')).toEqual([]);
    expect(shortestInputSequence(a.fsm, '100', '011')).toEqual(['1']);
    expect(shortestInputSequence(a.fsm, '100', '111')).toEqual(['1', '0']);
    expect(shortestInputSequence(a.fsm, '100', '110')).toEqual(['1', '0', '0']);
    expect(allShortestSequences(a.fsm, '100', '101')).toEqual([['1', '1']]);
    expect(reachableStates(a.fsm, '100')).toHaveLength(8);
    const sim = simulateFsm(a.fsm, '100', ['1', '0', '0']);
    expect(sim.states).toEqual(['100', '011', '111', '110']);
    expect(sim.outputs).toEqual(['0', '0', '1', '0']);
  });

  it('netlist and fsm agree on every row', () => checkTableAgainstNetlist(threeD));

  it('respects a custom state order', () => {
    const b = analyzeSequential(threeD, { stateOrder: ['Q0', 'Q1', 'Q2'] });
    expect(b.fsm.initial).toBe('001');
    expect(() => analyzeSequential(threeD, { stateOrder: ['Q0', 'Q1'] })).toThrow();
  });
});

describe('JK, T and SR circuits', () => {
  it("JK: a+ = A.a' + B'.a", () => {
    const n: Netlist = {
      inputs: ['A', 'B'],
      outputs: ['a'],
      components: [{ kind: 'ff', id: 'F', type: 'JK', inputs: { J: 'A', K: 'B' }, q: 'a' }],
    };
    const an = analyzeSequential(n);
    const next = (s: string, i: string): string =>
      an.table.find((r) => r.state === s && r.input === i)!.next;
    expect(next('0', '00')).toBe('0');
    expect(next('0', '10')).toBe('1');
    expect(next('0', '11')).toBe('1');
    expect(next('1', '10')).toBe('1');
    expect(next('1', '01')).toBe('0');
    expect(next('1', '11')).toBe('0');
    expect(an.excitation['F']!['J']!.sop).toEqual({ kind: 'var', name: 'A' });
    checkTableAgainstNetlist(n);
  });

  it('T: 2-bit counter with enable, Moore output', () => {
    const n: Netlist = {
      inputs: ['E'],
      outputs: ['q1', 'q0'],
      components: [
        { kind: 'gate', id: 'g', type: 'and', inputs: ['E', 'q0'], output: 't1' },
        { kind: 'ff', id: 'f1', type: 'T', inputs: { T: 't1' }, q: 'q1' },
        { kind: 'ff', id: 'f0', type: 'T', inputs: { T: 'E' }, q: 'q0' },
      ],
    };
    const an = analyzeSequential(n);
    expect(an.fsm.kind).toBe('moore');
    expect(shortestInputSequence(an.fsm, '00', '11')).toEqual(['1', '1', '1']);
    expect(shortestInputSequence(an.fsm, '11', '00')).toEqual(['1']);
    checkTableAgainstNetlist(n);
  });

  it('SR: never-forbidden and forbidden combinations', () => {
    const safe: Netlist = {
      inputs: ['A', 'B'],
      outputs: ['q'],
      components: [
        { kind: 'gate', id: 'n', type: 'not', inputs: ['A'], output: 'na' },
        { kind: 'gate', id: 'r', type: 'and', inputs: ['na', 'B'], output: 'rr' },
        { kind: 'ff', id: 'F', type: 'SR', inputs: { S: 'A', R: 'rr' }, q: 'q' },
      ],
    };
    const s = analyzeSequential(safe);
    expect(s.table.some((r) => r.forbidden)).toBe(false);
    checkTableAgainstNetlist(safe);

    const risky: Netlist = {
      inputs: ['A', 'B'],
      outputs: ['q'],
      components: [{ kind: 'ff', id: 'F', type: 'SR', inputs: { S: 'A', R: 'B' }, q: 'q' }],
    };
    const r = analyzeSequential(risky);
    expect(r.table.filter((x) => x.forbidden)).toHaveLength(2);
    checkTableAgainstNetlist(risky);
  });
});

describe('Mealy and Moore', () => {
  it('Mealy: output depends on the input', () => {
    const n: Netlist = {
      inputs: ['A'],
      outputs: ['Z'],
      components: [
        { kind: 'gate', id: 'g', type: 'and', inputs: ['q', 'A'], output: 'Z' },
        { kind: 'gate', id: 'x', type: 'xor', inputs: ['q', 'A'], output: 'd' },
        { kind: 'ff', id: 'F', type: 'D', inputs: { D: 'd' }, q: 'q' },
      ],
    };
    const an = analyzeSequential(n);
    expect(an.fsm.kind).toBe('mealy');
    const m = an.fsm as MealyFsm;
    expect(m.output['1']!['1']).toBe('1');
    expect(m.output['1']!['0']).toBe('0');
    expect(m.next['1']!['1']).toBe('0');
    checkTableAgainstNetlist(n);
  });

  it('mooreToMealy and fsmEquivalent', () => {
    const moore: MooreFsm = {
      kind: 'moore',
      states: ['a', 'b'],
      inputs: ['0', '1'],
      initial: 'a',
      next: { a: { '0': 'a', '1': 'b' }, b: { '0': 'a', '1': 'b' } },
      output: { a: '0', b: '1' },
    };
    const mealy = mooreToMealy(moore);
    expect(mealy.output['a']!['1']).toBe('1');
    expect(fsmEquivalent(mealy, mealy).equivalent).toBe(true);
    expect(fsmEquivalent(moore, mealy).equivalent).toBe(true);
    const other: MealyFsm = {
      ...mealy,
      output: { a: { '0': '0', '1': '1' }, b: { '0': '1', '1': '1' } },
    };
    const res = fsmEquivalent(mealy, other);
    expect(res.equivalent).toBe(false);
    expect(res.counterexample).toEqual(['1', '0']);
  });
});

describe('shortest sequences (property, brute force)', () => {
  function randomFsm(rnd: () => number): Fsm {
    const ns = 2 + Math.floor(rnd() * 5);
    const states = Array.from({ length: ns }, (_, i) => `S${i}`);
    const inputs = ['00', '01', '10', '11'].slice(0, 2 + Math.floor(rnd() * 3));
    const next: Record<string, Record<string, string>> = {};
    const output: Record<string, string> = {};
    for (const s of states) {
      next[s] = {};
      output[s] = String(Math.floor(rnd() * 2));
      for (const i of inputs) next[s]![i] = states[Math.floor(rnd() * ns)]!;
    }
    return { kind: 'moore', states, inputs, initial: states[0]!, next, output };
  }

  function run(f: Fsm, from: string, seq: string[]): string {
    return simulateFsm(f, from, seq).states.at(-1)!;
  }

  it('is valid, minimal, lexicographically smallest, and complete', () => {
    const rnd = mulberry32(7);
    for (let t = 0; t < 60; t++) {
      const f = randomFsm(rnd);
      for (const from of f.states) {
        for (const to of f.states) {
          const seq = shortestInputSequence(f, from, to);
          const all = allShortestSequences(f, from, to);
          // brute force by increasing length
          let found: string[][] | null = null;
          const maxLen = f.states.length;
          for (let len = 0; len <= maxLen && !found; len++) {
            const hits: string[][] = [];
            const total = f.inputs.length ** len;
            for (let c = 0; c < total; c++) {
              const s: string[] = [];
              let x = c;
              for (let k = 0; k < len; k++) {
                s.unshift(f.inputs[x % f.inputs.length]!);
                x = Math.floor(x / f.inputs.length);
              }
              if (run(f, from, s) === to) hits.push(s);
            }
            if (hits.length) found = hits; // generated in lexicographic order
          }
          if (found === null) {
            expect(seq).toBeNull();
            expect(all).toEqual([]);
          } else {
            expect(seq).toEqual(found[0]);
            expect(all).toEqual(found);
            expect(run(f, from, seq!)).toBe(to);
          }
        }
      }
    }
  });
});
