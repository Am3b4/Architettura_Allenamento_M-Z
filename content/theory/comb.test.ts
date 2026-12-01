import { describe, expect, it } from 'vitest';
import {
  canonical,
  equivalent,
  functionFromExpr,
  matchesFunction,
  parseBool,
  truthTable,
} from '../../src/engine/bool';
import type { BoolFunction } from '../../src/engine/types';
import { checkMinimal, minimizePos, minimizeSop } from '../../src/engine/minimize';
import { invertBits, rippleCarryAdd } from '../../src/engine/numbers';
import md from './comb.md?raw';

const P = (s: string) => {
  const r = parseBool(s);
  if (!r.ok) throw new Error(`parse: ${s}`);
  return r.value;
};
const eq = (a: string, b: string) => equivalent(P(a), P(b)).equivalent;
const bitsRow = (i: number, n: number) => i.toString(2).padStart(n, '0').split('');

describe('comb (valori verificati col motore)', () => {
  it('ogni espressione b: si legge col parser', () => {
    const all = [...md.matchAll(/`b:([^`]+)`/g)].map((m) => m[1]!);
    expect(all.length).toBeGreaterThan(15);
    for (const s of all) expect(parseBool(s).ok, s).toBe(true);
  });

  it('analisi: tavola con g1, g2, f', () => {
    const g1 = truthTable(P('NOR(a,b)'), ['a', 'b', 'c']).values;
    const g2 = truthTable(P('b^c'), ['a', 'b', 'c']).values;
    const f = truthTable(P('NAND(NOR(a,b),b^c)'), ['a', 'b', 'c']).values;
    for (let i = 0; i < 8; i++) {
      const row = [...bitsRow(i, 3), g1[i], g2[i], f[i]].join(' | ');
      expect(md, `riga ${i}`).toContain(`| ${row} |`);
    }
    expect(md).toContain('`b:NAND(NOR(a,b),b^c)`');
    for (const s of ["((a + b)'(b^c))'", "a + b + (b^c)'", "a + b + c'"]) {
      expect(md).toContain(`\`b:${s}\``);
      expect(eq('NAND(NOR(a,b),b^c)', s), s).toBe(true);
    }
    const fn = functionFromExpr(P('NAND(NOR(a,b),b^c)'));
    expect(canonical(fn).posText).toBe('ΠM(1)');
    expect(md).toContain('`ΠM(1)`');
    expect(minimizePos(fn).cost).toEqual({ terms: 1, literals: 3 });
    expect(minimizeSop(fn).cost).toEqual({ terms: 3, literals: 3 });
  });

  it("sintesi: negativo in modulo e segno con don't care", () => {
    const f: BoolFunction = { vars: ['s', 'p', 'q'], on: [5, 6, 7], dc: [4] };
    // valore in modulo e segno: s=1 e modulo != 0
    const neg = [5, 6, 7];
    for (let i = 0; i < 8; i++) {
      const s = i >> 2;
      const mod = i & 3;
      if (i === 4) continue;
      expect(f.on.includes(i), `riga ${i}`).toBe(s === 1 && mod !== 0);
    }
    expect(f.on).toEqual(neg);
    expect(canonical(f).sopText).toBe('Σm(5,6,7) + d(4)');
    expect(canonical(f).maxterms).toEqual([0, 1, 2, 3]);
    expect(md).toContain('`Σm(5,6,7) + d(4)`');
    expect(md).toContain('`ΠM(0,1,2,3)`');
    expect(minimizeSop(f).cost).toEqual({ terms: 1, literals: 1 });
    expect(minimizePos(f).cost).toEqual({ terms: 1, literals: 1 });
    expect(checkMinimal(P('s'), f, 'sop').minimal).toBe(true);
    expect(checkMinimal(P('s'), f, 'pos').minimal).toBe(true);
    // senza don't care
    const g: BoolFunction = { vars: ['s', 'p', 'q'], on: [5, 6, 7], dc: [] };
    expect(minimizeSop(g).cost).toEqual({ terms: 2, literals: 4 });
    expect(minimizePos(g).cost).toEqual({ terms: 2, literals: 3 });
    expect(checkMinimal(P('sp + sq'), g, 'sop').minimal).toBe(true);
    expect(checkMinimal(P('s(p + q)'), g, 'pos').minimal).toBe(true);
    for (const s of ['sp + sq', 's(p + q)', 's']) expect(md).toContain(`\`b:${s}\``);
  });

  it('half e full adder', () => {
    expect(eq('a^b', 'a^b')).toBe(true);
    const V = ['a', 'b', 'c'];
    const s = truthTable(P('a^b^c'), V).values;
    const r = truthTable(P('ab + ac + bc'), V).values;
    for (let i = 0; i < 8; i++) {
      const total = (i >> 2) + ((i >> 1) & 1) + (i & 1); // numero di ingressi a 1
      expect(s[i]).toBe(total % 2);
      expect(r[i]).toBe(total >= 2 ? 1 : 0);
      expect(md).toContain(`| ${[...bitsRow(i, 3), s[i], r[i]].join(' | ')} |`);
    }
    const fs = functionFromExpr(P('a^b^c'), V);
    const fr = functionFromExpr(P('ab + ac + bc'), V);
    expect(canonical(fs).sopText).toBe('Σm(1,2,4,7)');
    expect(canonical(fr).sopText).toBe('Σm(3,5,6,7)');
    expect(md).toContain('`Σm(1,2,4,7)`');
    expect(md).toContain('`Σm(3,5,6,7)`');
    expect(minimizeSop(fr).cost).toEqual({ terms: 3, literals: 6 });
    expect(checkMinimal(P('ab + ac + bc'), fr, 'sop').minimal).toBe(true);
    expect(eq('ab + c(a^b)', 'ab + ac + bc')).toBe(true);
    // half adder: s = a^b, r = ab su 2 bit
    expect(truthTable(P('a^b')).values.join('')).toBe('0110');
    expect(truthTable(P('ab')).values.join('')).toBe('0001');
  });

  it('comparatore a 2 bit', () => {
    const V = ['a', 'b', 'c', 'd'];
    const mk = (pred: (A: number, B: number) => boolean): BoolFunction => ({
      vars: V,
      on: Array.from({ length: 16 }, (_, i) => i).filter((i) => pred(i >> 2, i & 3)),
      dc: [],
    });
    const G = mk((A, B) => A > B);
    const E = mk((A, B) => A === B);
    const L = mk((A, B) => A < B);
    expect(canonical(E).sopText).toBe('Σm(0,5,10,15)');
    expect(md).toContain('`Σm(0,5,10,15)`');
    expect(matchesFunction(P('XNOR(a,c)XNOR(b,d)'), E).equivalent).toBe(true);
    expect(minimizeSop(G).cost).toEqual({ terms: 3, literals: 8 });
    expect(minimizeSop(L).cost).toEqual({ terms: 3, literals: 8 });
    for (const [s, fn] of [
      ["ac' + bc'd' + abd'", G],
      ["a'c + a'b'd + b'cd", L],
    ] as const) {
      expect(md).toContain(`\`b:${s}\``);
      expect(checkMinimal(P(s), fn, 'sop').minimal, s).toBe(true);
    }
    // mutua esclusione e copertura
    for (let i = 0; i < 16; i++)
      expect([G, E, L].filter((f) => f.on.includes(i)).length, `riga ${i}`).toBe(1);
  });

  it('ripple carry: esempi di somma e sottrazione a 4 bit', () => {
    const add = rippleCarryAdd('0111', '0101', 0);
    expect(add).toMatchObject({ sum: '1100', carriesOut: '0111', overflow: true });
    expect(md).toContain('`c4 c3 c2 c1 = 0111`, somma `S = 1100`');
    const sub = rippleCarryAdd('0110', invertBits('0011'), 1);
    expect(invertBits('0011')).toBe('1100');
    expect(sub).toMatchObject({ sum: '0011', carriesOut: '1100', carryOut: 1, overflow: false });
    expect(md).toContain('`c4 c3 c2 c1 = 1100`, somma `S = 0011`');
  });

  it('comparatore a 3 bit: G per enumerazione', () => {
    const vars = ['a2', 'a1', 'a0', 'b2', 'b1', 'b0'];
    const g = "a2 b2' + XNOR(a2,b2) a1 b1' + XNOR(a2,b2) XNOR(a1,b1) a0 b0'";
    expect(md).toContain(`\`b:${g}\``);
    const f = functionFromExpr(P(g), vars);
    const on = [];
    for (let m = 0; m < 64; m++) if (m >> 3 > (m & 7)) on.push(m);
    expect(f.on).toEqual(on);
    // esempio A = 101, B = 100
    expect(f.on).toContain(0b101100);
  });
});
