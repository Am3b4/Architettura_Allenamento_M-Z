import { describe, expect, it } from 'vitest';
import {
  canonical,
  checkOnly,
  costForm,
  equivalent,
  functionFromExpr,
  parseBool,
  truthTable,
} from '../../src/engine/bool';
import { minimizePos, minimizeSop } from '../../src/engine/minimize';
import md from './bool.universali.md?raw';

const P = (s: string) => {
  const r = parseBool(s);
  if (!r.ok) throw new Error(`parse: ${s}`);
  return r.value;
};
const eq = (a: string, b: string) => equivalent(P(a), P(b)).equivalent;
const gates = (s: string, g: string) => {
  const seen = new Set<string>();
  for (let i = s.indexOf(`${g}(`); i >= 0; i = s.indexOf(`${g}(`, i + 1)) {
    let d = 0;
    let j = i + g.length;
    do {
      if (s[j] === '(') d++;
      if (s[j] === ')') d--;
      j++;
    } while (d > 0);
    seen.add(s.slice(i, j));
  }
  return seen.size;
};

describe('bool.universali (valori verificati col motore)', () => {
  it('ogni espressione b: si legge col parser', () => {
    const all = [...md.matchAll(/`b:([^`]+)`/g)].map((m) => m[1]!);
    expect(all.length).toBeGreaterThan(30);
    for (const s of all) expect(parseBool(s).ok, s).toBe(true);
  });

  it('tabelle NOT/AND/OR con soli NAND e soli NOR', () => {
    const rows = [...md.matchAll(/^\| (NOT|AND|OR) `b:([^`]+)` \| `b:([^`]+)` \| (\d) \|$/gm)];
    expect(rows.length).toBe(6);
    for (const m of rows) {
      const impl = m[3]!;
      const op: 'nand' | 'nor' = impl.includes('NAND') ? 'nand' : 'nor';
      expect(checkOnly(P(impl), op).ok, impl).toBe(true);
      expect(eq(m[2]!, impl), impl).toBe(true);
      expect(gates(impl, op.toUpperCase())).toBe(Number(m[4]));
    }
  });

  it("esempio all-NAND: a'b + c", () => {
    const src = "a'b + c";
    const f = functionFromExpr(P(src));
    expect(minimizeSop(f).cost).toEqual({ terms: 2, literals: 3 });
    const net = 'NAND(NAND(NAND(a,a),b),NAND(c,c))';
    expect(md).toContain(`\`b:${net}\``);
    expect(eq(src, net)).toBe(true);
    expect(checkOnly(P(net), 'nand').ok).toBe(true);
    expect(gates(net, 'NAND')).toBe(4);
    expect(eq(src, "((a'b)'c')'")).toBe(true);
  });

  it("esempio all-NOR: (a + b')(c + d)(a + c')", () => {
    const src = "(a + b')(c + d)(a + c')";
    const f = functionFromExpr(P(src));
    expect(minimizePos(f).cost).toEqual({ terms: 3, literals: 6 });
    expect(costForm(P(src), 'pos')).toEqual({ terms: 3, literals: 6 });
    const net = 'NOR(NOR(a,NOR(b,b)),NOR(c,d),NOR(a,NOR(c,c)))';
    expect(md).toContain(`\`b:${net}\``);
    expect(eq(src, net)).toBe(true);
    expect(checkOnly(P(net), 'nor').ok).toBe(true);
    expect(gates(net, 'NOR')).toBe(6);
    expect(eq(src, "((a + b')' + (c + d)' + (a + c')')'")).toBe(true);
  });

  it('proprietà dello XOR/XNOR', () => {
    const pairs = [...md.matchAll(/^\| [^|]+ \| `b:([^`]+)` = `b:([^`]+)` .*\|$/gm)];
    expect(pairs.length).toBeGreaterThanOrEqual(7);
    for (const m of pairs) expect(eq(m[1]!, m[2]!), `${m[1]} = ${m[2]}`).toBe(true);
    // righe con due identità nella stessa cella
    expect(eq('a^0', 'a') && eq('a^1', "a'") && eq('a^a', '0') && eq("a^a'", '1')).toBe(true);
  });

  it('parità a tre variabili e forma minima', () => {
    const f = functionFromExpr(P('a^b^c'));
    expect(canonical(f).sopText).toBe('Σm(1,2,4,7)');
    expect(md).toContain('`Σm(1,2,4,7)`');
    expect(minimizeSop(f).cost).toEqual({ terms: 4, literals: 12 });
    expect(minimizePos(f).cost).toEqual({ terms: 4, literals: 12 });
  });

  it('XOR con 4 NAND', () => {
    const net = 'NAND(NAND(a,NAND(a,b)),NAND(b,NAND(a,b)))';
    expect(md).toContain(`\`b:${net}\``);
    expect(eq('a^b', net)).toBe(true);
    expect(checkOnly(P(net), 'nand').ok).toBe(true);
    expect(gates(net, 'NAND')).toBe(4);
    expect(truthTable(P(net)).values.join('')).toBe('0110');
  });
});
