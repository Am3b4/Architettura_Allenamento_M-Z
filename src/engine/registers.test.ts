import { describe, expect, it } from 'vitest';
import {
  asyncClockSources,
  asyncResetLogic,
  counterMistakes,
  counterSelfCorrection,
  counterSequence,
  counterStep,
  counterSynthesis,
  counterTrace,
  decodeControl,
  interconnectControl,
  registerMistakes,
  registerStep,
  simulateAsyncCounter,
  simulateRegister,
  simulateTransfers,
  universalStep,
  universalToOp,
} from './registers';
import type { InterconnectNet, RegisterOp, Transfer, UniversalCode } from './registers';
import type { FlipFlopType } from './types';

type Bit = 0 | 1;
const FFS: FlipFlopType[] = ['D', 'JK', 'T', 'SR'];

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

describe('registers', () => {
  it('shifts and rotations (FF1 = leftmost)', () => {
    expect(registerStep('10110', { op: 'shiftLeft' })).toEqual({ next: '01100', out: 1 });
    expect(registerStep('10110', { op: 'shiftLeft', serialIn: 1 }).next).toBe('01101');
    expect(registerStep('10110', { op: 'shiftRight' })).toEqual({ next: '01011', out: 0 });
    expect(registerStep('10110', { op: 'shiftRight', serialIn: 1 }).next).toBe('11011');
    expect(registerStep('10110', { op: 'rotateRight' }).next).toBe('01011');
    expect(registerStep('10110', { op: 'rotateLeft' }).next).toBe('01101');
    expect(registerStep('10110', { op: 'arithShiftRight' }).next).toBe('11011');
    expect(registerStep('01110', { op: 'arithShiftRight' }).next).toBe('00111');
    expect(registerStep('1010', { op: 'hold' })).toEqual({ next: '1010', out: null });
    expect(registerStep('1010', { op: 'load', value: '0111' }).next).toBe('0111');
    expect(() => registerStep('1010', { op: 'load', value: '01' })).toThrow();
    expect(() => registerStep('10x0', { op: 'hold' })).toThrow();
  });

  it('arithmetic shift halves a two-complement value', () => {
    // 11111110 = -2 -> 11111111 = -1
    expect(registerStep('11111110', { op: 'arithShiftRight' }).next).toBe('11111111');
  });

  it('simulateRegister records states and exiting bits', () => {
    const r = simulateRegister('1101', [
      { op: 'shiftRight', serialIn: 0 },
      { op: 'shiftRight', serialIn: 1 },
      { op: 'hold' },
      { op: 'rotateLeft' },
      { op: 'load', value: '0001' },
    ]);
    expect(r.states).toEqual(['1101', '0110', '1011', '1011', '0111', '0001']);
    expect(r.outs).toEqual([1, 0, null, 1, null]);
    expect(r.serialOut).toBe('101');
  });

  it('serial-in serial-out unload: n shifts output the register LSB first', () => {
    const ops: RegisterOp[] = Array.from({ length: 5 }, () => ({ op: 'shiftRight' }));
    const r = simulateRegister('10011', ops);
    expect(r.serialOut).toBe('11001');
    expect(r.states[5]).toBe('00000');
  });

  it('universal register codes', () => {
    expect(universalStep('1001', '00').next).toBe('1001');
    expect(universalStep('1001', '01').next).toBe('0100');
    expect(universalStep('1001', '10', { serialIn: 1 }).next).toBe('0011');
    expect(universalStep('1001', '11', { parallel: '0110' }).next).toBe('0110');
    expect(() => universalToOp('11')).toThrow();
  });

  it('property: n rotations = identity, left and right rotations cancel', () => {
    const rnd = mulberry32(7);
    for (let it = 0; it < 100; it++) {
      const n = 1 + Math.floor(rnd() * 12);
      let s = '';
      for (let i = 0; i < n; i++) s += rnd() < 0.5 ? '0' : '1';
      for (const op of ['rotateLeft', 'rotateRight'] as const) {
        const r = simulateRegister(
          s,
          Array.from({ length: n }, () => ({ op })),
        );
        expect(r.states[n]).toBe(s);
      }
      const a = registerStep(registerStep(s, { op: 'rotateLeft' }).next, { op: 'rotateRight' });
      expect(a.next).toBe(s);
    }
  });

  it('property: shift left by 1 = x2 mod 2^n; shift right = floor(x/2)', () => {
    const rnd = mulberry32(11);
    for (let it = 0; it < 100; it++) {
      const n = 2 + Math.floor(rnd() * 10);
      const v = Math.floor(rnd() * 2 ** n);
      const s = v.toString(2).padStart(n, '0');
      expect(parseInt(registerStep(s, { op: 'shiftLeft' }).next, 2)).toBe((v * 2) % 2 ** n);
      expect(parseInt(registerStep(s, { op: 'shiftRight' }).next, 2)).toBe(Math.floor(v / 2));
    }
  });

  it('property: universal code agrees with the operation it selects', () => {
    for (const code of ['00', '01', '10', '11'] as UniversalCode[]) {
      const r = universalStep('0110', code, { parallel: '1001', serialIn: 1 });
      expect(r.next).toBe({ '00': '0110', '01': '1011', '10': '1101', '11': '1001' }[code]);
    }
  });

  it('mistakes differ from the correct result and include the expected kinds', () => {
    const m = registerMistakes('10111', { op: 'shiftRight' });
    const kinds = m.map((x) => x.kind);
    expect(kinds).toContain('oppositeDirection');
    expect(kinds).toContain('shiftAsRotate');
    expect(kinds).toContain('wrongSerialIn');
    const correct = registerStep('10111', { op: 'shiftRight' }).next;
    expect(m.every((x) => x.result !== correct)).toBe(true);
    expect(m.find((x) => x.kind === 'oppositeDirection')!.result).toBe('01110');
    const a = registerMistakes('10110', { op: 'arithShiftRight' });
    expect(a.find((x) => x.kind === 'logicalInsteadOfArithmetic')!.result).toBe('01011');
    // rotation with a palindromic-free pattern vs shift
    const r = registerMistakes('10110', { op: 'rotateLeft' });
    expect(r.find((x) => x.kind === 'rotateAsShift')!.result).toBe('01100');
    // a mistake equal to the correct result is dropped (all-zero register)
    expect(registerMistakes('0000', { op: 'rotateLeft' })).toEqual([]);
  });
});

describe('synchronous counters', () => {
  it('mod 8 with JK: T-like equations J = K = y(i-1)...y0', () => {
    const s = counterSynthesis({ width: 3, ffType: 'JK', direction: 'up' });
    expect(s.sop['J0']!.text).toBe('1');
    expect(s.sop['K0']!.text).toBe('1');
    expect(s.sop['J1']!.text).toBe('y0');
    expect(s.sop['K1']!.text).toBe('y0');
    expect(s.sop['J2']!.text).toBe('y1y0');
    // excitation table: first rows
    expect(s.table[0]).toMatchObject({ state: '000', next: '001' });
    expect(s.table[0]!.pins).toMatchObject({ J2: 0, K2: '-', J1: 0, K1: '-', J0: 1, K0: '-' });
    expect(s.table[7]).toMatchObject({ state: '111', next: '000' });
  });

  it("mod 6 with D: unused codes are don't care and the table records them", () => {
    const s = counterSynthesis({ width: 3, ffType: 'D', modulus: 6 });
    expect(s.table[6]!.next).toBe('---');
    expect(s.table[5]!.next).toBe('000');
    expect(s.functions['D0']!.dc).toEqual([6, 7]);
    expect(counterTrace(s.circuit, 0, 7).states).toEqual([
      '000',
      '001',
      '010',
      '011',
      '100',
      '101',
      '000',
      '001',
    ]);
  });

  it('trace exposes pins per clock', () => {
    const s = counterSynthesis({ width: 2, ffType: 'T', direction: 'up' });
    const t = counterTrace(s.circuit, 1, 2);
    expect(t.rows[0]!.pins[0]).toEqual({ T: 1 }); // y0 toggles
    expect(t.rows[0]!.pins[1]).toEqual({ T: 1 }); // y1 toggles at 01 -> 10
    expect(t.states).toEqual(['01', '10', '11']);
  });

  it('property: every modulus 2..16, every FF type, up and down', () => {
    for (let k = 2; k <= 16; k++) {
      const n = Math.max(1, Math.ceil(Math.log2(k)));
      for (const ffType of FFS) {
        for (const direction of ['up', 'down'] as const) {
          const s = counterSynthesis({ width: n, ffType, modulus: k, direction });
          const expected = counterSequence(k, direction, direction === 'up' ? 0 : k - 1, 2 * k);
          const got = counterTrace(s.circuit, expected[0]!, 2 * k - 1).values;
          expect(got).toEqual(expected);
        }
      }
    }
  });

  it('bidirectional counter follows the u input', () => {
    for (const ffType of FFS) {
      const s = counterSynthesis({ width: 3, ffType, modulus: 7, direction: 'bidirectional' });
      const us: Bit[] = [1, 1, 1, 0, 0, 1, 0, 0, 0, 0, 1];
      const t = counterTrace(s.circuit, 0, us.length, (i) => ({ u: us[i]! }));
      let v = 0;
      const exp = [0];
      for (const u of us) {
        v = (v + (u ? 1 : 6)) % 7;
        exp.push(v);
      }
      expect(t.values).toEqual(exp);
    }
  });

  it('arbitrary sequence and preload', () => {
    const seq = [0, 3, 5, 6, 1];
    for (const ffType of FFS) {
      const s = counterSynthesis({ width: 3, ffType, sequence: seq });
      expect(counterTrace(s.circuit, 0, 6).values).toEqual([0, 3, 5, 6, 1, 0, 3]);
    }
    const p = counterSynthesis({ width: 3, ffType: 'JK', direction: 'up', preload: true });
    expect(p.vars).toEqual(['PL', 'p2', 'p1', 'p0', 'y2', 'y1', 'y0']);
    const inp = (PL: Bit, v: number): Record<string, Bit> => ({
      PL,
      p2: ((v >> 2) & 1) as Bit,
      p1: ((v >> 1) & 1) as Bit,
      p0: (v & 1) as Bit,
    });
    for (let v = 0; v < 8; v++) {
      for (let s0 = 0; s0 < 8; s0++) {
        expect(counterStep(p.circuit, s0, inp(1, v)).next).toBe(v);
        expect(counterStep(p.circuit, s0, inp(0, v)).next).toBe((s0 + 1) % 8);
      }
    }
  });

  it('self-correction: where unused codes go', () => {
    const s = counterSynthesis({ width: 3, ffType: 'JK', modulus: 5 });
    const rows = counterSelfCorrection(s.circuit, [0, 1, 2, 3, 4]);
    expect(rows.map((r) => r.state)).toEqual([5, 6, 7]);
    for (const r of rows) {
      expect(r.path[0]).toBe(r.state);
      if (r.clocks !== null) expect(r.path.length).toBe(r.clocks + 1);
    }
    // consistency with step-by-step evaluation
    for (const r of rows) {
      expect(r.path[1]).toBe(counterStep(s.circuit, r.state).next);
    }
  });

  it('self-correction detects a lock-up cycle (hand-made counter)', () => {
    // 2-bit D counter with D1 = y1, D0 = y0': 00->01->00, 10->11->10 never reach valid {0,1}? 0,1 valid.
    const s = counterSynthesis({ width: 2, ffType: 'D', modulus: 2 });
    const bad = {
      ...s.circuit,
      equations: {
        D1: { kind: 'var', name: 'y1' } as const,
        D0: { kind: 'not', arg: { kind: 'var', name: 'y0' } } as const,
      },
    };
    const rows = counterSelfCorrection(bad, [0, 1]);
    expect(rows.every((r) => r.clocks === null && r.enters === null)).toBe(true);
    expect(rows.find((r) => r.state === 2)!.path).toEqual([2, 3, 2]);
  });

  it('rejects invalid specifications', () => {
    expect(() => counterSynthesis({ width: 3, ffType: 'D', modulus: 9 })).toThrow();
    expect(() => counterSynthesis({ width: 2, ffType: 'D', sequence: [0, 1, 1] })).toThrow();
    expect(() => counterSynthesis({ width: 2, ffType: 'D', sequence: [0, 4] })).toThrow();
  });

  it('counterSequence', () => {
    expect(counterSequence(5)).toEqual([0, 1, 2, 3, 4]);
    expect(counterSequence(5, 'down', undefined, 7)).toEqual([4, 3, 2, 1, 0, 4, 3]);
    expect(counterSequence(6, 'up', 4, 4)).toEqual([4, 5, 0, 1]);
  });

  it('counter mistakes', () => {
    const m = counterMistakes({ width: 3, modulus: 5, direction: 'up', length: 7 });
    expect(m.correct).toEqual([0, 1, 2, 3, 4, 0, 1]);
    const by = Object.fromEntries(m.mistakes.map((x) => [x.kind, x.sequence]));
    expect(by['noWrap']).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(by['resetAsSynchronous']).toEqual([0, 1, 2, 3, 4, 5, 0]);
    expect(by['wrongDirection']).toEqual([0, 4, 3, 2, 1, 0, 4]);
    const d = counterMistakes({ width: 3, modulus: 5, direction: 'down', length: 7 });
    const dd = Object.fromEntries(d.mistakes.map((x) => [x.kind, x.sequence]));
    expect(dd['noWrap']).toEqual([4, 3, 2, 1, 0, 7, 6]);
    expect(dd['resetAsSynchronous']).toEqual([4, 3, 2, 1, 0, 7, 4]);
    // full-range counter: no wrap / reset mistakes exist
    const f = counterMistakes({ width: 3, modulus: 8, direction: 'up', length: 9 });
    expect(f.mistakes.map((x) => x.kind)).toEqual(['wrongDirection']);
    for (const x of [...m.mistakes, ...d.mistakes]) expect(x.sequence).not.toEqual(m.correct);
  });
});

describe('asynchronous counters', () => {
  it('clock sources and reset logic', () => {
    expect(asyncClockSources(3, 'up')).toEqual(['clock', 'y0', 'y1']);
    expect(asyncClockSources(3, 'down')).toEqual(['clock', "y0'", "y1'"]);
    const r = asyncResetLogic({ width: 3, direction: 'up', modulus: 5 })!;
    expect(r.triggerState).toBe(5);
    expect(r.text).toBe('y2 AND y0');
    expect(asyncResetLogic({ width: 3, direction: 'up' })).toBeNull();
    const d = asyncResetLogic({ width: 3, direction: 'down', modulus: 5 })!;
    expect(d.triggerState).toBe(7);
    expect(d.resetTo).toBe(4);
    expect(d.presetBits).toEqual([2]);
    expect(d.clearBits).toEqual([1, 0]);
  });

  it('ripple MOD 8: 011 -> 100 shows false counts', () => {
    const r = simulateAsyncCounter({ width: 3, direction: 'up' }, 8, 0);
    expect(r.states).toEqual(['000', '001', '010', '011', '100', '101', '110', '111', '000']);
    expect(r.rows[3]!.ripple).toEqual(['010', '000', '100']);
    expect(r.rows[0]!.ripple).toEqual(['001']);
    expect(r.rows[7]!.ripple).toEqual(['110', '100', '000']);
  });

  it('MOD 5 up: transient state 5 then reset to 0', () => {
    const r = simulateAsyncCounter({ width: 3, direction: 'up', modulus: 5 }, 6);
    expect(r.states).toEqual(['000', '001', '010', '011', '100', '000', '001']);
    expect(r.rows[4]!.transient).toBe('101');
    expect(r.rows[4]!.ripple).toEqual(['101']);
    expect(r.rows[4]!.after).toBe('000');
    expect(r.rows[0]!.transient).toBeNull();
  });

  it('down counter: borrow ripples through the complemented outputs', () => {
    const r = simulateAsyncCounter({ width: 3, direction: 'down' }, 3, 0);
    expect(r.states).toEqual(['000', '111', '110', '101']);
    expect(r.rows[0]!.ripple).toEqual(['001', '011', '111']);
    const m = simulateAsyncCounter({ width: 3, direction: 'down', modulus: 5 }, 6);
    expect(m.states).toEqual(['100', '011', '010', '001', '000', '100', '011']);
    expect(m.rows[4]!.transient).toBe('111');
  });

  it('property: async result equals the ideal sequence for every k, both directions', () => {
    for (let k = 2; k <= 16; k++) {
      const n = Math.max(1, Math.ceil(Math.log2(k)));
      for (const direction of ['up', 'down'] as const) {
        const r = simulateAsyncCounter({ width: n, direction, modulus: k }, 3 * k);
        const exp = counterSequence(k, direction, direction === 'up' ? 0 : k - 1, 3 * k + 1);
        expect(r.states.map((x) => parseInt(x, 2))).toEqual(exp);
        // ripple never skips: each intermediate state differs from the previous by one bit
        for (const row of r.rows) {
          let prev = parseInt(row.before, 2);
          for (const st of row.ripple) {
            const v = parseInt(st, 2);
            expect((prev ^ v).toString(2).replace(/0/g, '').length).toBe(1);
            prev = v;
          }
        }
      }
    }
  });

  it('property: async reset logic fires first exactly at k', () => {
    for (let k = 3; k < 16; k++) {
      if ((k & (k - 1)) === 0) continue;
      const r = asyncResetLogic({ width: 4, direction: 'up', modulus: k })!;
      const mask = r.andBits.reduce((m, i) => m | (1 << i), 0);
      for (let v = 0; v < k; v++) expect((v & mask) === mask).toBe(false);
      expect((k & mask) === mask).toBe(true);
    }
  });
});

describe('interconnection', () => {
  const mux: InterconnectNet = { scheme: 'mux', registers: 4, fixedDest: 3 };
  const dec: InterconnectNet = { scheme: 'decoder', registers: 5, fixedSource: 1 };
  const mesh: InterconnectNet = { scheme: 'mesh', registers: 3 };
  const bus: InterconnectNet = { scheme: 'bus', registers: 4 };

  it('MUX: source select in binary, load of the fixed destination', () => {
    const s = interconnectControl(mux, [{ from: 2, to: 3 }]);
    expect(s.sel).toBe('10');
    expect(s.load).toEqual([0, 0, 0, 1]);
    expect(() => interconnectControl(mux, [{ from: 2, to: 1 }])).toThrow();
    expect(interconnectControl(mux, []).load).toEqual([0, 0, 0, 0]);
  });

  it('decoder: 3 select bits for 5 registers, global write', () => {
    const s = interconnectControl(dec, [{ from: 1, to: 4 }]);
    expect(s.dec).toBe('100');
    expect(s.write).toBe(1);
    expect(s.load).toEqual([0, 0, 0, 0, 1]);
    expect(() => interconnectControl(dec, [{ from: 0, to: 4 }])).toThrow();
  });

  it('mesh: parallel transfers with one MUX per destination (rotation of 3 registers)', () => {
    const t: Transfer[] = [
      { from: 0, to: 1 },
      { from: 1, to: 2 },
      { from: 2, to: 0 },
    ];
    const s = interconnectControl(mesh, t);
    expect(s.meshSel).toEqual(['10', '00', '01']);
    const r = simulateTransfers(mesh, ['001', '010', '100'], [t, t]);
    expect(r.states[1]).toEqual(['100', '001', '010']);
    expect(r.states[2]).toEqual(['010', '100', '001']);
    expect(() =>
      interconnectControl(mesh, [
        { from: 0, to: 1 },
        { from: 2, to: 1 },
      ]),
    ).toThrow();
  });

  it('bus: one source per cycle, several destinations allowed, conflicts detected', () => {
    const s = interconnectControl(bus, [
      { from: 2, to: 0 },
      { from: 2, to: 3 },
    ]);
    expect(s.da).toEqual([0, 0, 1, 0]);
    expect(s.load).toEqual([1, 0, 0, 1]);
    expect(() =>
      interconnectControl(bus, [
        { from: 1, to: 0 },
        { from: 2, to: 3 },
      ]),
    ).toThrow();
    expect(() => decodeControl(bus, { ...s, da: [1, 0, 1, 0] })).toThrow(/Conflitto/);
  });

  it('simulateTransfers: contents after each clock', () => {
    const r = simulateTransfers(
      mux,
      ['0001', '0010', '0100', '1000'],
      [[{ from: 0, to: 3 }], [], [{ from: 1, to: 3 }]],
    );
    expect(r.states.map((x) => x[3])).toEqual(['1000', '0001', '0001', '0010']);
    expect(r.cycles[0]!.signals.sel).toBe('00');
    expect(r.cycles[2]!.signals.sel).toBe('01');
    expect(() => simulateTransfers(mux, ['0', '1'], [])).toThrow();
  });

  it('property: decodeControl(interconnectControl(t)) = t for every scheme', () => {
    const rnd = mulberry32(3);
    for (let it = 0; it < 200; it++) {
      const N = 2 + Math.floor(rnd() * 7);
      const pick = (): number => Math.floor(rnd() * N);
      const src = pick();
      const dst = pick();
      const nets: [InterconnectNet, Transfer[]][] = [
        [
          { scheme: 'fixed', registers: N, fixedSource: src, fixedDest: dst },
          [{ from: src, to: dst }],
        ],
        [{ scheme: 'mux', registers: N, fixedDest: dst }, [{ from: src, to: dst }]],
        [{ scheme: 'decoder', registers: N, fixedSource: src }, [{ from: src, to: dst }]],
        [{ scheme: 'bus', registers: N }, [{ from: src, to: dst }]],
        [
          { scheme: 'mesh', registers: N },
          Array.from({ length: N }, (_, to) => ({ from: pick(), to })).filter(() => rnd() < 0.6),
        ],
      ];
      for (const [net, t] of nets) {
        const back = decodeControl(net, interconnectControl(net, t));
        const key = (x: Transfer[]): string[] => x.map((y) => `${y.from}>${y.to}`).sort();
        expect(key(back)).toEqual(key(t));
      }
    }
  });

  it('decode errors', () => {
    const s = interconnectControl(mux, [{ from: 0, to: 3 }]);
    expect(() => decodeControl(mux, { ...s, sel: '11' })).not.toThrow();
    const d = interconnectControl(dec, [{ from: 1, to: 0 }]);
    expect(() => decodeControl(dec, { ...d, dec: '111' })).toThrow(/non indica/);
    expect(decodeControl(dec, { ...d, write: 0 })).toEqual([]);
  });
});
