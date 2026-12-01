// Automatic correction of MSI realisations (PRD F4, UAC-COR-10): networks of multiplexers,
// ROM content and PLA planes are simulated row by row and compared with the function;
// the number of 2-to-1 MUX is compared with the minimum found by exhaustive search.
// Detector item ids: 'real.muxinputs', 'real.muxcount', 'real.gates', 'real.content',
// 'real.products' (mapped onto the rubric by correct.ts).

import { evaluate, formatBool } from './bool';
import type { Detection, FoundError } from './grading';
import type { BoolExpr, BoolFunction, Netlist, Tri } from './types';

type Bit = 0 | 1;

const ok = (): Detection => ({ correct: true, wrong: false, errors: [], notes: [] });

function envOf(vars: string[], row: number): Record<string, Bit> {
  const env: Record<string, Bit> = {};
  vars.forEach((v, k) => (env[v] = ((row >> (vars.length - 1 - k)) & 1) as Bit));
  return env;
}

const careRows = (f: BoolFunction) =>
  Array.from({ length: 1 << f.vars.length }, (_, i) => i).filter((i) => !f.dc.includes(i));
const want = (f: BoolFunction, i: number): Bit => (f.on.includes(i) ? 1 : 0);

// ---------------------------------------------------------------- MUX networks

/**
 * A multiplexer: selectors (MSB first: variables or earlier MUX) and 2^n data expressions
 * over the variables and the outputs of earlier MUX.
 */
export interface MuxSpec {
  select: string[];
  data: BoolExpr[];
}

/** Name of the k-th MUX (0-based) as used in data expressions: M1, M2… */
export const muxName = (k: number) => `M${k + 1}`;

/** Output of the last MUX on each row (vars = function variables, MSB first). */
export function simulateMuxNet(muxes: MuxSpec[], vars: string[]): Bit[] {
  return Array.from({ length: 1 << vars.length }, (_, row) => {
    const env: Record<string, Bit> = envOf(vars, row);
    let out: Bit = 0;
    muxes.forEach((m, k) => {
      const idx = m.select.reduce((a, s) => (a << 1) | env[s]!, 0);
      out = evaluate(m.data[idx]!, env);
      env[muxName(k)] = out;
    });
    return out;
  });
}

/** True for 0, 1, a variable or a complemented variable (what may enter a MUX "as is"). */
export function isLiteralOrConst(e: BoolExpr): boolean {
  return e.kind === 'const' || e.kind === 'var' || (e.kind === 'not' && e.arg.kind === 'var');
}

/**
 * Minimum number of 2-to-1 MUX realising `f` (don't cares free) when selectors and data are
 * 0, 1, variables, their complements or outputs of other MUX (NOT gates free). Exhaustive
 * search, meant for up to 4 variables; -1 if more than `maxMux` are needed.
 */
export function minMux2(f: BoolFunction, maxMux = 4): number {
  const n = f.vars.length;
  if (n > 4) return -1;
  const rows = 1 << n;
  const full = rows >= 32 ? 0xffffffff : (1 << rows) - 1;
  const care = careRows(f).reduce((m, r) => m | (1 << r), 0) >>> 0;
  const target = f.on.reduce((m, r) => m | (1 << r), 0) >>> 0;
  const hits = (x: number) => ((x ^ target) & care) >>> 0 === 0;
  const base: number[] = [0, full];
  for (let k = 0; k < n; k++) {
    let v = 0;
    for (let r = 0; r < rows; r++) if ((r >> (n - 1 - k)) & 1) v |= 1 << r;
    base.push(v >>> 0, (full ^ v) >>> 0);
  }
  const mux = (s: number, x: number, y: number) => ((s & y) | (~s & x & full)) >>> 0;
  let budget = 500_000;
  const search = (sigs: number[], left: number): boolean => {
    if (sigs.some(hits)) return true;
    if (left === 0 || budget <= 0) return false;
    const seen = new Set<number>();
    // sigs stores (sig, ~sig) in pairs starting at index 2 (0, full are indices 0, 1).
    // mux(~s, x, y) === mux(s, y, x), so iterating s over even non-constant indices suffices.
    for (let si = 2; si < sigs.length; si += 2) {
      const s = sigs[si]!;
      for (const x of sigs) {
        for (const y of sigs) {
          if (x === y) continue;
          if (--budget <= 0) return false;
          const o = mux(s, x, y);
          if (left === 1) {
            if (hits(o) || hits((full ^ o) >>> 0)) return true;
            continue;
          }
          if (seen.has(o) || seen.has((full ^ o) >>> 0) || sigs.includes(o)) continue;
          seen.add(o);
          if (search([...sigs, o, (full ^ o) >>> 0], left - 1)) return true;
        }
      }
    }
    return false;
  };
  for (let g = 0; g <= maxMux; g++) if (search(base, g)) return g;
  return -1;
}

/**
 * MUX network vs function. `minMux` = minimum number of MUX (of `selectWidth` selectors);
 * a network with more MUX is 'real.muxcount'; data that are not literals or constants (or
 * earlier MUX, possibly complemented) are 'real.gates'; wrong rows are 'real.muxinputs'.
 */
export function detectMuxNet(
  muxes: MuxSpec[],
  f: BoolFunction,
  opts: { minMux: number },
): Detection {
  const errors: FoundError[] = [];
  const notes: string[] = [];
  const muxNames = new Set(muxes.map((_, k) => muxName(k)));
  const allowed = (e: BoolExpr) =>
    isLiteralOrConst(e) ||
    (e.kind === 'var' && muxNames.has(e.name)) ||
    (e.kind === 'not' && e.arg.kind === 'var' && muxNames.has(e.arg.name));
  const gates: string[] = [];
  muxes.forEach((m, k) =>
    m.data.forEach((d, i) => {
      if (!allowed(d)) gates.push(`${muxName(k)}.d${i} = ${formatBool(d)}`);
    }),
  );
  if (gates.length) {
    errors.push({ itemId: 'real.gates' });
    notes.push(
      `Sugli ingressi dati vanno solo 0, 1, variabili (anche negate) o uscite di altri MUX: ${gates.join('; ')}.`,
    );
  }
  const out = simulateMuxNet(muxes, f.vars);
  const bad = careRows(f).filter((i) => out[i] !== want(f, i));
  if (bad.length) {
    errors.push({ itemId: 'real.muxinputs' });
    notes.push(`La rete di MUX sbaglia le righe ${bad.join(', ')} della tavola.`);
  }
  if (muxes.length > opts.minMux) {
    errors.push({ itemId: 'real.muxcount' });
    notes.push(`Usi ${muxes.length} MUX, ne bastano ${opts.minMux}.`);
  }
  if (!errors.length) return ok();
  return { correct: false, wrong: bad.length > careRows(f).length / 2, errors, notes };
}

// ---------------------------------------------------------------- ROM and PLA

/** ROM content (one column per output, as a truth table) vs functions: 'real.content'. */
export function detectRomContent(
  functions: Record<string, BoolFunction>,
  content: Record<string, Tri[]>,
): Detection {
  const rows = new Set<number>();
  let care = 0;
  for (const [o, f] of Object.entries(functions)) {
    for (const i of careRows(f)) {
      care++;
      if (content[o]?.[i] !== want(f, i)) rows.add(i);
    }
  }
  if (!rows.size) return ok();
  const list = [...rows].sort((a, b) => a - b);
  return {
    correct: false,
    wrong: rows.size > care / (2 * Object.keys(functions).length),
    errors: [{ itemId: 'real.content', count: rows.size }],
    notes: [`Parole della ROM errate agli indirizzi ${list.join(', ')}.`],
  };
}

/** True if `e` is a product of literals (or a single literal / the constant 1). */
export function isProduct(e: BoolExpr): boolean {
  if (isLiteralOrConst(e)) return e.kind !== 'const' || e.value === 1;
  return e.kind === 'and' && e.args.every((a) => isLiteralOrConst(a) && a.kind !== 'const');
}

/**
 * PLA: AND plane (products) and OR plane (indices of the products of each output) vs the
 * functions. Wrong outputs → 'real.content' (one per output); more products than
 * `minProducts` → 'real.products'.
 */
export function detectPla(
  products: BoolExpr[],
  orPlane: Record<string, number[]>,
  functions: Record<string, BoolFunction>,
  opts: { minProducts: number },
): Detection {
  const errors: FoundError[] = [];
  const notes: string[] = [];
  const wrongOuts: string[] = [];
  let wrongRows = 0;
  let care = 0;
  for (const [o, f] of Object.entries(functions)) {
    const terms = (orPlane[o] ?? []).map((k) => products[k]!).filter(Boolean);
    const bad = careRows(f).filter((i) => {
      const env = envOf(f.vars, i);
      const v = terms.some((t) => evaluate(t, env) === 1) ? 1 : 0;
      return v !== want(f, i);
    });
    care += careRows(f).length;
    wrongRows += bad.length;
    if (bad.length) wrongOuts.push(`${o} (righe ${bad.join(', ')})`);
  }
  if (wrongOuts.length) {
    errors.push({ itemId: 'real.content', count: wrongOuts.length });
    notes.push(`Uscite della PLA errate: ${wrongOuts.join('; ')}.`);
  }
  const used = new Set(Object.values(orPlane).flat());
  if (used.size > opts.minProducts) {
    errors.push({ itemId: 'real.products' });
    notes.push(
      `Il piano AND usa ${used.size} prodotti, ne bastano ${opts.minProducts} (SOP minime con prodotti condivisi).`,
    );
  }
  if (!errors.length) return ok();
  return { correct: false, wrong: wrongRows > care / 2, errors, notes };
}

// ---------------------------------------------------------------- from a netlist

/**
 * MUX of a netlist as MuxSpec (topological order), with data written as expressions:
 * NOT gates on variables or MUX outputs become complements. Throws on other gates.
 */
export function muxNetOf(n: Netlist): MuxSpec[] {
  const nots = new Map<string, string>();
  for (const c of n.components)
    if (c.kind === 'gate' && c.type === 'not') nots.set(c.output, c.inputs[0]!);
  const muxes = n.components.filter(
    (c): c is Extract<Netlist['components'][number], { kind: 'mux' }> => c.kind === 'mux',
  );
  const producer = (d: string) => muxes.find((x) => x.output === d || nots.get(d) === x.output);
  const order: typeof muxes = [];
  while (order.length < muxes.length) {
    const next = muxes.find(
      (m) =>
        !order.includes(m) &&
        [...m.data, ...m.select].every((d) => {
          const src = producer(d);
          return !src || order.includes(src);
        }),
    );
    if (!next) throw new Error('Rete di MUX con un ciclo');
    order.push(next);
  }
  const sig = (s: string): BoolExpr => {
    if (s === '0' || s === '1') return { kind: 'const', value: Number(s) as Bit };
    const k = order.findIndex((m) => m.output === s);
    if (k >= 0) return { kind: 'var', name: muxName(k) };
    const neg = nots.get(s);
    if (neg !== undefined) return { kind: 'not', arg: sig(neg) };
    if (n.inputs.includes(s)) return { kind: 'var', name: s };
    throw new Error(`Segnale ${s} non riconosciuto come dato di un MUX`);
  };
  const selName = (s: string) => {
    const k = order.findIndex((m) => m.output === s);
    if (k >= 0) return muxName(k);
    if (n.inputs.includes(s)) return s;
    throw new Error(`Selettore ${s} non valido: serve una variabile o l’uscita di un MUX`);
  };
  return order.map((m) => ({ select: m.select.map(selName), data: m.data.map(sig) }));
}
