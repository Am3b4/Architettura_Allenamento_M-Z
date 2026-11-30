import { describe, expect, it } from 'vitest';
import { evaluate, parseBool, equivalent } from './bool';
import {
  combTruthTable,
  extractExpr,
  ffNext,
  nextState,
  simulateComb,
  validateNetlist,
} from './circuit';
import type { Component, Netlist } from './types';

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

function allInputs(names: string[]): Record<string, Bit>[] {
  const out: Record<string, Bit>[] = [];
  for (let i = 0; i < 1 << names.length; i++) {
    const env: Record<string, Bit> = {};
    names.forEach((x, k) => (env[x] = ((i >> (names.length - 1 - k)) & 1) as Bit));
    out.push(env);
  }
  return out;
}

/** Extracted expressions must agree with the simulation for every input (and state). */
function checkExtraction(n: Netlist, extraVars: string[] = []): void {
  const names = [...n.inputs, ...extraVars];
  for (const env of allInputs(names)) {
    const inputs: Record<string, Bit> = {};
    const state: Record<string, Bit> = {};
    for (const x of n.inputs) inputs[x] = env[x]!;
    for (const q of extraVars) state[q] = env[q]!;
    const sim = simulateComb(n, inputs, state);
    for (const o of n.outputs) {
      expect(evaluate(extractExpr(n, o), env)).toBe(sim[o]);
    }
  }
}

const mixedGates: Netlist = {
  inputs: ['A', 'B', 'C'],
  outputs: ['Z'],
  components: [
    { kind: 'gate', id: 'g1', type: 'nand', inputs: ['A', 'B'], output: 'n1' },
    { kind: 'gate', id: 'g2', type: 'xor', inputs: ['B', 'C'], output: 'n2' },
    { kind: 'gate', id: 'g3', type: 'not', inputs: ['C'], output: 'n3' },
    { kind: 'gate', id: 'g4', type: 'nor', inputs: ['n2', 'n3'], output: 'n4' },
    { kind: 'gate', id: 'g5', type: 'or', inputs: ['n1', 'n4', 'A'], output: 'Z' },
  ],
};

const mux41: Netlist = {
  inputs: ['A', 'B', 'C'],
  outputs: ['Y'],
  components: [
    { kind: 'mux', id: 'm', select: ['A', 'B'], data: ['0', 'C', '1', 'n'], output: 'Y' },
    { kind: 'gate', id: 'g', type: 'not', inputs: ['C'], output: 'n' },
  ],
};

const pla: Netlist = {
  inputs: ['A', 'B', 'C'],
  outputs: ['X', 'Y'],
  components: [
    {
      kind: 'pla',
      id: 'p',
      inputs: ['A', 'B', 'C'],
      andPlane: ['1-0', '01-', '-11', '000'],
      orPlane: [
        [0, 1],
        [1, 2, 3],
      ],
      outputs: ['X', 'Y'],
    },
  ],
};

const rom: Netlist = {
  inputs: ['A', 'B'],
  outputs: ['P', 'Q'],
  components: [
    {
      kind: 'rom',
      id: 'r',
      address: ['A', 'B'],
      words: ['10', '01', '11', '00'],
      outputs: ['P', 'Q'],
    },
  ],
};

describe('validateNetlist', () => {
  it('accepts the example netlists', () => {
    for (const n of [mixedGates, mux41, pla, rom]) expect(validateNetlist(n)).toEqual([]);
  });

  it('reports undriven and multiply driven signals', () => {
    const n: Netlist = {
      inputs: ['A'],
      outputs: ['Z'],
      components: [
        { kind: 'gate', id: 'g1', type: 'and', inputs: ['A', 'B'], output: 'Z' },
        { kind: 'gate', id: 'g2', type: 'not', inputs: ['A'], output: 'Z' },
      ],
    };
    const errs = validateNetlist(n).join('\n');
    expect(errs).toContain('"B" non ha nessuna sorgente');
    expect(errs).toContain('"Z" è pilotato da più sorgenti');
  });

  it('reports combinational cycles but allows cycles through flip-flops', () => {
    const cyc: Netlist = {
      inputs: ['A'],
      outputs: ['y'],
      components: [
        { kind: 'gate', id: 'g1', type: 'and', inputs: ['A', 'y'], output: 'x' },
        { kind: 'gate', id: 'g2', type: 'not', inputs: ['x'], output: 'y' },
      ],
    };
    expect(validateNetlist(cyc).some((e) => e.includes('Ciclo combinatorio'))).toBe(true);
    const ok: Netlist = {
      inputs: ['A'],
      outputs: ['q'],
      components: [
        { kind: 'gate', id: 'g1', type: 'xor', inputs: ['A', 'q'], output: 'x' },
        { kind: 'ff', id: 'f', type: 'D', inputs: { D: 'x' }, q: 'q' },
      ],
    };
    expect(validateNetlist(ok)).toEqual([]);
  });

  it('checks MUX, ROM, PLA and flip-flop shapes', () => {
    const n: Netlist = {
      inputs: ['A', 'B'],
      outputs: ['M', 'R', 'P'],
      components: [
        { kind: 'mux', id: 'm', select: ['A', 'B'], data: ['A', 'B', '0'], output: 'M' },
        { kind: 'rom', id: 'r', address: ['A'], words: ['1', '01'], outputs: ['R'] },
        {
          kind: 'pla',
          id: 'p',
          inputs: ['A', 'B'],
          andPlane: ['1-'],
          orPlane: [[0, 3]],
          outputs: ['P'],
        },
        { kind: 'ff', id: 'f', type: 'JK', inputs: { J: 'A' }, q: 'q' },
      ],
    };
    const errs = validateNetlist(n);
    expect(errs.some((e) => e.includes('MUX m'))).toBe(true);
    expect(errs.some((e) => e.includes('parola 1 della ROM r'))).toBe(true);
    expect(errs.some((e) => e.includes('PLA p') && e.includes('prodotto 3'))).toBe(true);
    expect(errs.some((e) => e.includes('pin K'))).toBe(true);
  });
});

describe('simulation and extraction on examples', () => {
  it('mixed gates: hand-checked values', () => {
    // Z = NAND(A,B) + NOR(B^C, C') + A
    expect(simulateComb(mixedGates, { A: 0, B: 1, C: 1 }, {})['Z']).toBe(1); // nand = 1
    expect(simulateComb(mixedGates, { A: 1, B: 1, C: 1 }, {})['Z']).toBe(1); // A = 1
    expect(simulateComb(mixedGates, { A: 1, B: 0, C: 0 }, {})['Z']).toBe(1);
    const t = combTruthTable(mixedGates, 'Z');
    expect(t.vars).toEqual(['A', 'B', 'C']);
    expect(t.values).toEqual([1, 1, 1, 1, 1, 1, 1, 1]);
  });

  it('mixed gates: extraction matches simulation', () => checkExtraction(mixedGates));

  it('MUX 4:1 with constants', () => {
    // Y = A'B'·0 + A'B·C + AB'·1 + AB·C'
    const t = combTruthTable(mux41, 'Y');
    expect(t.vars).toEqual(['A', 'B', 'C']);
    expect(t.values).toEqual([0, 0, 0, 1, 1, 1, 1, 0]);
    checkExtraction(mux41);
  });

  it('PLA 3 inputs, 4 products, 2 outputs', () => {
    const x = parseBool("A B' + A' B");
    expect(x.ok).toBe(true);
    // X = AC' + A'B -> check against the explicit formula
    const ex = parseBool("A C' + A' B");
    if (!ex.ok) throw new Error('parse');
    expect(equivalent(extractExpr(pla, 'X'), ex.value).equivalent).toBe(true);
    checkExtraction(pla);
  });

  it('ROM with 2 address bits', () => {
    expect(combTruthTable(rom, 'P').values).toEqual([1, 0, 1, 0]);
    expect(combTruthTable(rom, 'Q').values).toEqual([0, 1, 1, 0]);
    checkExtraction(rom);
  });

  it('qn is not(q) and FF outputs are variables', () => {
    const n: Netlist = {
      inputs: ['A'],
      outputs: ['Z'],
      components: [
        { kind: 'gate', id: 'g', type: 'and', inputs: ['A', 'qn'], output: 'Z' },
        { kind: 'ff', id: 'f', type: 'D', inputs: { D: 'Z' }, q: 'q', qn: 'qn' },
      ],
    };
    const e = extractExpr(n, 'Z');
    const want = parseBool("A q'");
    if (!want.ok) throw new Error('parse');
    expect(equivalent(e, want.value).equivalent).toBe(true);
    checkExtraction(n, ['q']);
    expect(simulateComb(n, { A: 1 }, { q: 1 })['qn']).toBe(0);
  });
});

describe('flip-flop next state', () => {
  it('characteristic equations', () => {
    expect(ffNext('JK', { J: 1, K: 1 }, 0)).toBe(1);
    expect(ffNext('JK', { J: 1, K: 1 }, 1)).toBe(0);
    expect(ffNext('JK', { J: 0, K: 0 }, 1)).toBe(1);
    expect(ffNext('T', { T: 1 }, 1)).toBe(0);
    expect(ffNext('D', { D: 1 }, 0)).toBe(1);
    expect(ffNext('SR', { S: 0, R: 1 }, 1)).toBe(0);
    expect(() => ffNext('SR', { S: 1, R: 1 }, 0)).toThrow();
  });

  it('nextState on a 2-bit counter with enable (T flip-flops)', () => {
    const n: Netlist = {
      inputs: ['E'],
      outputs: ['q1'],
      components: [
        { kind: 'gate', id: 'g', type: 'and', inputs: ['E', 'q0'], output: 't1' },
        { kind: 'ff', id: 'f1', type: 'T', inputs: { T: 't1' }, q: 'q1' },
        { kind: 'ff', id: 'f0', type: 'T', inputs: { T: 'E' }, q: 'q0' },
      ],
    };
    expect(nextState(n, { E: 1 }, { q1: 0, q0: 1 })).toEqual({ q1: 1, q0: 0 });
    expect(nextState(n, { E: 0 }, { q1: 1, q0: 1 })).toEqual({ q1: 1, q0: 1 });
  });
});

describe('random combinational netlists (property)', () => {
  function randomNetlist(rnd: () => number): Netlist {
    const inputs = ['A', 'B', 'C', 'D'];
    const signals: string[] = ['0', '1', ...inputs];
    const pick = (): string => signals[Math.floor(rnd() * signals.length)]!;
    const comps: Component[] = [];
    const count = 3 + Math.floor(rnd() * 6);
    for (let k = 0; k < count; k++) {
      const kind = rnd();
      if (kind < 0.55) {
        const types = ['and', 'or', 'nand', 'nor', 'xor', 'xnor', 'not', 'buf'] as const;
        const type = types[Math.floor(rnd() * types.length)]!;
        const arity = type === 'not' || type === 'buf' ? 1 : 2 + Math.floor(rnd() * 2);
        const out = `s${k}`;
        comps.push({
          kind: 'gate',
          id: `c${k}`,
          type,
          inputs: Array.from({ length: arity }, pick),
          output: out,
        });
        signals.push(out);
      } else if (kind < 0.75) {
        const sel = 1 + Math.floor(rnd() * 2);
        const out = `s${k}`;
        comps.push({
          kind: 'mux',
          id: `c${k}`,
          select: Array.from({ length: sel }, pick),
          data: Array.from({ length: 1 << sel }, pick),
          output: out,
        });
        signals.push(out);
      } else if (kind < 0.9) {
        const ins = Array.from({ length: 3 }, pick);
        const products = 1 + Math.floor(rnd() * 4);
        const andPlane = Array.from({ length: products }, () =>
          Array.from({ length: 3 }, () => '01-'[Math.floor(rnd() * 3)]).join(''),
        );
        const outs = [`s${k}a`, `s${k}b`];
        const orPlane = outs.map(() =>
          Array.from({ length: products }, (_, i) => i).filter(() => rnd() < 0.5),
        );
        comps.push({ kind: 'pla', id: `c${k}`, inputs: ins, andPlane, orPlane, outputs: outs });
        signals.push(...outs);
      } else {
        const addr = Array.from({ length: 2 }, pick);
        const words = Array.from({ length: 4 }, () =>
          Array.from({ length: 2 }, () => (rnd() < 0.5 ? '1' : '0')).join(''),
        );
        const outs = [`s${k}a`, `s${k}b`];
        comps.push({ kind: 'rom', id: `c${k}`, address: addr, words, outputs: outs });
        signals.push(...outs);
      }
    }
    const outputs = signals.slice(-2);
    return { inputs, outputs, components: comps };
  }

  it('extracted expression equals simulation (200 netlists, seeded)', () => {
    const rnd = mulberry32(20260101);
    for (let t = 0; t < 200; t++) {
      const n = randomNetlist(rnd);
      expect(validateNetlist(n)).toEqual([]);
      checkExtraction(n);
    }
  });
});
