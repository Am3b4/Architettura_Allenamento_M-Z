import { describe, expect, it } from 'vitest';
import { canonical, parseBool } from '../../src/engine/bool';
import { checkMinimal, minimizePos, minimizeSop } from '../../src/engine/minimize';
import type { BoolFunction } from '../../src/engine/types';
import { boolSnippets, P, structureRows, trySolutions } from './guide-test-utils';
import md from './guida.e2.md?raw';

const has = (s: string) => expect(md, s).toContain(s);
const F = (vars: string, on: number[], dc: number[] = []): BoolFunction => ({
  vars: vars.split(''),
  on,
  dc,
});
const minimal = (s: string, f: BoolFunction, form: 'sop' | 'pos') =>
  checkMinimal(P(s), f, form).minimal;
/** Data inputs of a MUX 4-a-1 with S1 S0 = first two variables, as 0/1/c/c'. */
const muxData = (f: BoolFunction) =>
  [0, 1, 2, 3].map((s) => {
    const v = [0, 1].map((c) => {
      const i = (s << 1) | c;
      return f.dc.includes(i) ? '-' : f.on.includes(i) ? '1' : '0';
    });
    const k = v.join('');
    return { '00': '0', '11': '1', '01': 'c', '10': "c'", '0-': '0', '-0': '0' }[k] ?? k;
  });

describe('guida.e2 (valori verificati col motore)', () => {
  it('ogni espressione b: si legge col parser', () => {
    for (const s of boolSnippets(md)) expect(parseBool(s).ok, s).toBe(true);
  });

  it('la struttura riporta le parti e i pesi della rubrica E2', () => {
    for (const row of structureRows('E2')) has(row);
  });

  it('esempio base: Σm(0,2,3,7)', () => {
    const f = F('abc', [0, 2, 3, 7]);
    expect(minimal("a'c' + bc", f, 'sop')).toBe(true);
    expect(minimizeSop(f).essential.sort()).toEqual(['-11', '0-0']);
    has('| 0 | 1 | 0 | 1 | 1 |');
    has('| 1 | 0 | 0 | 1 | 0 |');
  });

  it('esempio d’esame: numeri primi', () => {
    const f = F('abc', [2, 3, 5], [7]);
    expect(canonical(f).posText).toBe('ΠM(0,1,4,6) + d(7)');
    expect(minimal("a'b + ac", f, 'sop')).toBe(true);
    expect(minimal("(a + b)(a' + c)", f, 'pos')).toBe(true);
    expect(minimizeSop(f).cost).toEqual({ terms: 2, literals: 4 });
    expect(minimizePos(f).cost).toEqual({ terms: 2, literals: 4 });
    expect(muxData(f)).toEqual(['0', '1', 'c', '0']);
    has('| 1 | 0 | 1 | – | 0 |');
  });

  it('esercizi «Prova tu»', () => {
    const [s1, s2, s3] = trySolutions(md);
    const bcd = F('abcd', [5, 6, 7, 8, 9], [10, 11, 12, 13, 14, 15]);
    expect(canonical(bcd).sopText).toBe('Σm(5,6,7,8,9) + d(10,11,12,13,14,15)');
    expect(minimal('a + bd + bc', bcd, 'sop')).toBe(true);
    expect(minimizeSop(bcd).cost).toEqual({ terms: 3, literals: 5 });
    expect(s1).toContain('**`b:a + bd + bc`**');

    const base = F('abc', [0, 2, 3, 7]);
    expect(canonical(base).maxterms).toEqual([1, 4, 5, 6]);
    expect(minimal("(b + c')(a' + c)", base, 'pos')).toBe(true);
    expect(s2).toContain("**`b:(b + c')(a' + c)`**");

    expect(muxData(F('abc', [1, 2, 3, 6]))).toEqual(['c', '1', '0', "c'"]);
    expect(s3).toContain('**d0 = c**');
    expect(s3).toContain("**d3 = `b:c'`**");
  });
});
