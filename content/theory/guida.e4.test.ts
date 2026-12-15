import { describe, expect, it } from 'vitest';
import { canonical, equivalent, functionFromTable, parseBool } from '../../src/engine/bool';
import { combTruthTable, extractExpr, validateNetlist } from '../../src/engine/circuit';
import { checkMinimal, minimizeSop } from '../../src/engine/minimize';
import type { Netlist } from '../../src/engine/types';
import { boolSnippets, eq, P, structureRows, trySolutions } from './guide-test-utils';
import md from './guida.e4.md?raw';

const has = (s: string) => expect(md, s).toContain(s);
const nets = [...md.matchAll(/```netlist\n([\s\S]*?)\n```/g)].map(
  (m) => JSON.parse(m[1]!) as Netlist,
);
const [baseNet, examNet, gatesNet] = nets as [Netlist, Netlist, Netlist];
const fnOf = (n: Netlist, out: string) => functionFromTable(combTruthTable(n, out));

describe('guida.e4 (valori verificati col motore)', () => {
  it('ogni espressione b: si legge col parser e le figure sono valide', () => {
    for (const s of boolSnippets(md)) expect(parseBool(s).ok, s).toBe(true);
    expect(nets).toHaveLength(3);
    for (const n of nets) expect(validateNetlist(n)).toEqual([]);
  });

  it('la struttura riporta le parti e i pesi della rubrica E4', () => {
    for (const row of structureRows('E4')) has(row);
  });

  it('esempio base: il MUX 2-a-1 è uno XOR', () => {
    expect(equivalent(extractExpr(baseNet, 'y'), P('a^b')).equivalent).toBe(true);
    expect(combTruthTable(baseNet, 'y').values).toEqual([0, 1, 1, 0]);
  });

  it('esempio d’esame: espressioni, tavola e SOP minime', () => {
    const f = fnOf(examNet, 'f');
    expect(equivalent(extractExpr(examNet, 'f'), P("a'bc + ab'c' + ab + a'c")).equivalent).toBe(
      true,
    );
    for (const s of ["a'c + ab'c' + ab", "a'c + a(b + c')", "a'c + ab + ac'", "a'c + ac' + ab"])
      expect(eq(s, "a'bc + ab'c' + ab + a'c"), s).toBe(true);
    expect(canonical(f).minterms).toEqual([1, 3, 4, 6, 7]);
    // Tavola: colonne Y, Z, f riga per riga.
    const y = (r: number) => [0, 0, 0, 1, 1, 0, 1, 1][r];
    const z = (r: number) => [0, 1, 0, 1, 0, 0, 0, 0][r];
    for (let r = 0; r < 8; r++) {
      const bits = r.toString(2).padStart(3, '0').split('').join(' ');
      const fv = combTruthTable(examNet, 'f').values[r];
      expect(fv).toBe(y(r)! | z(r)!);
      has(`| ${r} | ${bits} | ${y(r)} | ${z(r)} | ${fv} |`);
    }
    const sop = minimizeSop(f);
    expect(sop.cost).toEqual({ terms: 3, literals: 6 });
    expect(sop.solutions).toHaveLength(2);
    for (const s of ["a'c + ac' + ab", "a'c + ac' + bc"])
      expect(checkMinimal(P(s), f, 'sop').minimal, s).toBe(true);
  });

  it('esercizi «Prova tu»', () => {
    const [s1, s2, s3] = trySolutions(md);
    expect(equivalent(extractExpr(gatesNet, 'f'), P("abc'")).equivalent).toBe(true);
    expect(canonical(fnOf(gatesNet, 'f')).minterms).toEqual([6]);
    expect(s1).toContain("**`b:abc'`**");

    const pla: Netlist = {
      inputs: ['a', 'b', 'c'],
      outputs: ['f', 'g'],
      components: [
        {
          kind: 'pla',
          id: 'P1',
          inputs: ['a', 'b', 'c'],
          andPlane: ['11-', '0-1', '-00'],
          orPlane: [
            [0, 1],
            [1, 2],
          ],
          outputs: ['f', 'g'],
        },
      ],
    };
    expect(canonical(fnOf(pla, 'f')).minterms).toEqual([1, 3, 6, 7]);
    expect(canonical(fnOf(pla, 'g')).minterms).toEqual([0, 1, 3, 4]);
    expect(s2).toContain('**f = Σm(1, 3, 6, 7)**');
    expect(s2).toContain('**g = Σm(0, 1, 3, 4)**');

    const mux2: Netlist = {
      inputs: ['a', 'b', 'c'],
      outputs: ['f'],
      components: [
        { kind: 'gate', id: 'N1', type: 'not', inputs: ['c'], output: 'nc' },
        { kind: 'mux', id: 'M1', select: ['b'], data: ['c', 'nc'], output: 't' },
        { kind: 'mux', id: 'M2', select: ['a'], data: ['t', 'b'], output: 'f' },
      ],
    };
    const f3 = fnOf(mux2, 'f');
    expect(canonical(f3).minterms).toEqual([1, 2, 6, 7]);
    expect(equivalent(extractExpr(mux2, 'f'), P("a'b'c + a'bc' + ab")).equivalent).toBe(true);
    expect(minimizeSop(f3).cost).toEqual({ terms: 3, literals: 7 });
    expect(checkMinimal(P("a'b'c + bc' + ab"), f3, 'sop').minimal).toBe(true);
    expect(s3).toContain('**f = Σm(1, 2, 6, 7)**');
    expect(s3).toContain("**`b:a'b'c + bc' + ab`**");
  });
});
