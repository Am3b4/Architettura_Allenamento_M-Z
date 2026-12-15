// Esercizi «Prova tu» delle schede di teoria: ogni soluzione è ricalcolata dal motore.

import { describe, expect, it } from 'vitest';
import { canonical, checkOnly, functionFromExpr } from '../../src/engine/bool';
import { ffNext } from '../../src/engine/circuit';
import { asciiCode, hammingCorrect, hammingEncode, withParity } from '../../src/engine/codes';
import {
  allShortestSequences,
  analyzeSequential,
  excitationTable,
  fsmEquivalent,
  mooreToMealy,
  simulateFsm,
} from '../../src/engine/fsm';
import { minimizeFsm } from '../../src/engine/fsm-min';
import { encodeHalf, halfFromBits } from '../../src/engine/ieee754';
import { checkMinimal, minimizePos, minimizeSop } from '../../src/engine/minimize';
import {
  addBits,
  convertBase,
  fractionToBinary,
  fromBits,
  fromFixedPoint,
  rippleCarryAdd,
  toBits,
} from '../../src/engine/numbers';
import { asyncResetLogic, registerStep } from '../../src/engine/registers';
import type { BoolFunction, MealyFsm, MooreFsm, Netlist } from '../../src/engine/types';
import { cardMarkdown } from '../../src/ui/theory';
import { eq, gateCount, P, trySolutions } from './guide-test-utils';

const sols = (card: string) => trySolutions(cardMarkdown(card)!);
const bits = (v: number, n: number, enc: Parameters<typeof toBits>[2]) => {
  const r = toBits(v, n, enc);
  if (!r.ok) throw new Error(r.error);
  return r.value;
};
const fn = (s: string, vars = ['a', 'b', 'c']) => functionFromExpr(P(s), vars);
const minimal = (s: string, f: BoolFunction, form: 'sop' | 'pos') =>
  checkMinimal(P(s), f, form).minimal;

describe('«Prova tu» delle schede di teoria', () => {
  it('num.basi', () => {
    const [s1, s2, s3] = sols('num.basi');
    expect(convertBase('2024', 10, 2).result).toBe('11111101000');
    expect(convertBase('2024', 10, 16).result).toBe('7E8');
    expect(convertBase('2024', 10, 8).result).toBe('3750');
    for (const v of ['**11111101000**', '**7E8**', '**3750**']) expect(s1).toContain(v);
    expect(fractionToBinary(0.40625, 12)).toMatchObject({ bits: '01101', exact: true });
    expect(fractionToBinary(0.2, 6)).toMatchObject({ bits: '001100', exact: false });
    expect(fromFixedPoint('.001100')).toBe(0.1875);
    expect(s2).toContain('**0,01101**');
    expect(s2).toContain('**0,001100**');
    expect(s2).toContain('**0,1875**');
    const s = addBits('11001011', '01011100', 'unsigned');
    expect([s.bits, s.carryOut, s.value]).toEqual(['00100111', 1, 295 - 256]);
    expect(s3).toContain('**`00100111`**');
  });

  it('num.interi', () => {
    const [s1, s2, s3] = sols('num.interi');
    expect(bits(-100, 8, 'signMagnitude')).toBe('11100100');
    expect(bits(-100, 8, 'onesComplement')).toBe('10011011');
    expect(bits(-100, 8, 'twosComplement')).toBe('10011100');
    for (const v of ['**`11100100`**', '**`10011011`**', '**`10011100`**']) expect(s1).toContain(v);
    expect(fromBits('11100101', 'twosComplement')).toBe(-27);
    expect(bits(-27, 12, 'twosComplement')).toBe('111111100101');
    expect(s2).toContain('**−27**');
    expect(s2).toContain('**`111111100101`**');
    const t = addBits('011010', '001100', 'twosComplement');
    expect([t.bits, t.carryOut, t.overflow]).toEqual(['100110', 0, true]);
    expect(s3).toContain('**`100110`**');
    expect(s3).toContain('**overflow**');
  });

  it('num.ieee754', () => {
    const [s1, s2, s3] = sols('num.ieee754');
    expect(encodeHalf(0.1875)).toMatchObject({ hex: '0x3200', inexact: false });
    expect(s1).toContain('**`0x3200`**');
    expect(halfFromBits(0x5555).value).toBe(85.3125);
    expect(s2).toContain('**85,3125**');
    expect(encodeHalf(2049)).toMatchObject({ hex: '0x6800', value: 2048, inexact: true });
    expect(s3).toContain('**`0x6800`**');
    expect(s3).toContain('**2048**');
  });

  it('cod', () => {
    const [s1, s2, s3] = sols('cod');
    expect(asciiCode('C')).toBe('1000011');
    expect(withParity('1000011', 'even')).toBe('10000111');
    expect(withParity('1000011', 'odd')).toBe('10000110');
    expect(s1).toContain('**`10000111`**');
    expect(s1).toContain('**`10000110`**');
    expect(hammingEncode('1011')).toBe('0110011');
    expect(s2).toContain('**`0110011`**');
    const c = hammingCorrect('1110011');
    expect([c.syndrome, c.corrected, c.data]).toEqual([1, '0110011', '1011']);
    expect(s3).toContain('Sindrome **1**');
    expect(s3).toContain('**`0110011`**');
    expect(s3).toContain('**`1011`**');
  });

  it('bool.alg', () => {
    const [s1, s2, s3] = sols('bool.alg');
    expect(eq("ab + ab' + a'b", 'a + b')).toBe(true);
    expect(minimal('a + b', fn("ab + ab' + a'b"), 'sop')).toBe(true);
    expect(s1).toContain('**`b:a + b`**');
    expect(eq("(a + b'c)'", "a'(b + c')")).toBe(true);
    expect(eq("a(b' + c)", "a'(b + c')")).toBe(false);
    expect(s2).toContain("**`b:a(b' + c)`**");
    expect(s2).toContain("**`b:a'(b + c')`**");
    expect(eq("a'b + bc + ac", "a'b + ac")).toBe(true);
    expect(minimal("a'b + ac", fn("a'b + bc + ac"), 'sop')).toBe(true);
    expect(s3).toContain("**`b:a'b + ac`**");
  });

  it('bool.forme', () => {
    const [s1, s2, s3] = sols('bool.forme');
    const c = canonical(fn("a'b' + bc'"));
    expect([c.sopText, c.posText]).toEqual(['Σm(0,1,2,6)', 'ΠM(3,4,5,7)']);
    expect(s1).toContain('**Σm(0,1,2,6)**');
    expect(s1).toContain('**ΠM(3,4,5,7)**');
    expect(canonical(fn("abc'")).minterms).toEqual([6]);
    expect(canonical(fn("a' + b + c'")).maxterms).toEqual([5]);
    expect(s2).toContain("**`b:abc'`**");
    expect(s2).toContain("**`b:a' + b + c'`**");
    const f: BoolFunction = { vars: ['a', 'b', 'c'], on: [1, 3, 5, 6], dc: [] };
    expect(canonical(f).posText).toBe('ΠM(0,2,4,7)');
    expect(
      eq("(a + b + c)(a + b' + c)(a' + b + c)(a' + b' + c')", "a'b'c + a'bc + ab'c + abc'"),
    ).toBe(true);
    expect(s3).toContain('**ΠM(0,2,4,7)**');
  });

  it('bool.universali', () => {
    const [s1, s2, s3] = sols('bool.universali');
    const nand = 'NAND(NAND(a,NAND(b,b)),NAND(c,c))';
    expect([eq(nand, "ab' + c"), checkOnly(P(nand), 'nand').ok, gateCount(nand, 'NAND')]).toEqual([
      true,
      true,
      4,
    ]);
    expect(s1).toContain(`**\`b:${nand}\`**`);
    const nor = 'NOR(NOR(a,b),NOR(NOR(a,a),c))';
    expect([
      eq(nor, "(a + b)(a' + c)"),
      checkOnly(P(nor), 'nor').ok,
      gateCount(nor, 'NOR'),
    ]).toEqual([true, true, 4]);
    expect(s2).toContain(`**\`b:${nor}\`**`);
    expect(eq("(a^b)'", "a'b' + ab")).toBe(true);
    expect(eq("a^a'^b", "b'")).toBe(true);
    expect(s3).toContain("**`b:a'b' + ab`**");
    expect(s3).toContain("**`b:b'`**");
  });

  it('min.kmap', () => {
    const [s1, s2, s3] = sols('min.kmap');
    const g: BoolFunction = { vars: ['a', 'b', 'c', 'd'], on: [1, 3, 5, 7, 9, 11], dc: [] };
    expect(minimal("a'd + b'd", g, 'sop')).toBe(true);
    expect(minimizeSop(g).cost).toEqual({ terms: 2, literals: 4 });
    expect(s1).toContain("**`b:a'd + b'd`**");
    expect(minimal("d(a' + b')", g, 'pos')).toBe(true);
    expect(minimizePos(g).cost).toEqual({ terms: 2, literals: 3 });
    expect(s2).toContain("**`b:d(a' + b')`**");
    const h: BoolFunction = { vars: ['x', 'y', 'z'], on: [0, 4, 5], dc: [1, 7] };
    expect(minimal("y'", h, 'sop')).toBe(true);
    expect(minimal("y'", h, 'pos')).toBe(true);
    expect(s3).toContain("**`b:y'`**");
  });

  it('comb', () => {
    const [s1, s2, s3] = sols('comb');
    expect(eq("NAND(NAND(a,b),NAND(a',c))", "ab + a'c")).toBe(true);
    expect(s1).toContain("**`b:ab + a'c`**");
    const maj: BoolFunction = { vars: ['a', 'b', 'c'], on: [3, 5, 6, 7], dc: [] };
    expect(minimal('ab + ac + bc', maj, 'sop')).toBe(true);
    expect(s2).toContain('**Σm(3,5,6,7)**');
    expect(s2).toContain('**`b:ab + ac + bc`**');
    const r = rippleCarryAdd('1011', '0110', 0);
    expect([r.carriesOut, r.sum, r.overflow]).toEqual(['1110', '0001', false]);
    expect(s3).toContain('**`1110`**');
    expect(s3).toContain('**S = `0001`**');
  });

  it('msi', () => {
    const [s1, s2, s3] = sols('msi');
    expect(canonical(fn("a'b'c + ab'c' + abc'")).minterms).toEqual([1, 4, 6]);
    expect(s1).toContain('**y1 + y4 + y6**');
    // MUX 4-a-1: f = a'b'c' + a'bc + ab'c + abc' (d0 = c', d1 = c, d2 = c, d3 = c').
    const mux = "a'b'c' + a'bc + ab'c + abc'";
    expect(canonical(fn(mux)).minterms).toEqual([0, 3, 5, 6]);
    expect(eq(mux, "(a^b^c)'")).toBe(true);
    expect(s2).toContain("d0 = `b:c'`");
    expect(s2).toContain('d1 = c');
    const words = [0, 1, 2, 3].map((x) => (x * x).toString(2).padStart(4, '0'));
    expect(s3).toContain('**4 × 4**');
    expect(words).toEqual(['0000', '0001', '0100', '1001']);
    for (const [i, w] of words.entries()) expect(s3).toContain(`${i} → \`${w}\``);
  });

  it('ff', () => {
    const [s1, s2, s3] = sols('ff');
    let q: 0 | 1 = 0;
    const out: number[] = [];
    for (const [J, K] of [
      [1, 0],
      [1, 1],
      [0, 0],
      [0, 1],
      [1, 1],
    ] as [0 | 1, 0 | 1][]) {
      q = ffNext('JK', { J, K }, q);
      out.push(q);
    }
    expect(out).toEqual([1, 0, 0, 0, 1]);
    expect(s1).toContain('**1, 0, 0, 0, 1**');
    const row = (type: 'T' | 'JK', from: number, to: number) =>
      excitationTable(type).rows.find((r) => r.q === from && r.qNext === to)!;
    expect(row('T', 0, 1).pins).toEqual({ T: 1 });
    expect(row('T', 1, 1).pins).toEqual({ T: 0 });
    expect(row('T', 1, 0).pins).toEqual({ T: 1 });
    expect(row('JK', 0, 1).pins).toEqual({ J: 1, K: '-' });
    expect(row('JK', 1, 1).pins).toEqual({ J: '-', K: 0 });
    expect(row('JK', 1, 0).pins).toEqual({ J: '-', K: 1 });
    expect(s2).toContain('| 0 → 1 | 1 | 1 – |');
    expect(s2).toContain('| 1 → 1 | 0 | – 0 |');
    expect(s2).toContain('| 1 → 0 | 1 | – 1 |');
    for (const J of [0, 1] as const)
      for (const K of [0, 1] as const)
        for (const Q of [0, 1] as const)
          expect(ffNext('D', { D: (J & (1 - Q)) | ((1 - K) & Q) ? 1 : 0 }, Q)).toBe(
            ffNext('JK', { J, K }, Q),
          );
    expect(s3).toContain("**D = `b:JQ' + K'Q`**");
  });

  it('fsm', () => {
    const [s1, s2, s3] = sols('fsm');
    const mealy: MealyFsm = {
      kind: 'mealy',
      states: ['A', 'B'],
      inputs: ['0', '1'],
      initial: 'A',
      next: { A: { '0': 'B', '1': 'A' }, B: { '0': 'B', '1': 'A' } },
      output: { A: { '0': '0', '1': '0' }, B: { '0': '0', '1': '1' } },
    };
    expect(simulateFsm(mealy, 'A', '0101'.split('')).outputs.join('')).toBe('0101');
    expect(s1).toContain('**0101**');
    const moore: MooreFsm = {
      kind: 'moore',
      states: ['A0', 'B', 'A1'],
      inputs: ['0', '1'],
      initial: 'A0',
      next: {
        A0: { '0': 'B', '1': 'A0' },
        B: { '0': 'B', '1': 'A1' },
        A1: { '0': 'B', '1': 'A0' },
      },
      output: { A0: '0', B: '0', A1: '1' },
    };
    expect(fsmEquivalent(mealy, mooreToMealy(moore)).equivalent).toBe(true);
    for (const s of moore.states)
      expect(s2).toContain(
        `| ${s} (${moore.output[s]}) | ${moore.next[s]!['0']} | ${moore.next[s]!['1']} |`,
      );
    const pqr: MealyFsm = {
      kind: 'mealy',
      states: ['P', 'Q', 'R'],
      inputs: ['0', '1'],
      initial: 'P',
      next: { P: { '0': 'Q', '1': 'R' }, Q: { '0': 'P', '1': 'Q' }, R: { '0': 'P', '1': 'R' } },
      output: { P: { '0': '0', '1': '0' }, Q: { '0': '1', '1': '0' }, R: { '0': '1', '1': '0' } },
    };
    expect(minimizeFsm(pqr).classes).toEqual([['P'], ['Q', 'R']]);
    expect(s3).toContain('**Q ≡ R**');
    expect(s3).toContain('**2 stati**');
  });

  it('seq', () => {
    const [s1, s2, s3] = sols('seq');
    const net = [...cardMarkdown('seq')!.matchAll(/```netlist\n([\s\S]*?)```/g)].map(
      (m) => JSON.parse(m[1]!) as Netlist,
    )[0]!;
    const a = analyzeSequential(net);
    expect(a.fsm.initial).toBe('01');
    expect(allShortestSequences(a.fsm, '01', '10')).toEqual([['0']]);
    expect(s1).toContain('**A = 0**');
    expect(Math.ceil(Math.log2(5))).toBe(3);
    expect(s2).toContain('**3 FF**');
    expect(s2).toContain('**3 codici**');
    for (const y of [0, 1] as const)
      for (const x of [0, 1] as const) expect(ffNext('T', { T: (y ^ x) as 0 | 1 }, y)).toBe(x);
    expect(s3).toContain('**T = `b:y^x`**');
  });

  it('reg', () => {
    const [s1, s2, s3] = sols('reg');
    expect(registerStep('1011', { op: 'shiftRight', serialIn: 0 }).next).toBe('0101');
    expect(registerStep('1011', { op: 'shiftLeft', serialIn: 1 }).next).toBe('0111');
    expect(registerStep('1011', { op: 'rotateRight' }).next).toBe('1101');
    for (const v of ['**`0101`**', '**`0111`**', '**`1101`**']) expect(s1).toContain(v);
    expect(asyncResetLogic({ width: 4, direction: 'up', modulus: 10 })).toMatchObject({
      triggerState: 10,
      text: 'y3 AND y1',
      resetTo: 0,
    });
    expect(s2).toContain('**y3 AND y1**');
    expect(s3).toContain('**da_R2 = 1**');
    expect(s3).toContain('**in_R0 = in_R3 = 1**');
  });
});

describe('ogni scheda e ogni guida ha esercizi «Prova tu» con soluzione', () => {
  it('almeno tre esercizi per pagina, tutti con soluzione', async () => {
    const { CARDS } = await import('../topics');
    for (const c of CARDS) {
      const md = cardMarkdown(c.id)!;
      expect(md, c.id).toContain('## Prova tu {#prova-tu}');
      const s = trySolutions(md);
      expect(s.length, c.id).toBeGreaterThanOrEqual(3);
      for (const x of s) expect(x.trim().length, c.id).toBeGreaterThan(10);
    }
  });
});
