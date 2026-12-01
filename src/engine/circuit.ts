// Netlist engine: validation, simulation and expression extraction.
// Pure TypeScript, no UI/DOM. Also defines the flip-flop characteristic equation (ffNext),
// re-exported by fsm.ts, so that circuit.ts never imports fsm.ts (no circular imports).
// User-facing messages (validation errors, thrown errors) are in Italian.

import { evaluate, truthTable } from './bool';
import type { BoolExpr, Component, FlipFlopType, Netlist, TruthTable } from './types';

type Bit = 0 | 1;
type FlipFlop = Extract<Component, { kind: 'ff' }>;

/** Pin names required by each flip-flop type. */
export const FF_PINS: Record<FlipFlopType, string[]> = {
  D: ['D'],
  JK: ['J', 'K'],
  T: ['T'],
  SR: ['S', 'R'],
};

const isConst = (s: string): boolean => s === '0' || s === '1';

// ---------------------------------------------------------------- flip-flops

/** True if the pin combination is forbidden (only SR with S = R = 1). */
export function ffForbidden(type: FlipFlopType, pins: Record<string, Bit>): boolean {
  return type === 'SR' && pins['S'] === 1 && pins['R'] === 1;
}

/**
 * Characteristic equation: next value of Q after a clock edge.
 * D: Q+ = D; T: Q+ = T xor Q; JK: Q+ = J.Q' + K'.Q; SR: Q+ = S + R'.Q.
 * SR with S = R = 1 is forbidden: this function THROWS an Error (Italian message);
 * use ffForbidden() to test beforehand.
 */
export function ffNext(type: FlipFlopType, pins: Record<string, Bit>, q: Bit): Bit {
  for (const p of FF_PINS[type]) {
    if (pins[p] === undefined) throw new Error(`Pin ${p} mancante per il flip-flop ${type}.`);
  }
  switch (type) {
    case 'D':
      return pins['D']!;
    case 'T':
      return (pins['T']! ^ q) as Bit;
    case 'JK':
      return ((pins['J']! & (1 - q)) | ((1 - pins['K']!) & q)) as Bit;
    case 'SR':
      if (ffForbidden(type, pins)) {
        throw new Error('Combinazione vietata per il flip-flop SR: S = R = 1.');
      }
      return (pins['S']! | ((1 - pins['R']!) & q)) as Bit;
  }
}

// ---------------------------------------------------------------- structure helpers

/** Signals driven by a component. */
export function componentOutputs(c: Component): string[] {
  switch (c.kind) {
    case 'gate':
    case 'mux':
      return [c.output];
    case 'pla':
    case 'rom':
      return [...c.outputs];
    case 'ff':
      return c.qn !== undefined ? [c.q, c.qn] : [c.q];
  }
}

/** Signals read by a component. */
export function componentInputs(c: Component): string[] {
  switch (c.kind) {
    case 'gate':
    case 'pla':
      return [...c.inputs];
    case 'mux':
      return [...c.select, ...c.data];
    case 'rom':
      return [...c.address];
    case 'ff':
      return Object.values(c.inputs);
  }
}

const isFf = (c: Component): c is FlipFlop => c.kind === 'ff';

/** Combinational components in topological order; `cycle` lists component ids if one exists. */
function combOrder(n: Netlist): { order: Component[]; cycle?: string[] } {
  const comb = n.components.filter((c) => !isFf(c));
  const driver = new Map<string, Component>();
  for (const c of comb) for (const o of componentOutputs(c)) driver.set(o, c);
  const state = new Map<Component, 1 | 2>(); // 1 = visiting, 2 = done
  const order: Component[] = [];
  let cycle: string[] | undefined;
  const stack: Component[] = [];
  const visit = (c: Component): void => {
    if (cycle) return;
    const st = state.get(c);
    if (st === 2) return;
    if (st === 1) {
      const from = stack.indexOf(c);
      cycle = stack.slice(from).map((x) => x.id);
      return;
    }
    state.set(c, 1);
    stack.push(c);
    for (const s of componentInputs(c)) {
      const d = driver.get(s);
      if (d) visit(d);
    }
    stack.pop();
    state.set(c, 2);
    order.push(c);
  };
  for (const c of comb) visit(c);
  return cycle ? { order, cycle } : { order };
}

// ---------------------------------------------------------------- validation

/** Structural checks on a netlist. Returns Italian error messages (empty = valid). */
export function validateNetlist(n: Netlist): string[] {
  const errors: string[] = [];
  const drivers = new Map<string, number>();
  const addDriver = (s: string): void => {
    drivers.set(s, (drivers.get(s) ?? 0) + 1);
  };
  for (const s of n.inputs) addDriver(s);
  for (const c of n.components) for (const o of componentOutputs(c)) addDriver(o);

  for (const [s, count] of drivers) {
    if (isConst(s))
      errors.push(`Il nome "${s}" è riservato alle costanti e non può essere pilotato.`);
    else if (count > 1) errors.push(`Il segnale "${s}" è pilotato da più sorgenti.`);
  }

  const ids = new Set<string>();
  for (const c of n.components) {
    if (ids.has(c.id)) errors.push(`Identificatore di componente duplicato: "${c.id}".`);
    ids.add(c.id);
  }

  const read = new Set<string>(n.outputs);
  for (const c of n.components) for (const s of componentInputs(c)) read.add(s);
  for (const s of read) {
    if (!isConst(s) && !drivers.has(s)) errors.push(`Il segnale "${s}" non ha nessuna sorgente.`);
  }

  for (const c of n.components) {
    switch (c.kind) {
      case 'gate':
        if ((c.type === 'not' || c.type === 'buf') && c.inputs.length !== 1) {
          errors.push(`La porta ${c.id} (${c.type}) deve avere esattamente un ingresso.`);
        } else if (c.inputs.length === 0) {
          errors.push(`La porta ${c.id} non ha ingressi.`);
        }
        break;
      case 'mux':
        if (c.data.length !== 2 ** c.select.length) {
          errors.push(
            `Il MUX ${c.id} ha ${c.data.length} ingressi dati ma con ${c.select.length} selettori ne servono ${2 ** c.select.length}.`,
          );
        }
        break;
      case 'rom':
        if (c.words.length !== 2 ** c.address.length) {
          errors.push(
            `La ROM ${c.id} ha ${c.words.length} parole ma con ${c.address.length} indirizzi ne servono ${2 ** c.address.length}.`,
          );
        }
        c.words.forEach((w, i) => {
          if (w.length !== c.outputs.length || !/^[01]*$/.test(w)) {
            errors.push(
              `La parola ${i} della ROM ${c.id} ("${w}") deve essere di ${c.outputs.length} bit (0/1).`,
            );
          }
        });
        break;
      case 'pla':
        c.andPlane.forEach((p, i) => {
          if (p.length !== c.inputs.length || !/^[01-]*$/.test(p)) {
            errors.push(
              `Il prodotto ${i} della PLA ${c.id} ("${p}") deve avere ${c.inputs.length} simboli tra 0, 1 e -.`,
            );
          }
        });
        if (c.orPlane.length !== c.outputs.length) {
          errors.push(
            `La PLA ${c.id} ha ${c.outputs.length} uscite ma ${c.orPlane.length} righe nel piano OR.`,
          );
        }
        c.orPlane.forEach((row, k) => {
          for (const idx of row) {
            if (!Number.isInteger(idx) || idx < 0 || idx >= c.andPlane.length) {
              errors.push(
                `Il piano OR della PLA ${c.id} (uscita ${k}) usa il prodotto ${idx}, che non esiste.`,
              );
            }
          }
        });
        break;
      case 'ff':
        for (const p of FF_PINS[c.type]) {
          if (c.inputs[p] === undefined) {
            errors.push(`Il flip-flop ${c.id} (${c.type}) non ha il pin ${p}.`);
          }
        }
        break;
    }
  }

  const { cycle } = combOrder(n);
  if (cycle) {
    errors.push(`Ciclo combinatorio (senza flip-flop) tra i componenti: ${cycle.join(' → ')}.`);
  }
  return errors;
}

// ---------------------------------------------------------------- simulation

function bitIndex(bits: Bit[]): number {
  let idx = 0;
  for (const b of bits) idx = (idx << 1) | b;
  return idx;
}

/** Outputs of one combinational component given a signal reader. */
function evalComponent(c: Exclude<Component, FlipFlop>, get: (s: string) => Bit): [string, Bit][] {
  switch (c.kind) {
    case 'gate': {
      const v = c.inputs.map(get);
      let r: Bit;
      switch (c.type) {
        case 'buf':
          r = v[0]!;
          break;
        case 'not':
          r = v[0]! ? 0 : 1;
          break;
        case 'and':
          r = v.every((x) => x) ? 1 : 0;
          break;
        case 'nand':
          r = v.every((x) => x) ? 0 : 1;
          break;
        case 'or':
          r = v.some((x) => x) ? 1 : 0;
          break;
        case 'nor':
          r = v.some((x) => x) ? 0 : 1;
          break;
        case 'xor':
        case 'xnor': {
          const p = v.reduce<number>((a, x) => a ^ x, 0);
          r = (c.type === 'xor' ? p : 1 - p) as Bit;
          break;
        }
      }
      return [[c.output, r]];
    }
    case 'mux': {
      const sel = bitIndex(c.select.map(get));
      const d = c.data[sel];
      if (d === undefined) throw new Error(`Il MUX ${c.id} non ha l'ingresso dati ${sel}.`);
      return [[c.output, get(d)]];
    }
    case 'pla': {
      const x = c.inputs.map(get);
      const prod = c.andPlane.map((p) => {
        for (let i = 0; i < p.length; i++) {
          if (p[i] !== '-' && Number(p[i]) !== x[i]) return false;
        }
        return true;
      });
      return c.outputs.map((o, k): [string, Bit] => [
        o,
        (c.orPlane[k] ?? []).some((i) => prod[i]) ? 1 : 0,
      ]);
    }
    case 'rom': {
      const idx = bitIndex(c.address.map(get));
      const w = c.words[idx];
      if (w === undefined) throw new Error(`La ROM ${c.id} non ha la parola ${idx}.`);
      return c.outputs.map((o, j): [string, Bit] => [o, w[j] === '1' ? 1 : 0]);
    }
  }
}

/**
 * Values of ALL signals (inputs, constants '0'/'1', FF q/qn, combinational outputs).
 * `state` gives the q values; missing entries default to the FF `init` value (reset → 0, set → 1).
 * Throws an Error (Italian) on missing inputs, undriven signals or combinational cycles.
 */
export function simulateComb(
  n: Netlist,
  inputs: Record<string, Bit>,
  state?: Record<string, Bit>,
): Record<string, Bit> {
  const val: Record<string, Bit> = { '0': 0, '1': 1 };
  for (const s of n.inputs) {
    const v = inputs[s];
    if (v === undefined) throw new Error(`Valore mancante per l'ingresso "${s}".`);
    val[s] = v;
  }
  for (const c of n.components) {
    if (!isFf(c)) continue;
    const q = state?.[c.q] ?? (c.init === 'set' ? 1 : 0);
    val[c.q] = q;
    if (c.qn !== undefined) val[c.qn] = (1 - q) as Bit;
  }
  const { order, cycle } = combOrder(n);
  if (cycle) throw new Error(`Ciclo combinatorio tra i componenti: ${cycle.join(' → ')}.`);
  const get = (s: string): Bit => {
    const v = val[s];
    if (v === undefined) throw new Error(`Il segnale "${s}" non ha nessuna sorgente.`);
    return v;
  };
  for (const c of order) {
    if (isFf(c)) continue;
    for (const [s, v] of evalComponent(c, get)) val[s] = v;
  }
  return val;
}

/** Pin values of a flip-flop given the signal values. */
export function ffPins(ff: FlipFlop, values: Record<string, Bit>): Record<string, Bit> {
  const pins: Record<string, Bit> = {};
  for (const [p, s] of Object.entries(ff.inputs)) {
    const v = values[s];
    if (v === undefined) throw new Error(`Il segnale "${s}" non ha nessuna sorgente.`);
    pins[p] = v;
  }
  return pins;
}

/**
 * New value of every FF output q after one clock edge.
 * Throws if an SR flip-flop receives S = R = 1.
 */
export function nextState(
  n: Netlist,
  inputs: Record<string, Bit>,
  state: Record<string, Bit>,
): Record<string, Bit> {
  const values = simulateComb(n, inputs, state);
  const next: Record<string, Bit> = {};
  for (const c of n.components) {
    if (isFf(c)) next[c.q] = ffNext(c.type, ffPins(c, values), values[c.q]!);
  }
  return next;
}

// ---------------------------------------------------------------- expression extraction

const C0: BoolExpr = { kind: 'const', value: 0 };
const C1: BoolExpr = { kind: 'const', value: 1 };
const v = (name: string): BoolExpr => ({ kind: 'var', name });
const not = (arg: BoolExpr): BoolExpr => ({ kind: 'not', arg });
const and = (args: BoolExpr[]): BoolExpr =>
  args.length === 0 ? C1 : args.length === 1 ? args[0]! : { kind: 'and', args };
const or = (args: BoolExpr[]): BoolExpr =>
  args.length === 0 ? C0 : args.length === 1 ? args[0]! : { kind: 'or', args };

/**
 * Expression of `signal` in terms of primary inputs and FF q outputs (not simplified).
 * Gates map to the matching node; MUX → OR of (selector literals · data), data 0 omitted and
 * data 1 giving the literals alone; PLA → OR of its
 * products; ROM → canonical SOP over the address expressions; qn → not(q).
 */
export function extractExpr(n: Netlist, signal: string): BoolExpr {
  const driver = new Map<string, Component>();
  for (const c of n.components) if (!isFf(c)) for (const o of componentOutputs(c)) driver.set(o, c);
  const ffQ = new Map<string, FlipFlop>();
  const ffQn = new Map<string, FlipFlop>();
  for (const c of n.components) {
    if (!isFf(c)) continue;
    ffQ.set(c.q, c);
    if (c.qn !== undefined) ffQn.set(c.qn, c);
  }
  const inputs = new Set(n.inputs);
  const memo = new Map<string, BoolExpr>();
  const visiting = new Set<string>();

  const sig = (s: string): BoolExpr => {
    if (s === '0') return C0;
    if (s === '1') return C1;
    const hit = memo.get(s);
    if (hit) return hit;
    if (visiting.has(s)) throw new Error(`Ciclo combinatorio sul segnale "${s}".`);
    visiting.add(s);
    let e: BoolExpr;
    if (inputs.has(s) || ffQ.has(s)) e = v(s);
    else if (ffQn.has(s)) e = not(v(ffQn.get(s)!.q));
    else {
      const c = driver.get(s);
      if (!c) throw new Error(`Il segnale "${s}" non ha nessuna sorgente.`);
      e = build(c, s);
    }
    visiting.delete(s);
    memo.set(s, e);
    return e;
  };

  const literal = (e: BoolExpr, positive: boolean): BoolExpr => (positive ? e : not(e));

  const build = (c: Component, out: string): BoolExpr => {
    switch (c.kind) {
      case 'gate': {
        const args = c.inputs.map(sig);
        if (c.type === 'buf') return args[0]!;
        if (c.type === 'not') return not(args[0]!);
        return { kind: c.type, args };
      }
      case 'mux': {
        const sel = c.select.map(sig);
        // Data 0 → no term; data 1 → only the selector literals.
        const terms: BoolExpr[] = [];
        c.data.forEach((d, i) => {
          if (d === '0') return;
          const lits = sel.map((s, k) => literal(s, ((i >> (sel.length - 1 - k)) & 1) === 1));
          terms.push(and(d === '1' ? lits : [...lits, sig(d)]));
        });
        return or(terms);
      }
      case 'pla': {
        const k = c.outputs.indexOf(out);
        const x = c.inputs.map(sig);
        const prod = (p: string): BoolExpr => {
          const lits: BoolExpr[] = [];
          for (let i = 0; i < p.length; i++) {
            if (p[i] !== '-') lits.push(literal(x[i]!, p[i] === '1'));
          }
          return and(lits);
        };
        return or((c.orPlane[k] ?? []).map((i) => prod(c.andPlane[i]!)));
      }
      case 'rom': {
        const j = c.outputs.indexOf(out);
        const a = c.address.map(sig);
        const terms: BoolExpr[] = [];
        c.words.forEach((w, i) => {
          if (w[j] !== '1') return;
          terms.push(and(a.map((s, k) => literal(s, ((i >> (a.length - 1 - k)) & 1) === 1))));
        });
        return or(terms);
      }
      case 'ff':
        throw new Error('Un flip-flop non è un componente combinatorio.');
    }
  };

  return sig(signal);
}

/** Truth table of an output over the variables of its extracted expression (compareVars order). */
export function combTruthTable(n: Netlist, output: string): TruthTable {
  return truthTable(extractExpr(n, output));
}

/** Evaluate an extracted expression on the given inputs/state (convenience for checks). */
export function evalExpr(e: BoolExpr, env: Record<string, Bit>): Bit {
  return evaluate(e, env);
}
