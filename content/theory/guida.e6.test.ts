import { describe, expect, it } from 'vitest';
import { canonical, checkOnly, functionFromExpr, parseBool } from '../../src/engine/bool';
import { checkMinimal, minimizePos, minimizeSop } from '../../src/engine/minimize';
import { boolSnippets, eq, gateCount, P, structureRows, trySolutions } from './guide-test-utils';
import md from './guida.e6.md?raw';

const has = (s: string) => expect(md, s).toContain(s);
const fn = (s: string, vars = ['a', 'b', 'c']) => functionFromExpr(P(s), vars);

describe('guida.e6 (valori verificati col motore)', () => {
  it('ogni espressione b: si legge col parser', () => {
    const all = boolSnippets(md);
    expect(all.length).toBeGreaterThan(30);
    for (const s of all) expect(parseBool(s).ok, s).toBe(true);
  });

  it('la struttura riporta le parti e i pesi della rubrica E6', () => {
    for (const row of structureRows('E6')) has(row);
  });

  it('esempio base', () => {
    expect(eq("a + a'b", 'a + b')).toBe(true);
    const c = canonical(functionFromExpr(P('a + b'), ['a', 'b']));
    expect([c.minterms, c.maxterms]).toEqual([[1, 2, 3], [0]]);
    expect(eq('NAND(NAND(a,a),NAND(b,b))', 'a + b')).toBe(true);
  });

  it('esempio d’esame: ogni passo è equivalente e il risultato è minimo', () => {
    const steps = [
      "(a' + b)' + a'b' + bc + a'c",
      "ab' + a'b' + bc + a'c",
      "b' + bc + a'c",
      "b' + c + a'c",
      "b' + c",
    ];
    for (const s of steps) expect(eq(s, steps[0]!), s).toBe(true);
    const f = fn(steps[0]!);
    expect(checkMinimal(P("b' + c"), f, 'sop').minimal).toBe(true);
    const c = canonical(f);
    expect([c.minterms, c.maxterms]).toEqual([
      [0, 1, 3, 4, 5, 7],
      [2, 6],
    ]);
    has('**f = Σm(0, 1, 3, 4, 5, 7)**');
    has('**f = ΠM(2, 6)**');
    const nand = 'NAND(b,NAND(c,c))';
    const nor = 'NOR(NOR(NOR(b,b),c),NOR(NOR(b,b),c))';
    expect([eq(nand, "b' + c"), checkOnly(P(nand), 'nand').ok, gateCount(nand, 'NAND')]).toEqual([
      true,
      true,
      2,
    ]);
    expect([eq(nor, "b' + c"), checkOnly(P(nor), 'nor').ok, gateCount(nor, 'NOR')]).toEqual([
      true,
      true,
      3,
    ]);
  });

  it('esercizi «Prova tu»', () => {
    const [s1, s2, s3] = trySolutions(md);
    const start = "a'b'c + a'bc + ab'c";
    for (const s of ["a'c + ab'c", "c(a' + ab')", "c(a' + b')", "a'c + b'c"])
      expect(eq(s, start), s).toBe(true);
    expect(minimizeSop(fn(start)).cost).toEqual({ terms: 2, literals: 4 });
    expect(checkMinimal(P("a'c + b'c"), fn(start), 'sop').minimal).toBe(true);
    expect(s1).toContain("**`b:a'c + b'c`**");

    const g = canonical(fn("a + b'c"));
    expect([g.minterms, g.maxterms]).toEqual([
      [1, 4, 5, 6, 7],
      [0, 2, 3],
    ]);
    expect(s2).toContain('**Σm(1, 4, 5, 6, 7)**');
    expect(s2).toContain('**ΠM(0, 2, 3)**');

    const h = "ab + c'";
    const nand = 'NAND(NAND(a,b),c)';
    const nor = 'NOR(NOR(a,NOR(c,c)),NOR(b,NOR(c,c)))';
    expect(minimizePos(fn(h)).solutions[0]).toEqual(['-01', '0-1']);
    expect(eq("(a + c')(b + c')", h)).toBe(true);
    expect([eq(nand, h), checkOnly(P(nand), 'nand').ok, gateCount(nand, 'NAND')]).toEqual([
      true,
      true,
      2,
    ]);
    expect([eq(nor, h), checkOnly(P(nor), 'nor').ok, gateCount(nor, 'NOR')]).toEqual([
      true,
      true,
      4,
    ]);
    expect(s3).toContain(`**\`b:${nand}\`**`);
    expect(s3).toContain(`**\`b:${nor}\`**`);
  });
});
