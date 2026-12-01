import { describe, expect, it } from 'vitest';
import { fsmEquivalent } from './fsm';
import { checkTriangularTable, minimizeFsm, pairKey } from './fsm-min';
import type { Fsm, MealyFsm, MooreFsm } from './types';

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

// Hand-computed Mealy example: B and C are equivalent; E is unreachable.
const mealy: MealyFsm = {
  kind: 'mealy',
  states: ['A', 'B', 'C', 'D', 'E'],
  inputs: ['0', '1'],
  initial: 'A',
  next: {
    A: { '0': 'B', '1': 'C' },
    B: { '0': 'A', '1': 'D' },
    C: { '0': 'A', '1': 'D' },
    D: { '0': 'D', '1': 'A' },
    E: { '0': 'A', '1': 'E' },
  },
  output: {
    A: { '0': '0', '1': '1' },
    B: { '0': '0', '1': '1' },
    C: { '0': '0', '1': '1' },
    D: { '0': '0', '1': '0' },
    E: { '0': '1', '1': '1' },
  },
};

// Hand-computed Moore example: Q and R are equivalent; P|S needs round 1; T is unreachable.
const moore: MooreFsm = {
  kind: 'moore',
  states: ['P', 'Q', 'R', 'S', 'T'],
  inputs: ['0', '1'],
  initial: 'P',
  next: {
    P: { '0': 'Q', '1': 'R' },
    Q: { '0': 'Q', '1': 'S' },
    R: { '0': 'R', '1': 'S' },
    S: { '0': 'Q', '1': 'P' },
    T: { '0': 'P', '1': 'T' },
  },
  output: { P: '0', Q: '1', R: '1', S: '0', T: '1' },
};

function rounds(fsm: Fsm): Record<string, number | null> {
  const r: Record<string, number | null> = {};
  for (const c of minimizeFsm(fsm).table) r[`${c.a}|${c.b}`] = c.round;
  return r;
}

describe('pairKey', () => {
  it('follows the order of states', () => {
    expect(pairKey('B', 'A', ['A', 'B'])).toBe('A|B');
    expect(pairKey('A', 'B', ['A', 'B'])).toBe('A|B');
  });
});

describe('minimizeFsm: hand examples', () => {
  it('Mealy', () => {
    const m = minimizeFsm(mealy);
    expect(m.unreachable).toEqual(['E']);
    expect(m.states).toEqual(['A', 'B', 'C', 'D']);
    expect(rounds(mealy)).toEqual({
      'A|B': 1,
      'A|C': 1,
      'A|D': 0,
      'B|C': null,
      'B|D': 0,
      'C|D': 0,
    });
    expect(m.table.find((c) => c.a === 'A' && c.b === 'B')?.reason).toEqual({
      input: '1',
      to: ['C', 'D'],
    });
    expect(m.table.find((c) => c.a === 'A' && c.b === 'D')?.reason).toEqual({ input: '1' });
    expect(m.classes).toEqual([['A'], ['B', 'C'], ['D']]);
    expect(m.minimal.states).toEqual(['A', 'B', 'D']);
    expect(m.minimal.initial).toBe('A');
    expect(m.minimal.next['A']).toEqual({ '0': 'B', '1': 'B' });
    expect(m.steps.some((s) => s.label === 'Tabella triangolare')).toBe(true);
  });

  it('Moore', () => {
    const m = minimizeFsm(moore);
    expect(m.unreachable).toEqual(['T']);
    expect(rounds(moore)).toEqual({
      'P|Q': 0,
      'P|R': 0,
      'P|S': 1,
      'Q|R': null,
      'Q|S': 0,
      'R|S': 0,
    });
    const ps = m.table.find((c) => c.a === 'P' && c.b === 'S')!;
    expect(ps.reason).toEqual({ input: '1', to: ['P', 'R'] });
    expect(m.table.find((c) => c.a === 'P' && c.b === 'Q')?.reason).toEqual({ input: null });
    expect(m.classes).toEqual([['P'], ['Q', 'R'], ['S']]);
    expect(m.minimal.kind).toBe('moore');
    expect((m.minimal as MooreFsm).output).toEqual({ P: '0', Q: '1', S: '0' });
    expect(m.minimal.next['P']).toEqual({ '0': 'Q', '1': 'Q' });
  });

  it('everything is considered when initial is missing', () => {
    const rest: MealyFsm = { ...mealy };
    delete rest.initial;
    const m = minimizeFsm(rest);
    expect(m.unreachable).toEqual([]);
    expect(m.states).toEqual(mealy.states);
    expect(m.minimal.initial).toBeUndefined();
  });

  it('undefined transition differs from any defined one', () => {
    const f: MealyFsm = {
      kind: 'mealy',
      states: ['A', 'B'],
      inputs: ['0'],
      initial: 'A',
      next: { A: { '0': 'B' }, B: {} },
      output: { A: { '0': '0' }, B: {} },
    };
    expect(rounds(f)).toEqual({ 'A|B': 0 });
  });

  it('Moore: undefined transition differs from defined one', () => {
    const m: MooreFsm = {
      kind: 'moore',
      states: ['A', 'B'],
      inputs: ['0'],
      initial: 'A',
      next: { A: { '0': 'B' }, B: {} },
      output: { A: '0', B: '0' },
    };
    expect(rounds(m)).toEqual({ 'A|B': 0 });
  });
});

function randomFsm(rand: () => number, kind: 'mealy' | 'moore'): Fsm {
  const n = 2 + Math.floor(rand() * 5);
  const k = 2 + Math.floor(rand() * 3);
  const states = Array.from({ length: n }, (_, i) => `S${i}`);
  const inputs = Array.from({ length: k }, (_, i) => i.toString(2).padStart(2, '0'));
  const pick = (): string => states[Math.floor(rand() * n)]!;
  const bit = (): string => (rand() < 0.5 ? '0' : '1');
  const next: Record<string, Record<string, string>> = {};
  for (const s of states) {
    next[s] = {};
    for (const i of inputs) next[s][i] = pick();
  }
  if (kind === 'moore') {
    const output: Record<string, string> = {};
    for (const s of states) output[s] = bit();
    return { kind, states, inputs, initial: 'S0', next, output };
  }
  const output: Record<string, Record<string, string>> = {};
  for (const s of states) {
    output[s] = {};
    for (const i of inputs) output[s][i] = bit();
  }
  return { kind, states, inputs, initial: 'S0', next, output };
}

describe('minimizeFsm: properties on random automata', () => {
  const rand = mulberry32(20260101);
  const cases: Fsm[] = [];
  for (let c = 0; c < 240; c++) cases.push(randomFsm(rand, c % 2 === 0 ? 'mealy' : 'moore'));

  it('minimal is equivalent to the original', () => {
    for (const f of cases) {
      expect(fsmEquivalent(f, minimizeFsm(f).minimal).equivalent).toBe(true);
    }
  });

  it('no two states of the minimal automaton are equivalent', () => {
    for (const f of cases) {
      const min = minimizeFsm(f).minimal;
      for (const a of min.states) {
        for (const b of min.states) {
          if (a >= b) continue;
          expect(fsmEquivalent({ ...min, initial: a }, { ...min, initial: b }).equivalent).toBe(
            false,
          );
        }
      }
    }
  });

  it('same class <=> equivalent as initial states', () => {
    for (const f of cases) {
      const m = minimizeFsm(f);
      const classIdx = new Map<string, number>();
      m.classes.forEach((cl, idx) => cl.forEach((s) => classIdx.set(s, idx)));
      for (const a of m.states) {
        for (const b of m.states) {
          const eq = fsmEquivalent({ ...f, initial: a }, { ...f, initial: b }).equivalent;
          expect(classIdx.get(a) === classIdx.get(b)).toBe(eq);
        }
      }
    }
  });

  it('checkTriangularTable: correct table passes, one flipped cell is reported', () => {
    for (const f of cases) {
      const { table } = minimizeFsm(f);
      const answer: Record<string, string> = {};
      for (const c of table) answer[`${c.a}|${c.b}`] = c.round === null ? '=' : 'x';
      expect(checkTriangularTable(f, answer)).toEqual({ wrong: [], missing: [] });
      if (table.length === 0) continue;
      const c = table[Math.floor(rand() * table.length)]!;
      const key = `${c.a}|${c.b}`;
      answer[key] = answer[key] === 'x' ? '=' : 'x';
      expect(checkTriangularTable(f, answer)).toEqual({ wrong: [key], missing: [] });
      delete answer[key];
      expect(checkTriangularTable(f, answer)).toEqual({ wrong: [], missing: [key] });
    }
  });
});
