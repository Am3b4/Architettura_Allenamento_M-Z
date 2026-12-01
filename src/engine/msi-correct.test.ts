import { describe, expect, it } from 'vitest';
import { parseBool } from './bool';
import { detectMuxNet, detectPla, detectRomContent, minMux2, simulateMuxNet } from './msi-correct';
import type { BoolExpr, BoolFunction } from './types';

const e = (s: string): BoolExpr => {
  const r = parseBool(s);
  if (!r.ok) throw new Error(r.error);
  return r.value;
};
const fn = (vars: string[], on: number[], dc: number[] = []): BoolFunction => ({ vars, on, dc });
const ids = (d: { errors: { itemId: string }[] }) => d.errors.map((x) => x.itemId).sort();

/**
 * Riferimento indipendente: insieme delle funzioni ottenibili con esattamente g MUX 2-a-1
 * (chiusura per livelli, senza potature), su tavole a 3 variabili come bitmask.
 */
function bruteMin(target: number, care: number, maxG: number): number {
  const full = 0xff;
  const lits = [0, full, 0xf0, 0x0f, 0xcc, 0x33, 0xaa, 0x55];
  const hit = (x: number) => ((x ^ target) & care) === 0;
  const mux = (s: number, x: number, y: number) => ((s & y) | (~s & x)) & full;
  // insiemi di segnali raggiungibili con g MUX (ogni stato = insieme di segnali disponibili)
  let states: number[][] = [lits];
  for (let g = 0; g <= maxG; g++) {
    if (states.some((sigs) => sigs.some(hit))) return g;
    const next: number[][] = [];
    const seen = new Set<string>();
    for (const sigs of states)
      for (const s of sigs)
        for (const x of sigs)
          for (const y of sigs) {
            const o = mux(s, x, y);
            if (sigs.includes(o)) continue;
            const n = [...sigs, o, full ^ o].sort((a, b) => a - b);
            const k = n.join(',');
            if (!seen.has(k)) {
              seen.add(k);
              next.push(n);
            }
          }
    states = next;
  }
  return -1;
}

describe('MUX', () => {
  const vars = ['a', 'b', 'c'];
  it('simulazione: MUX 4-a-1 con selettori a, b', () => {
    const out = simulateMuxNet([{ select: ['a', 'b'], data: ['0', 'c', "c'", '1'].map(e) }], vars);
    expect(out.join('')).toBe('00011011');
  });

  it('minimo di MUX 2-a-1: casi noti', () => {
    expect(minMux2(fn(['a', 'b'], [3]))).toBe(1); // ab = MUX(a; 0, b)
    expect(minMux2(fn(['a', 'b'], [1, 2]))).toBe(1); // a ⊕ b = MUX(a; b, b')
    expect(minMux2(fn(['a', 'b', 'c'], [3, 5, 6, 7]))).toBe(2); // maggioranza
    expect(minMux2(fn(['a', 'b'], [1]))).toBe(1); // a'b = MUX(a; b, 0)
    expect(minMux2(fn(['a', 'b'], [2, 3]))).toBe(0); // a
  });

  it('minimo di MUX 2-a-1: uguale alla ricerca esaustiva indipendente (3 variabili)', () => {
    let seed = 7;
    const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff);
    for (let t = 0; t < 40; t++) {
      const on: number[] = [];
      const dc: number[] = [];
      for (let i = 0; i < 8; i++) {
        const r = (rnd() >>> 16) % 5;
        if (r < 2) on.push(i);
        else if (r === 4 && t % 2) dc.push(i);
      }
      const target = on.reduce((m, i) => m | (1 << i), 0);
      const care = 0xff & ~dc.reduce((m, i) => m | (1 << i), 0);
      expect(minMux2(fn(vars, on, dc), 3), `on=${on} dc=${dc}`).toBe(bruteMin(target, care, 3));
    }
  });

  it('un selettore può essere l’uscita di un MUX precedente (maggioranza con 2 MUX)', () => {
    // M1 = b ⊕ c = MUX(b; c, c'), M2 = MUX(M1; b, a)
    const net = [
      { select: ['b'], data: [e('c'), e("c'")] },
      { select: ['M1'], data: [e('b'), e('a')] },
    ];
    expect(simulateMuxNet(net, vars).join('')).toBe('00010111');
    expect(detectMuxNet(net, fn(vars, [3, 5, 6, 7]), { minMux: 2 }).correct).toBe(true);
  });
});

describe('MUX: rilevatori', () => {
  const vars = ['a', 'b', 'c'];
  const f = fn(vars, [1, 2, 4, 7]); // a ⊕ b ⊕ c
  // M1 = b ⊕ c = MUX(b; c, c'), M2 = MUX(a; M1, M1')
  const net = [
    { select: ['b'], data: [e('c'), e("c'")] },
    { select: ['a'], data: [e('M1'), e("M1'")] },
  ];
  it('rete corretta e minima', () => {
    expect(minMux2(f)).toBe(2);
    expect(detectMuxNet(net, f, { minMux: 2 }).correct).toBe(true);
  });
  it('dato sbagliato → selettori/ingressi errati', () => {
    const bad = [net[0]!, { select: ['a'], data: [e('M1'), e('M1')] }];
    expect(ids(detectMuxNet(bad, f, { minMux: 2 }))).toEqual(['real.muxinputs']);
  });
  it('un MUX in più → numero non minimo', () => {
    const more = [...net, { select: ['c'], data: [e('M2'), e('M2')] }];
    expect(ids(detectMuxNet(more, f, { minMux: 2 }))).toEqual(['real.muxcount']);
  });
  it('porta sul dato → porte non ammesse', () => {
    const gate = [{ select: ['a'], data: [e('b ^ c'), e("(b ^ c)'")] }];
    expect(ids(detectMuxNet(gate, f, { minMux: 2 }))).toEqual(['real.gates']);
  });
});

describe('ROM e PLA', () => {
  const vars = ['a', 'b'];
  const fs = { y: fn(vars, [1, 2]), z: fn(vars, [3], [0]) };
  it('ROM: parola errata', () => {
    expect(detectRomContent(fs, { y: [0, 1, 1, 0], z: [1, 0, 0, 1] }).correct).toBe(true);
    const d = detectRomContent(fs, { y: [0, 1, 1, 1], z: [0, 0, 0, 1] });
    expect(ids(d)).toEqual(['real.content']);
    expect(d.notes[0]).toMatch(/indirizzi 3/);
  });
  it('PLA: corretta, uscita errata, prodotti in più', () => {
    const p = [e("a'b"), e("ab'"), e('ab')];
    const or = { y: [0, 1], z: [2] };
    expect(detectPla(p, or, fs, { minProducts: 3 }).correct).toBe(true);
    expect(ids(detectPla(p, { y: [0], z: [2] }, fs, { minProducts: 3 }))).toEqual(['real.content']);
    const extra = [...p, e('a')];
    expect(ids(detectPla(extra, { y: [0, 1], z: [2, 3] }, fs, { minProducts: 3 }))).toEqual([
      'real.content',
      'real.products',
    ]);
  });
});
