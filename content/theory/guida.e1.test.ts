import { describe, expect, it } from 'vitest';
import { equivalent, formatBool, fromPatterns, parseBool } from '../../src/engine/bool';
import { validateNetlist } from '../../src/engine/circuit';
import {
  analyzeSequential,
  ffExcitation,
  fsmEquivalent,
  mooreToMealy,
  simulateFsm,
} from '../../src/engine/fsm';
import { minimizeSop } from '../../src/engine/minimize';
import type { MealyFsm, MooreFsm, Netlist, Tri } from '../../src/engine/types';
import { boolSnippets, P, structureRows, trySolutions } from './guide-test-utils';
import md from './guida.e1.md?raw';

type Bit = 0 | 1;

const has = (s: string) => expect(md, s).toContain(s);
const net = JSON.parse(/```netlist\n([\s\S]*?)\n```/.exec(md)![1]!) as Netlist;
const spec = JSON.parse(/```fsm\n([\s\S]*?)\n```/.exec(md)![1]!) as MealyFsm;
const CODE: Record<string, string> = { S0: '00', S1: '01', S2: '10' };
const VARS = ['y1', 'y0', 'x'];

/** Column of a pin over the 8 rows (y1 y0 x), with '-' on the unused code 11. */
function column(pin: (y: [Bit, Bit], next: [Bit, Bit]) => Tri): Tri[] {
  const byCode = Object.fromEntries(Object.entries(CODE).map(([s, c]) => [c, s]));
  return Array.from({ length: 8 }, (_, i) => {
    const code = `${(i >> 2) & 1}${(i >> 1) & 1}`;
    const st = byCode[code];
    if (!st) return '-';
    const nx = CODE[spec.next[st]![String(i & 1)]!]!;
    return pin(
      [Number(code[0]) as Bit, Number(code[1]) as Bit],
      [Number(nx[0]) as Bit, Number(nx[1]) as Bit],
    );
  });
}
const minimal = (col: Tri[]) =>
  formatBool(
    fromPatterns(
      minimizeSop({
        vars: VARS,
        on: col.flatMap((t, i) => (t === 1 ? [i] : [])),
        dc: col.flatMap((t, i) => (t === '-' ? [i] : [])),
      }).solutions[0]!,
      VARS,
      'sop',
    ),
  );

describe('guida.e1 (valori verificati col motore)', () => {
  it('ogni espressione b: si legge col parser e le figure sono valide', () => {
    for (const s of boolSnippets(md)) expect(parseBool(s).ok, s).toBe(true);
    expect(validateNetlist(net)).toEqual([]);
  });

  it('la struttura riporta le parti e i punti della rubrica E1', () => {
    for (const row of structureRows('E1')) has(row);
  });

  it('esempio base: due 1 consecutivi con un FF D', () => {
    const fsm: MealyFsm = {
      kind: 'mealy',
      states: ['0', '1'],
      inputs: ['0', '1'],
      initial: '0',
      next: { '0': { '0': '0', '1': '1' }, '1': { '0': '0', '1': '1' } },
      output: { '0': { '0': '0', '1': '0' }, '1': { '0': '0', '1': '1' } },
    };
    expect(simulateFsm(fsm, '0', '0111'.split('')).outputs.join('')).toBe('0011');
    for (const y of ['0', '1']) for (const x of ['0', '1']) expect(fsm.next[y]![x]).toBe(x);
  });

  it('esempio d’esame: automa, tabella, equazioni e circuito', () => {
    expect(simulateFsm(spec, 'S0', '10101'.split('')).outputs.join('')).toBe('00101');
    has("l'uscita è 00101");
    // Tabella codificata.
    for (let i = 0; i < 6; i++) {
      const code = `${(i >> 2) & 1}${(i >> 1) & 1}`;
      const st = Object.keys(CODE).find((s) => CODE[s] === code)!;
      const x = String(i & 1);
      const nx = CODE[spec.next[st]![x]!]!;
      const z = spec.output[st]![x]!;
      has(
        `| ${i} | ${code[0]} ${code[1]} ${x} | ${st} | ${nx[0]} ${nx[1]} | ${z} | ${nx[0]} | ${nx[1]} |`,
      );
    }
    expect(minimal(column((_, n) => n[0]))).toBe("y0x'");
    expect(minimal(column((_, n) => n[1]))).toBe('x');
    // Il circuito disegnato realizza l'automa specificato.
    const a = analyzeSequential(net);
    expect(fsmEquivalent(spec, a.fsm).equivalent).toBe(true);
    expect(equivalent(a.outputEq['z']!, P('y1x')).equivalent).toBe(true);
  });

  it('esercizi «Prova tu»', () => {
    const [s1, s2, s3] = trySolutions(md);
    const r110: MealyFsm = {
      kind: 'mealy',
      states: ['S0', 'S1', 'S2'],
      inputs: ['0', '1'],
      initial: 'S0',
      next: {
        S0: { '0': 'S0', '1': 'S1' },
        S1: { '0': 'S0', '1': 'S2' },
        S2: { '0': 'S0', '1': 'S2' },
      },
      output: {
        S0: { '0': '0', '1': '0' },
        S1: { '0': '0', '1': '0' },
        S2: { '0': '1', '1': '0' },
      },
    };
    expect(simulateFsm(r110, 'S0', '0110110'.split('')).outputs.join('')).toBe('0001001');
    expect(s1).toContain('**0001001**');

    const jk = (k: 0 | 1, pin: 'J' | 'K') => column((y, n) => ffExcitation('JK', y[k], n[k])[pin]!);
    expect([
      minimal(jk(0, 'J')),
      minimal(jk(0, 'K')),
      minimal(jk(1, 'J')),
      minimal(jk(1, 'K')),
    ]).toEqual(["y0x'", '1', 'x', "x'"]);
    expect(s2).toContain("**J1 = `b:y0x'`**, **K1 = 1**, **J0 = `b:x`**, **K0 = `b:x'`**");

    const moore: MooreFsm = {
      kind: 'moore',
      states: ['S0', 'S1', 'S2', 'S3'],
      inputs: ['0', '1'],
      initial: 'S0',
      next: {
        S0: { '0': 'S0', '1': 'S1' },
        S1: { '0': 'S2', '1': 'S1' },
        S2: { '0': 'S0', '1': 'S3' },
        S3: { '0': 'S2', '1': 'S1' },
      },
      output: { S0: '0', S1: '0', S2: '0', S3: '1' },
    };
    expect(fsmEquivalent(spec, mooreToMealy(moore)).equivalent).toBe(true);
    for (const s of moore.states)
      expect(s3).toContain(
        `| ${s} (${moore.output[s]}) | ${moore.next[s]!['0']} | ${moore.next[s]!['1']} |`,
      );
  });
});
