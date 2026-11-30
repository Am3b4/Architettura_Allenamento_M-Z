import { describe, expect, it } from 'vitest';
import {
  canonical,
  costForm,
  equivalent,
  functionFromExpr,
  matchesFunction,
  parseBool,
  toPatterns,
} from '../../src/engine/bool';
import type { BoolFunction } from '../../src/engine/types';
import { checkMinimal, minimizePos, minimizeSop, primeImplicants } from '../../src/engine/minimize';
import md from './min.kmap.md?raw';

const P = (s: string) => {
  const r = parseBool(s);
  if (!r.ok) throw new Error(`parse: ${s}`);
  return r.value;
};
const gray = [0, 1, 3, 2];
const cell = (f: BoolFunction, i: number) =>
  f.dc.includes(i) ? '-' : f.on.includes(i) ? '1' : '0';

function map4(f: BoolFunction) {
  const rows = gray.map(
    (r) =>
      `| ${r.toString(2).padStart(2, '0')} | ${gray.map((c) => cell(f, (r << 2) | c)).join(' | ')} |`,
  );
  return rows.join('\n');
}
function map3(f: BoolFunction) {
  return [0, 1]
    .map((r) => `| ${r} | ${gray.map((c) => cell(f, (r << 2) | c)).join(' | ')} |`)
    .join('\n');
}

describe('min.kmap (valori verificati col motore)', () => {
  it('ogni espressione b: si legge col parser', () => {
    const all = [...md.matchAll(/`b:([^`]+)`/g)].map((m) => m[1]!);
    expect(all.length).toBeGreaterThan(15);
    for (const s of all) expect(parseBool(s).ok, s).toBe(true);
  });

  const g: BoolFunction = { vars: ['a', 'b', 'c', 'd'], on: [0, 2, 5, 7, 8, 10, 13], dc: [1, 15] };

  it('esempio 4 variabili: lista e mappa', () => {
    expect(md).toContain('`Σm(0,2,5,7,8,10,13) + d(1,15)`');
    expect(canonical(g).sopText).toBe('Σm(0,2,5,7,8,10,13) + d(1,15)');
    expect(md).toContain(map4(g));
  });

  it('esempio 4 variabili: primi, essenziali, SOP e POS minime', () => {
    const ms = minimizeSop(g);
    expect(ms.primes.slice().sort()).toEqual(['-0-0', '-1-1', '0-01', '000-']);
    expect(ms.essential.slice().sort()).toEqual(['-0-0', '-1-1']);
    expect(ms.cost).toEqual({ terms: 2, literals: 4 });
    const sop = "b'd' + bd";
    expect(md).toContain(`\`b:${sop}\``);
    expect(checkMinimal(P(sop), g, 'sop').minimal).toBe(true);
    expect(toPatterns(P(sop), g.vars, 'sop')!.slice().sort()).toEqual(['-0-0', '-1-1']);
    // implicanti non essenziali: a'c'd (celle 1,5) e a'b'c' (celle 0,1)
    expect(toPatterns(P("a'c'd"), g.vars, 'sop')).toEqual(['0-01']);
    expect(toPatterns(P("a'b'c'"), g.vars, 'sop')).toEqual(['000-']);
    const mp = minimizePos(g);
    expect(mp.cost).toEqual({ terms: 2, literals: 4 });
    const pos = "(b + d')(b' + d)";
    expect(md).toContain(`\`b:${pos}\``);
    expect(checkMinimal(P(pos), g, 'pos').minimal).toBe(true);
    expect(costForm(P(pos), 'pos')).toEqual({ terms: 2, literals: 4 });
    expect(matchesFunction(P(pos), g).equivalent).toBe(true);
    // gruppi di zeri letti: 4,6,12,14 -> b' + d ; 1,3,9,11 -> b + d'
    const on1 = functionFromExpr(P("b' + d"), g.vars).on;
    const on2 = functionFromExpr(P("b + d'"), g.vars).on;
    for (const z of [4, 6, 12, 14]) expect(on1.includes(z)).toBe(false);
    for (const z of [1, 3, 9, 11]) expect(on2.includes(z)).toBe(false);
    expect(g.on.some((m) => [4, 6, 12, 14, 3, 9, 11].includes(m))).toBe(false);
    // XNOR(b,d)
    expect(matchesFunction(P('XNOR(b,d)'), g).equivalent).toBe(true);
    expect(equivalent(P("(ab)'"), P("a' + b'")).equivalent).toBe(true);
    expect(equivalent(P("(ab')'"), P("a' + b")).equivalent).toBe(true);
    expect(primeImplicants(g).length).toBe(4);
  });

  it('mintermine della cella riga 11 colonna 01', () => {
    expect(parseInt('1101', 2)).toBe(13);
  });

  const h: BoolFunction = { vars: ['x', 'y', 'z'], on: [3, 4, 5], dc: [6, 7] };

  it("esempio 3 variabili con don't care", () => {
    expect(md).toContain('`Σm(3,4,5) + d(6,7)`');
    expect(canonical(h).sopText).toBe('Σm(3,4,5) + d(6,7)');
    expect(md).toContain(map3(h));
    const ms = minimizeSop(h);
    expect(ms.cost).toEqual({ terms: 2, literals: 3 });
    expect(ms.solutions.length).toBe(1);
    expect(md).toContain('`b:x + yz`');
    expect(checkMinimal(P('x + yz'), h, 'sop').minimal).toBe(true);
    const mp = minimizePos(h);
    expect(mp.cost).toEqual({ terms: 2, literals: 4 });
    for (const pos of ["(x + y)(y' + z)", '(x + y)(x + z)']) {
      expect(md).toContain(`\`b:${pos}\``);
      expect(checkMinimal(P(pos), h, 'pos').minimal, pos).toBe(true);
    }
    // le due coperture differiscono solo sui don't care
    expect(equivalent(P("(x + y)(y' + z)"), P('(x + y)(x + z)'), { dc: h.dc }).equivalent).toBe(
      true,
    );
    expect(equivalent(P("(x + y)(y' + z)"), P('(x + y)(x + z)')).equivalent).toBe(false);
    expect(functionFromExpr(P('x + yz'), h.vars).on).toEqual([3, 4, 5, 6, 7]);
  });
});
