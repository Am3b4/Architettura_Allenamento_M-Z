import { describe, expect, it } from 'vitest';
import { equivalent, parseBool } from '../../src/engine/bool';
import { validateNetlist } from '../../src/engine/circuit';
import {
  analyzeSequential,
  characteristicTable,
  excitationTable,
  ffNext,
  simulateFsm,
} from '../../src/engine/fsm';
import type { FlipFlopType, Netlist } from '../../src/engine/types';
import md from './ff.md?raw';

type Bit = 0 | 1;
const P = (s: string) => {
  const r = parseBool(s);
  if (!r.ok) throw new Error(`parse: ${s}`);
  return r.value;
};
const eq = (a: string, b: string) => equivalent(P(a), P(b)).equivalent;
const row = (...c: (string | number)[]) => `| ${c.join(' | ')} |`;

describe('ff (valori verificati col motore)', () => {
  it('ogni espressione b: si legge col parser', () => {
    const all = [...md.matchAll(/`b:([^`]+)`/g)].map((m) => m[1]!);
    expect(all.length).toBeGreaterThan(8);
    for (const s of all) expect(parseBool(s).ok, s).toBe(true);
  });

  it('tabelle caratteristiche D, T, JK, SR', () => {
    for (const type of ['D', 'T', 'JK', 'SR'] as FlipFlopType[]) {
      const { rows } = characteristicTable(type);
      for (const r of rows) {
        const cells = [...Object.values(r.pins), r.q, r.qNext];
        expect(md, `${type} ${cells.join('')}`).toContain(row(...cells));
      }
    }
  });

  it('equazioni caratteristiche coerenti con il motore', () => {
    const eqs: Record<string, string> = {
      D: 'D',
      T: 'T^Q',
      JK: "JQ' + K'Q",
      SR: "S + R'Q",
    };
    for (const [type, expr] of Object.entries(eqs)) {
      const e = P(expr);
      for (const r of characteristicTable(type as FlipFlopType).rows) {
        if (r.qNext === '-') continue;
        const env = { ...r.pins, Q: r.q } as Record<string, Bit>;
        // valuta con la tavola: sostituisce le variabili
        const f = (x: string) => env[x] ?? 0;
        const val = evalExpr(expr, f);
        expect(val, `${type} ${JSON.stringify(env)}`).toBe(r.qNext);
        void e;
      }
    }
    expect(md).toContain("`b:TQ' + T'Q`");
    expect(eq("TQ' + T'Q", 'T^Q')).toBe(true);
    for (const s of ['T^Q', "JQ' + K'Q", "S + R'Q"]) expect(md).toContain(`\`b:${s}\``);
  });

  it('tabelle di eccitazione D, T, JK, SR', () => {
    for (const type of ['D', 'T', 'JK', 'SR'] as FlipFlopType[]) {
      const { pinNames, rows } = excitationTable(type);
      for (const r of rows) {
        const cells = [r.q, r.qNext, ...pinNames.map((p) => r.pins[p]!)];
        expect(md, `${type} ${cells.join('')}`).toContain(row(...cells));
        // coerenza: con gli ingressi scelti (don't care a 0/1 ammessi) si ottiene qNext
        const dcPins = pinNames.filter((p) => r.pins[p] === '-');
        for (let m = 0; m < 1 << dcPins.length; m++) {
          const pins: Record<string, Bit> = {};
          for (const p of pinNames) pins[p] = r.pins[p] === '-' ? 0 : (r.pins[p] as Bit);
          dcPins.forEach((p, k) => (pins[p] = ((m >> k) & 1) as Bit));
          if (type === 'SR' && pins['S'] === 1 && pins['R'] === 1) continue; // vietata
          expect(ffNext(type, pins, r.q), `${type} ${JSON.stringify(pins)}`).toBe(r.qNext);
        }
      }
    }
  });

  it('conversioni tra FF', () => {
    for (const q of [0, 1] as Bit[])
      for (const t of [0, 1] as Bit[]) {
        const want = ffNext('T', { T: t }, q);
        expect(ffNext('D', { D: (t ^ q) as Bit }, q), 'T da D').toBe(want);
        expect(ffNext('JK', { J: t, K: t }, q), 'T da JK').toBe(want);
      }
    for (const q of [0, 1] as Bit[])
      for (const d of [0, 1] as Bit[]) {
        expect(ffNext('JK', { J: d, K: (1 - d) as Bit }, q), 'D da JK').toBe(d);
        expect(ffNext('SR', { S: d, R: (1 - d) as Bit }, q), 'D da SR').toBe(d);
      }
    // JK con FF T: T = JQ' + KQ
    for (const q of [0, 1] as Bit[])
      for (const j of [0, 1] as Bit[])
        for (const k of [0, 1] as Bit[]) {
          const t = ((j & (1 - q)) | (k & q)) as Bit;
          expect(ffNext('T', { T: t }, q)).toBe(ffNext('JK', { J: j, K: k }, q));
        }
    expect(eq("JQ' + KQ", "Q^(JQ' + K'Q)")).toBe(true);
  });

  it('esempio JK: sequenza 0,1,1,0,1,0,0', () => {
    const qs: Bit[] = [0, 1, 1, 0, 1, 0, 0];
    const ex = excitationTable('JK');
    qs.slice(0, -1).forEach((q, i) => {
      const r = ex.rows.find((x) => x.q === q && x.qNext === qs[i + 1])!;
      expect(md, `passo ${i + 1}`).toContain(row(i + 1, q, qs[i + 1]!, r.pins['J']!, r.pins['K']!));
      // con don't care messi a 0 o 1 la sequenza si realizza
      for (const dc of [0, 1] as Bit[]) {
        const j = r.pins['J'] === '-' ? dc : (r.pins['J'] as Bit);
        const k = r.pins['K'] === '-' ? dc : (r.pins['K'] as Bit);
        expect(ffNext('JK', { J: j, K: k }, q)).toBe(qs[i + 1]);
      }
    });
    // SR sulla stessa sequenza (passi 1..6)
    const sr = excitationTable('SR');
    const get = (q: Bit, n: Bit) => sr.rows.find((x) => x.q === q && x.qNext === n)!.pins;
    expect(get(1, 0)).toEqual({ S: 0, R: 1 });
    expect(get(0, 1)).toEqual({ S: 1, R: 0 });
    expect(get(1, 1)).toEqual({ S: '-', R: 0 });
    expect(get(0, 0)).toEqual({ S: 0, R: '-' });
  });

  it('latch SR a porte NOR: comportamento per iterazione', () => {
    const settle = (s: number, r: number, q: number, qn: number) => {
      for (let i = 0; i < 6; i++) {
        const nq = +!(r | qn);
        const nqn = +!(s | q);
        q = nq;
        qn = nqn;
      }
      return [q, qn];
    };
    expect(settle(0, 0, 1, 0)).toEqual([1, 0]);
    expect(settle(0, 0, 0, 1)).toEqual([0, 1]);
    expect(settle(1, 0, 0, 1)).toEqual([1, 0]);
    expect(settle(0, 1, 1, 0)).toEqual([0, 1]);
    expect(settle(1, 1, 0, 1)).toEqual([0, 0]);
  });

  it('stato di reset: A con reset, B e C con set = 011', () => {
    const mk = (init: ('reset' | 'set')[]): Netlist => ({
      inputs: ['x'],
      outputs: ['qa'],
      components: ['qa', 'qb', 'qc'].map((q, i) => ({
        kind: 'ff' as const,
        id: `ff${i}`,
        type: 'D' as const,
        inputs: { D: 'x' },
        q,
        init: init[i]!,
      })),
    });
    const n = mk(['reset', 'set', 'set']);
    expect(validateNetlist(n)).toEqual([]);
    expect(analyzeSequential(n).fsm.initial).toBe('011');
    expect(md).toContain('`A B C = 0 1 1`');
    expect(simulateFsm(analyzeSequential(n).fsm, '011', ['0']).states[1]).toBe('000');
  });

  it('schemi netlist validi e funzionanti', () => {
    const blocks = [...md.matchAll(/```netlist\n([\s\S]*?)```/g)].map(
      (m) => JSON.parse(m[1]!) as Netlist,
    );
    expect(blocks.length).toBe(2);
    for (const n of blocks) {
      expect(validateNetlist(n)).toEqual([]);
      const a = analyzeSequential(n);
      for (const r of a.table) {
        const q = Number(r.state);
        const t = Number(r.input);
        expect(r.next).toBe(String(q ^ t));
      }
    }
  });
});

// Valutatore minimo per le equazioni caratteristiche: usa il parser del motore.
function evalExpr(expr: string, f: (v: string) => number): number {
  const r = parseBool(expr);
  if (!r.ok) throw new Error(expr);
  const go = (e: import('../../src/engine/types').BoolExpr): number => {
    switch (e.kind) {
      case 'const':
        return e.value;
      case 'var':
        return f(e.name);
      case 'not':
        return 1 - go(e.arg);
      case 'and':
        return e.args.every((a) => go(a)) ? 1 : 0;
      case 'or':
        return e.args.some((a) => go(a)) ? 1 : 0;
      case 'xor':
        return e.args.reduce((s, a) => s ^ go(a), 0);
      case 'xnor':
        return 1 - e.args.reduce((s, a) => s ^ go(a), 0);
      case 'nand':
        return e.args.every((a) => go(a)) ? 0 : 1;
      case 'nor':
        return e.args.some((a) => go(a)) ? 0 : 1;
    }
  };
  return go(r.value);
}
