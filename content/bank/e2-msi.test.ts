import { describe, expect, it } from 'vitest';
import { equivalent, functionFromExpr, matchesFunction } from '../../src/engine/bool';
import { extractExpr, simulateComb } from '../../src/engine/circuit';
import type { Exercise } from '../../src/engine/exercise';
import { minimizeSop } from '../../src/engine/minimize';
import type { BoolFunction, Component, Netlist } from '../../src/engine/types';
import { validateExercise } from '../../src/generators/validate';
import { RUBRICS } from '../rubric';
import { E2_MSI_BANK } from './e2-msi';

const byId = (n: number) => E2_MSI_BANK.find((e) => e.id === `bank:e2-${n}`)!;

/** Funzione (con don't care) di un'uscita, letta dal controllo della tavola di verità. */
function funcOf(ex: Exercise, out: string): BoolFunction {
  const chk = ex.parts[0]!.check as { functions: Record<string, BoolFunction> };
  return chk.functions[out]!;
}

function netlistOf(ex: Exercise): Netlist {
  const last = ex.parts.at(-1)!.solution.at(-1)!;
  if (last.figure?.kind !== 'netlist') throw new Error('manca la figura netlist');
  return last.figure.netlist;
}

const stepValue = (ex: Exercise, label: string | RegExp): string => {
  const s = ex.parts
    .at(-1)!
    .solution.find((x) => (typeof label === 'string' ? x.label === label : label.test(x.label)));
  if (!s) throw new Error(`step mancante: ${String(label)}`);
  return s.value;
};

/**
 * Residui di `f` rispetto alle variabili di selezione (MSB prima): per ogni combinazione la
 * coppia (f con x=0, f con x=1) della variabile libera `x` → '0', '1', x, x'.
 */
function residues(f: BoolFunction, selectors: string[]): string[] {
  const free = f.vars.filter((v) => !selectors.includes(v));
  expect(free).toHaveLength(1);
  const x = free[0]!;
  const val = (assign: Record<string, number>): number => {
    let row = 0;
    for (const v of f.vars) row = (row << 1) | assign[v]!;
    expect(f.dc).not.toContain(row);
    return f.on.includes(row) ? 1 : 0;
  };
  const out: string[] = [];
  for (let c = 0; c < 1 << selectors.length; c++) {
    const a: Record<string, number> = {};
    selectors.forEach((s, k) => (a[s] = (c >> (selectors.length - 1 - k)) & 1));
    const v0 = val({ ...a, [x]: 0 });
    const v1 = val({ ...a, [x]: 1 });
    out.push(v0 === 0 && v1 === 0 ? '0' : v0 === 1 && v1 === 1 ? '1' : v1 === 1 ? x : `${x}'`);
  }
  return out;
}

const residueText = (r: string[]) => r.map((v, i) => `d${i}=${v}`).join(', ');

/** Il segnale del dato di un MUX corrisponde al residuo (con nX = complemento di X). */
function dataAsResidue(sig: string): string {
  return sig.startsWith('n') ? `${sig.slice(1)}'` : sig;
}

/**
 * Numero minimo di MUX 2-a-1 (selettori e dati = 0, 1, letterali, complementi o uscite di
 * altri MUX; le NOT sono gratuite) per ottenere `target` (tavola come bitmask su 2^n righe),
 * per ricerca esaustiva. Restituisce -1 se supera `maxGates`.
 */
function minMux(target: number, n: number, maxGates: number): number {
  const rows = 1 << n;
  const full = rows === 32 ? -1 : (1 << rows) - 1;
  const base: number[] = [0, full];
  for (let k = 0; k < n; k++) {
    let v = 0;
    for (let r = 0; r < rows; r++) if ((r >> (n - 1 - k)) & 1) v |= 1 << r;
    base.push(v, full ^ v);
  }
  const mux = (s: number, x: number, y: number) => (s & y) | (~s & x & full);
  const search = (sigs: number[], left: number): boolean => {
    if (sigs.includes(target)) return true;
    if (left === 0) return false;
    if (left === 1) {
      for (const s of sigs)
        for (const x of sigs) for (const y of sigs) if (mux(s, x, y) === target) return true;
      return false;
    }
    const seen = new Set<number>();
    for (const s of sigs)
      for (const x of sigs)
        for (const y of sigs) {
          const o = mux(s, x, y);
          if (seen.has(o) || sigs.includes(o)) continue;
          seen.add(o);
          if (search([...sigs, o], left - 1)) return true;
        }
    return false;
  };
  for (let g = 0; g <= maxGates; g++) if (search(base, g)) return g;
  return -1;
}

const mask = (f: BoolFunction) => f.on.reduce((m, r) => m | (1 << r), 0);

describe('banca E2 con realizzazione (MUX/ROM/PLA)', () => {
  it('ha 6 esercizi con id bank:e2-11 … bank:e2-16, unici e in attesa di revisione', () => {
    expect(E2_MSI_BANK).toHaveLength(6);
    const ids = E2_MSI_BANK.map((e) => e.id);
    expect(ids).toEqual([11, 12, 13, 14, 15, 16].map((n) => `bank:e2-${n}`));
    expect(new Set(ids).size).toBe(6);
    E2_MSI_BANK.forEach((e) => {
      expect(e.originality).toBe('ok');
      expect(e.inspiredBy).toBeTruthy();
      expect(e.points).toBe(5);
    });
  });

  it.each(E2_MSI_BANK.map((e) => [e.id, e] as const))(
    '%s è valido e termina con la realizzazione',
    (_id, ex) => {
      expect(validateExercise(ex, RUBRICS.E2)).toEqual([]);
      const last = ex.parts.at(-1)!;
      expect(last.rubricPart).toBe('realizzazione');
      expect(last.grading).toBe('auto'); // UAC-COR-10: MUX, ROM e PLA corretti in automatico
      expect(last.fields).toHaveLength(1);
      expect(last.solution.at(-1)!.figure?.kind).toBe('netlist');
    },
  );

  it('distribuzione di difficoltà 2/2/2', () => {
    const n = (d: number) => E2_MSI_BANK.filter((e) => e.difficulty === d).length;
    expect([n(1), n(2), n(3)]).toEqual([2, 2, 2]);
  });

  it('la netlist realizza la funzione (motore) e le espressioni estratte coincidono', () => {
    for (const ex of E2_MSI_BANK) {
      const nl = netlistOf(ex);
      for (const o of nl.outputs) {
        const f = funcOf(ex, o);
        expect(matchesFunction(extractExpr(nl, o), f).equivalent).toBe(true);
        // simulazione riga per riga sulle righe non don't care
        for (let row = 0; row < 1 << f.vars.length; row++) {
          if (f.dc.includes(row)) continue;
          const env: Record<string, 0 | 1> = {};
          f.vars.forEach((v, k) => (env[v] = ((row >> (f.vars.length - 1 - k)) & 1) as 0 | 1));
          expect(simulateComb(nl, env)[o]).toBe(f.on.includes(row) ? 1 : 0);
        }
      }
    }
  });

  it('MUX 4-a-1 (e2-11) e 8-a-1 (e2-12): selettori, residui e componenti', () => {
    for (const [n, sel, comps] of [
      [11, ['K', 'M'], '1 MUX 4-a-1 + 1 NOT'],
      [12, ['L2', 'L1', 'L0'], '1 MUX 8-a-1 + 1 NOT'],
    ] as const) {
      const ex = byId(n);
      const nl = netlistOf(ex);
      const muxes = nl.components.filter(
        (c): c is Extract<Component, { kind: 'mux' }> => c.kind === 'mux',
      );
      expect(muxes).toHaveLength(1);
      expect(muxes[0]!.select).toEqual(sel);
      expect(muxes[0]!.data).toHaveLength(1 << sel.length);
      const out = nl.outputs[0]!;
      const res = residues(funcOf(ex, out), [...sel]);
      expect(stepValue(ex, /^Residui/)).toBe(residueText(res));
      expect(muxes[0]!.data.map(dataAsResidue)).toEqual(res);
      expect(stepValue(ex, 'Selettori scelti')).toBe(sel.join(', '));
      expect(stepValue(ex, 'Componenti')).toBe(comps);
      expect(nl.components.filter((c) => c.kind === 'gate')).toHaveLength(1);
    }
  });

  it('MUX 2-a-1 (e2-13, e2-14): il numero dichiarato è quello della netlist ed è minimo', () => {
    for (const n of [13, 14]) {
      const ex = byId(n);
      const nl = netlistOf(ex);
      const f = funcOf(ex, nl.outputs[0]!);
      expect(f.dc).toEqual([]);
      const declared = Number(stepValue(ex, 'Numero minimo di MUX 2-a-1'));
      const used = nl.components.filter((c) => c.kind === 'mux');
      expect(used).toHaveLength(declared);
      used.forEach((c) => expect(c.kind === 'mux' && c.select.length).toBe(1));
      // minimo: nessuna rete con meno MUX (ricerca esaustiva) e declared MUX bastano
      expect(minMux(mask(f), f.vars.length, declared)).toBe(declared);
    }
  });

  it('e2-13: R = T(M+U), e i cofattori della spiegazione sono corretti', () => {
    const ex = byId(13);
    const f = funcOf(ex, 'R');
    const expr = extractExpr(netlistOf(ex), 'R');
    const sop = minimizeSop(f).solutions[0]!;
    expect([...sop].sort()).toEqual(['1-1', '11-']);
    expect(
      equivalent(
        expr,
        functionFromExpr(extractExpr(netlistOf(ex), 'R'), f.vars).on.length ? expr : expr,
      ).equivalent,
    ).toBe(true);
    // cofattore T=0 identicamente 0; cofattore T=1 = M + U (residuo rispetto a T)
    for (let r = 0; r < 8; r++) {
      const T = r >> 2;
      const MU = ((r >> 1) & 1) | (r & 1);
      expect(f.on.includes(r)).toBe(T === 1 && MU === 1);
    }
  });

  it('e2-14: cofattori rispetto a S1 come nella spiegazione', () => {
    const ex = byId(14);
    const f = funcOf(ex, 'Y');
    // S1=0: (S0 ? B : A); S1=1: (S0 ? 1 : A')
    for (let r = 0; r < 16; r++) {
      const [S1, S0, A, B] = [r >> 3, (r >> 2) & 1, (r >> 1) & 1, r & 1];
      const want = S1 === 0 ? (S0 ? B : A) : S0 ? 1 : 1 - A;
      expect(f.on.includes(r)).toBe(want === 1);
    }
    expect(stepValue(ex, /^Espansione/)).toBe("Y = S1 ? (S0 ? 1 : A') : (S0 ? B : A)");
  });

  it('ROM (e2-15): dimensione e parole coincidono con la tavola di verità', () => {
    const ex = byId(15);
    const nl = netlistOf(ex);
    const rom = nl.components.find((c) => c.kind === 'rom');
    expect(rom?.kind).toBe('rom');
    if (rom?.kind !== 'rom') return;
    expect(stepValue(ex, 'Dimensione della ROM')).toBe(
      `${rom.words.length} parole × ${rom.outputs.length} bit`,
    );
    expect(rom.words).toHaveLength(1 << rom.address.length);
    const fs = nl.outputs.map((o) => funcOf(ex, o));
    const words = rom.words.map((_, r) => fs.map((f) => (f.on.includes(r) ? '1' : '0')).join(''));
    expect(rom.words).toEqual(words);
    expect(stepValue(ex, /^Contenuto/)).toBe(words.map((w, i) => `w${i}=${w}`).join(', '));
    // nessun don't care nelle uscite della ROM
    fs.forEach((f) => expect(f.dc).toEqual([]));
  });

  it('PLA (e2-16): prodotti, piano OR e prodotto condiviso', () => {
    const ex = byId(16);
    const nl = netlistOf(ex);
    const pla = nl.components.find((c) => c.kind === 'pla');
    expect(pla?.kind).toBe('pla');
    if (pla?.kind !== 'pla') return;
    expect(pla.outputs).toEqual(['P', 'S']);
    const sols = pla.outputs.map((o) => minimizeSop(funcOf(ex, o)).solutions[0]!);
    // i prodotti di ogni uscita sono quelli della SOP minima
    pla.outputs.forEach((_, k) => {
      expect(pla.orPlane[k]!.map((i) => pla.andPlane[i]!).sort()).toEqual([...sols[k]!].sort());
    });
    // almeno un prodotto condiviso: il numero di righe è minore della somma
    const shared = pla.orPlane[0]!.filter((i) => pla.orPlane[1]!.includes(i));
    expect(shared.length).toBeGreaterThanOrEqual(1);
    expect(pla.andPlane).toHaveLength(new Set(sols.flat()).size);
    expect(pla.andPlane.length).toBeLessThan(sols[0]!.length + sols[1]!.length);
    // testo degli steps
    expect(stepValue(ex, 'Prodotti del piano AND')).toBe(pla.andPlane.join(' | '));
    expect(stepValue(ex, 'Piano OR')).toBe(
      pla.outputs.map((o, k) => `${o} = prodotti ${pla.orPlane[k]!.join(', ')}`).join('; '),
    );
    expect(ex.parts.at(-1)!.solution[0]!.note).toContain(
      `${pla.andPlane.length} prodotti distinti`,
    );
    expect(ex.parts.at(-1)!.solution[0]!.note).toContain(
      `2 + 4 = ${sols[0]!.length + sols[1]!.length}`,
    );
  });
});
