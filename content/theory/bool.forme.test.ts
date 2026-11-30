import { describe, expect, it } from 'vitest';
import {
  canonical,
  equivalent,
  functionFromExpr,
  functionFromTable,
  isPos,
  isSop,
  parseBool,
} from '../../src/engine/bool';
import md from './bool.forme.md?raw';

const P = (s: string) => {
  const r = parseBool(s);
  if (!r.ok) throw new Error(`parse: ${s}`);
  return r.value;
};
const eq = (a: string, b: string) => equivalent(P(a), P(b)).equivalent;
const V = ['a', 'b', 'c'];
const bit = (i: number, k: number) => (i >> (2 - k)) & 1;
const mint = (i: number) => V.map((v, k) => (bit(i, k) ? v : `${v}'`)).join('*');
const maxt = (i: number) => '(' + V.map((v, k) => (bit(i, k) ? `${v}'` : v)).join(' + ') + ')';

describe('bool.forme (valori verificati col motore)', () => {
  it('ogni espressione b: si legge col parser', () => {
    const all = [...md.matchAll(/`b:([^`]+)`/g)].map((m) => m[1]!);
    expect(all.length).toBeGreaterThan(30);
    for (const s of all) expect(parseBool(s).ok, s).toBe(true);
  });

  it('forme normali citate', () => {
    expect(isSop(P("a'b + ac' + bc"))).toBe(true);
    expect(isPos(P("(a + b')(a' + c)"))).toBe(true);
    expect(isSop(P("(ab + c)(a' + d)"))).toBe(false);
    expect(isPos(P("(ab + c)(a' + d)"))).toBe(false);
  });

  it('tabella mintermini/maxtermini: ogni riga è corretta', () => {
    const rows = [...md.matchAll(/^\| (\d) \| ([01]{3}) \| `b:([^`]+)` \| `b:([^`]+)` \|$/gm)];
    expect(rows.length).toBe(8);
    for (const m of rows) {
      const i = Number(m[1]);
      expect(m[2]).toBe(i.toString(2).padStart(3, '0'));
      expect(eq(m[3]!, mint(i)), `m${i}`).toBe(true);
      expect(eq(m[4]!, maxt(i)), `M${i}`).toBe(true);
      // il maxtermine è il complemento del mintermine
      expect(eq(`(${m[4]!})'`, mint(i))).toBe(true);
      // il mintermine vale 1 solo nella sua riga
      const f = functionFromExpr(P(m[3]!), V);
      expect(f.on).toEqual([i]);
    }
  });

  it("esempio da espressione: a'b + c", () => {
    const c = canonical(functionFromExpr(P("a'b + c"), V));
    expect(c.minterms).toEqual([1, 2, 3, 5, 7]);
    expect(c.maxterms).toEqual([0, 4, 6]);
    expect(md).toContain(`\`${c.sopText}\``);
    expect(md).toContain(`\`${c.posText}\``);
    expect(eq("a'b'c + a'bc' + a'bc + ab'c + abc", "a'b + c")).toBe(true);
    expect(eq("(a + b + c)(a' + b + c)(a' + b' + c)", "a'b + c")).toBe(true);
    // passaggi intermedi
    expect(eq("a'b(c + c')", "a'bc + a'bc'")).toBe(true);
    expect(functionFromExpr(P("a'bc + a'bc'"), V).on).toEqual([2, 3]);
    expect(functionFromExpr(P("c(a + a')(b + b')"), V).on).toEqual([1, 3, 5, 7]);
    expect(c.minterms.length + c.maxterms.length).toBe(8);
  });

  it('esempio da tavola', () => {
    const values = [1, 0, 0, 1, 1, 1, 0, 0] as (0 | 1)[];
    const f = functionFromTable({ vars: V, values });
    const c = canonical(f);
    expect(c.sopText).toBe('Σm(0,3,4,5)');
    expect(c.posText).toBe('ΠM(1,2,6,7)');
    expect(md).toContain(`\`${c.sopText}\``);
    expect(md).toContain(`\`${c.posText}\``);
    values.forEach((v, i) => {
      const bits = i.toString(2).padStart(3, '0').split('').join(' | ');
      expect(md).toContain(`| ${bits} | ${v} |`);
    });
    const sop = c.minterms.map(mint).join(' + ');
    const pos = c.maxterms.map(maxt).join('');
    expect(eq("a'b'c' + a'bc + ab'c' + ab'c", sop)).toBe(true);
    expect(eq("(a + b + c')(a + b' + c)(a' + b' + c)(a' + b' + c')", pos)).toBe(true);
    expect(eq(sop, pos)).toBe(true);
  });
});
