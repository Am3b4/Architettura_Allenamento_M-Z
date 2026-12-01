import { describe, expect, it } from 'vitest';
import {
  canonical,
  equivalent,
  functionFromExpr,
  parseBool,
  truthTable,
} from '../../src/engine/bool';
import { evalExpr, extractExpr, simulateComb, validateNetlist } from '../../src/engine/circuit';
import type { BoolExpr, Netlist } from '../../src/engine/types';
import md from './msi.md?raw';

const P = (s: string): BoolExpr => {
  const r = parseBool(s);
  if (!r.ok) throw new Error(`parse: ${s}`);
  return r.value;
};
const eq = (a: string, b: string) => equivalent(P(a), P(b)).equivalent;
const bits = (i: number, n: number) => i.toString(2).padStart(n, '0').split('').map(Number);
const nets = [...md.matchAll(/```netlist\n([\s\S]*?)\n```/g)].map(
  (m) => JSON.parse(m[1]!) as Netlist,
);
const run = (n: Netlist, v: number[]) =>
  simulateComb(n, Object.fromEntries(n.inputs.map((s, i) => [s, v[i] as 0 | 1])));

describe('msi (valori verificati col motore)', () => {
  it('ogni espressione b: si legge col parser e i netlist sono validi', () => {
    const all = [...md.matchAll(/`b:([^`]+)`/g)].map((m) => m[1]!);
    expect(all.length).toBeGreaterThan(20);
    for (const s of all) expect(parseBool(s).ok, s).toBe(true);
    expect(nets).toHaveLength(3);
    expect(nets.length).toBeLessThanOrEqual(3);
    for (const n of nets) expect(validateNetlist(n)).toEqual([]);
  });

  it('decoder 2-a-4, codificatore, demux', () => {
    const dec = ["a'b'", "a'b", "ab'", 'ab'];
    dec.forEach((s, i) => {
      for (let r = 0; r < 4; r++)
        expect(evalExpr(P(s), { a: bits(r, 2)[0] as 0 | 1, b: bits(r, 2)[1] as 0 | 1 })).toBe(
          r === i ? 1 : 0,
        );
      expect(md).toContain(`\`b:${s}\``);
      expect(md).toContain(
        `| ${bits(i, 2).join(' | ')} | ${[0, 1, 2, 3].map((k) => (k === i ? 1 : 0)).join(' | ')} |`,
      );
    });
    expect(md).toContain("`b:ea'b'`");
    expect(eq("ea'b'", "a'b'e")).toBe(true);
    // codificatore 4-a-2 one-hot: p,q,r,s = indici 0..3
    for (let k = 0; k < 4; k++) {
      const env = { p: 0, q: 0, r: 0, s: 0 } as Record<string, 0 | 1>;
      env['pqrs'[k]!] = 1;
      expect(evalExpr(P('r + s'), env)).toBe(k >> 1);
      expect(evalExpr(P('q + s'), env)).toBe(k & 1);
    }
    expect(md).toContain('`b:r + s`');
    expect(md).toContain('`b:q + s`');
    // demux: y_i = d * [sel = i]
    const dem = ["da'b'", "da'b", "dab'", 'dab'];
    dem.forEach((s, i) => {
      expect(md).toContain(`| y${i} | \`b:${s}\` |`);
      for (let r = 0; r < 16; r++) {
        const [d, a, b] = [(r >> 2) & 1, (r >> 1) & 1, r & 1] as [0 | 1, 0 | 1, 0 | 1];
        expect(evalExpr(P(s), { d, a, b })).toBe(d && a * 2 + b === i ? 1 : 0);
      }
    });
  });

  it('MUX 4-a-1: funzione, residui, scelta dei selettori', () => {
    const F = truthTable(P('a'), ['a', 'b', 'c']).values.map((_, i) =>
      [1, 2, 3, 6].includes(i) ? 1 : 0,
    );
    const fn = { vars: ['a', 'b', 'c'], on: [1, 2, 3, 6], dc: [] };
    expect(canonical(fn).sopText).toBe('Σm(1,2,3,6)');
    F.forEach((v, i) => expect(md).toContain(`| ${[...bits(i, 3), v].join(' | ')} |`));
    // residui per ogni coppia di selettori
    const names = ['a', 'b', 'c'];
    const residuals = (sel: number[]) => {
      const rest = [0, 1, 2].find((i) => !sel.includes(i))!;
      return [0, 1, 2, 3].map((s) => {
        const r = [0, 1].map((x) => {
          const b = [0, 0, 0];
          b[sel[0]!] = s >> 1;
          b[sel[1]!] = s & 1;
          b[rest] = x;
          return F[b[0]! * 4 + b[1]! * 2 + b[2]!]!;
        });
        const t = r.join('');
        return t === '00' ? '0' : t === '11' ? '1' : t === '01' ? names[rest]! : `${names[rest]}'`;
      });
    };
    expect(residuals([0, 1])).toEqual(['c', '1', '0', "c'"]);
    expect(residuals([0, 2])).toEqual(['b', '1', 'b', '0']);
    expect(residuals([1, 2])).toEqual(['0', "a'", '1', "a'"]);
    expect(md).toContain("| `a, b` | c, 1, 0, c' |");
    expect(md).toContain('| `a, c` | b, 1, b, 0 |');
    expect(md).toContain("| `b, c` | 0, a', 1, a' |");
    // netlist del MUX
    const n = nets[0]!;
    for (let i = 0; i < 8; i++) expect(run(n, bits(i, 3))['f'], `riga ${i}`).toBe(F[i]);
    expect(equivalent(extractExpr(n, 'f'), P("a'c'b + a'c + ac'b")).equivalent).toBe(true);
    expect(md).toContain("`b:a'c'b + a'c + ac'b`");
    expect(eq("a'c + bc'", "a'c'b + a'c + ac'b")).toBe(true);
    expect(matchF("a'c + bc'")).toBe(true);
    // un solo MUX 2-a-1: selettore c, dati b e a'
    expect(md).toContain("`b:c'b + ca'`");
    expect(matchF("c'b + ca'")).toBe(true);
    function matchF(s: string) {
      return [0, 1, 2, 3, 4, 5, 6, 7].every(
        (i) =>
          evalExpr(P(s), {
            a: bits(i, 3)[0] as 0 | 1,
            b: bits(i, 3)[1] as 0 | 1,
            c: bits(i, 3)[2] as 0 | 1,
          }) === F[i],
      );
    }
    // alberi: 2^k - 1 MUX 2-a-1
    expect([2, 3].map((k) => 2 ** k - 1)).toEqual([3, 7]);
  });

  it('decoder + OR realizza Σm(1,2,3,6)', () => {
    const outs = [1, 2, 3, 6];
    const f = functionFromExpr(P("a'b'c + a'bc' + a'bc + abc'"), ['a', 'b', 'c']);
    expect(f.on).toEqual(outs);
  });

  it('ROM: numero di bit a 1 di un ingresso a 3 bit', () => {
    const n = nets[1]!; // ROM
    expect(n.components[0]!.kind).toBe('rom');
    for (let i = 0; i < 8; i++) {
      const want = bits(i, 3).reduce((s, b) => s + b, 0);
      const v = run(n, bits(i, 3));
      expect(v['u1']! * 2 + v['u0']!, `indirizzo ${i}`).toBe(want);
      expect(md).toContain(`| ${bits(i, 3).join('')} | ${bits(want, 2).join('')} |`);
    }
    const u1 = functionFromExpr(extractExpr(n, 'u1'), ['x2', 'x1', 'x0']);
    const u0 = functionFromExpr(extractExpr(n, 'u0'), ['x2', 'x1', 'x0']);
    expect(canonical(u1).sopText).toBe('Σm(3,5,6,7)');
    expect(canonical(u0).sopText).toBe('Σm(1,2,4,7)');
    expect(md).toContain('`u1 = Σm(3,5,6,7)`');
    expect(md).toContain('`u0 = Σm(1,2,4,7)`');
    expect(md).toContain('ROM 8 × 2 = 16 bit');
  });

  it('PLA: espressioni, tavola e prodotto condiviso', () => {
    const n = nets[2]!;
    const pla = n.components[0]!;
    expect(pla.kind).toBe('pla');
    if (pla.kind !== 'pla') return;
    const sh = pla.orPlane[0]!.filter((p) => pla.orPlane[1]!.includes(p));
    expect(sh).toEqual([2]);
    const prods = ["xz'", "x'y", 'z', "xy'"];
    pla.andPlane.forEach((p, i) => {
      expect(md).toContain(`| P${i} | \`${p}\` | \`b:${prods[i]}\` |`);
    });
    expect(eq("xz' + z", 'x + z')).toBe(true);
    expect(md).toContain("`b:xz' + z`");
    expect(md).toContain("`b:x'y + z + xy'`");
    expect(md).toContain('`b:x + z`');
    expect(equivalent(extractExpr(n, 'f'), P("xz' + z")).equivalent).toBe(true);
    expect(equivalent(extractExpr(n, 'g'), P("x'y + z + xy'")).equivalent).toBe(true);
    for (let i = 0; i < 8; i++) {
      const v = run(n, bits(i, 3));
      expect(md, `riga ${i}`).toContain(`| ${[...bits(i, 3), v['f'], v['g']].join(' | ')} |`);
    }
  });
});
