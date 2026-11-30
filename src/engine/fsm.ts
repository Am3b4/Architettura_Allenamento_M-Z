// Sequential-network engine: flip-flop tables, netlist analysis, automata utilities.
// Pure TypeScript, no UI/DOM. User-facing texts (steps, errors) are in Italian.

import { formatBool, fromPatterns, functionFromTable, truthTable } from './bool';
import { extractExpr, ffForbidden, ffNext, ffPins, simulateComb, FF_PINS } from './circuit';
import { minimizeSop } from './minimize';
import type { BoolExpr, FlipFlopType, Fsm, MealyFsm, MooreFsm, Netlist, Step, Tri } from './types';

type Bit = 0 | 1;

/** SR with S = R = 1 is forbidden: ffNext THROWS; test with ffForbidden() first. */
export { ffNext, ffForbidden };

// ---------------------------------------------------------------- flip-flop tables

/** Excitation pins needed to go from q to qNext ('-' = don't care). */
export function ffExcitation(type: FlipFlopType, q: Bit, qNext: Bit): Record<string, Tri> {
  switch (type) {
    case 'D':
      return { D: qNext };
    case 'T':
      return { T: (q ^ qNext) as Bit };
    case 'JK':
      return q === 0 ? { J: qNext, K: '-' } : { J: '-', K: (1 - qNext) as Bit };
    case 'SR':
      if (q === 0) return qNext === 0 ? { S: 0, R: '-' } : { S: 1, R: 0 };
      return qNext === 0 ? { S: 0, R: 1 } : { S: '-', R: 0 };
  }
}

export interface CharacteristicRow {
  pins: Record<string, Bit>;
  q: Bit;
  /** Next value; '-' marks a forbidden input combination (SR 11). */
  qNext: Bit | '-';
}

export interface ExcitationRow {
  q: Bit;
  qNext: Bit;
  pins: Record<string, Tri>;
}

/** Characteristic table rows, ordered by pins (MSB first as in FF_PINS) then q. */
export function characteristicTable(type: FlipFlopType): {
  pinNames: string[];
  rows: CharacteristicRow[];
} {
  const pinNames = FF_PINS[type];
  const rows: CharacteristicRow[] = [];
  for (let c = 0; c < 1 << pinNames.length; c++) {
    const pins: Record<string, Bit> = {};
    pinNames.forEach((p, i) => (pins[p] = ((c >> (pinNames.length - 1 - i)) & 1) as Bit));
    for (const q of [0, 1] as Bit[]) {
      rows.push({ pins, q, qNext: ffForbidden(type, pins) ? '-' : ffNext(type, pins, q) });
    }
  }
  return { pinNames, rows };
}

/** Excitation table rows for the four transitions 0→0, 0→1, 1→0, 1→1. */
export function excitationTable(type: FlipFlopType): { pinNames: string[]; rows: ExcitationRow[] } {
  const rows: ExcitationRow[] = [];
  for (const q of [0, 1] as Bit[]) {
    for (const qNext of [0, 1] as Bit[])
      rows.push({ q, qNext, pins: ffExcitation(type, q, qNext) });
  }
  return { pinNames: FF_PINS[type], rows };
}

// ---------------------------------------------------------------- sequential analysis

export interface TableRow {
  state: string;
  input: string;
  /** Next state code; 'X' repeated if the row is forbidden (SR 11). */
  next: string;
  output: string;
  forbidden?: boolean;
}

export interface PinEquation {
  /** Expression extracted from the netlist (structure preserved). */
  expr: BoolExpr;
  /** Minimal SOP over [...stateVars, ...inputVars]. */
  sop: BoolExpr;
}

export interface SequentialAnalysis {
  /** FF q signals, first = MSB of the state code. */
  stateVars: string[];
  inputVars: string[];
  /** excitation[ffId][pin]. */
  excitation: Record<string, Record<string, PinEquation>>;
  /** Q+ per FF, keyed by q signal (minimal SOP; forbidden rows are don't care). */
  nextStateEq: Record<string, BoolExpr>;
  /** Minimal SOP per netlist output. */
  outputEq: Record<string, BoolExpr>;
  table: TableRow[];
  fsm: Fsm;
  steps: Step[];
}

const bitsOf = (value: number, width: number): string =>
  width === 0 ? '' : value.toString(2).padStart(width, '0');

function minimalSop(values: Tri[], vars: string[]): BoolExpr {
  const res = minimizeSop(functionFromTable({ vars, values }));
  return fromPatterns(res.solutions[0] ?? [], vars, 'sop');
}

/** Analyze a sequential netlist (at least one flip-flop). Throws Error (Italian) if invalid. */
export function analyzeSequential(
  n: Netlist,
  opts?: { stateOrder?: string[] },
): SequentialAnalysis {
  const ffs = n.components.filter((c) => c.kind === 'ff');
  if (ffs.length === 0) throw new Error('La rete non contiene flip-flop.');
  const qs = ffs.map((f) => f.q);
  const stateVars = opts?.stateOrder ?? qs;
  if (stateVars.length !== qs.length || !qs.every((q) => stateVars.includes(q))) {
    throw new Error("L'ordine degli stati deve contenere esattamente le uscite Q dei flip-flop.");
  }
  const inputVars = [...n.inputs];
  const nS = stateVars.length;
  const nI = inputVars.length;
  const vars = [...stateVars, ...inputVars];
  const ffByQ = new Map(ffs.map((f) => [f.q, f]));

  // Full table by simulation.
  const table: TableRow[] = [];
  for (let s = 0; s < 1 << nS; s++) {
    const state = bitsOf(s, nS);
    const stEnv: Record<string, Bit> = {};
    stateVars.forEach((q, k) => (stEnv[q] = Number(state[k]) as Bit));
    for (let i = 0; i < 1 << nI; i++) {
      const input = bitsOf(i, nI);
      const inEnv: Record<string, Bit> = {};
      inputVars.forEach((x, k) => (inEnv[x] = Number(input[k]) as Bit));
      const values = simulateComb(n, inEnv, stEnv);
      let forbidden = false;
      let next = '';
      for (const q of stateVars) {
        const ff = ffByQ.get(q)!;
        const pins = ffPins(ff, values);
        if (ffForbidden(ff.type, pins)) {
          forbidden = true;
          next += 'X';
        } else next += String(ffNext(ff.type, pins, stEnv[q]!));
      }
      const output = n.outputs.map((o) => String(values[o])).join('');
      const row: TableRow = { state, input, next, output };
      if (forbidden) row.forbidden = true;
      table.push(row);
    }
  }

  // Equations.
  const excitation: SequentialAnalysis['excitation'] = {};
  for (const ff of ffs) {
    excitation[ff.id] = {};
    for (const pin of FF_PINS[ff.type]) {
      const expr = extractExpr(n, ff.inputs[pin]!);
      excitation[ff.id]![pin] = { expr, sop: minimalSop(truthTable(expr, vars).values, vars) };
    }
  }
  const nextStateEq: Record<string, BoolExpr> = {};
  stateVars.forEach((q, k) => {
    const values: Tri[] = table.map((r) => (r.forbidden ? '-' : (Number(r.next[k]) as Bit)));
    nextStateEq[q] = minimalSop(values, vars);
  });
  const outputEq: Record<string, BoolExpr> = {};
  n.outputs.forEach((o, k) => {
    outputEq[o] = minimalSop(
      table.map((r) => Number(r.output[k]) as Bit),
      vars,
    );
  });

  // Automaton.
  const states = Array.from({ length: 1 << nS }, (_, s) => bitsOf(s, nS));
  const inputs = Array.from({ length: 1 << nI }, (_, i) => bitsOf(i, nI));
  const initial = stateVars.map((q) => (ffByQ.get(q)!.init === 'set' ? '1' : '0')).join('');
  const next: Record<string, Record<string, string>> = {};
  for (const s of states) next[s] = {};
  for (const r of table) if (!r.forbidden) next[r.state]![r.input] = r.next;
  const isMoore = states.every((s) => {
    const outs = new Set(table.filter((r) => r.state === s).map((r) => r.output));
    return outs.size === 1;
  });
  let fsm: Fsm;
  if (isMoore) {
    const output: Record<string, string> = {};
    for (const r of table) output[r.state] = r.output;
    const m: MooreFsm = { kind: 'moore', states, inputs, initial, next, output };
    fsm = m;
  } else {
    const output: Record<string, Record<string, string>> = {};
    for (const s of states) output[s] = {};
    for (const r of table) output[r.state]![r.input] = r.output;
    const m: MealyFsm = { kind: 'mealy', states, inputs, initial, next, output };
    fsm = m;
  }

  // Steps (Italian).
  const steps: Step[] = [];
  steps.push({
    label: 'Variabili di stato',
    value: stateVars.join(', '),
    note: `La prima (${stateVars[0]}) è il bit più significativo dello stato.`,
  });
  for (const ff of ffs) {
    for (const pin of FF_PINS[ff.type]) {
      steps.push({
        label: `Equazione di eccitazione ${pin} del ${ff.id} (${ff.type})`,
        value: `${pin} = ${formatBool(excitation[ff.id]![pin]!.sop)}`,
      });
    }
  }
  for (const q of stateVars) {
    steps.push({
      label: `Equazione dello stato futuro di ${q}`,
      value: `${q}⁺ = ${formatBool(nextStateEq[q]!)}`,
    });
  }
  for (const o of n.outputs) {
    steps.push({
      label: `Equazione dell'uscita ${o}`,
      value: `${o} = ${formatBool(outputEq[o]!)}`,
    });
  }
  steps.push({
    label: 'Tabella degli stati futuri',
    value: table.map((r) => `${r.state} | ${r.input} → ${r.next} | ${r.output}`).join('\n'),
    note: `Colonne: stato (${stateVars.join('')}), ingresso (${inputVars.join('')}), stato futuro, uscita (${n.outputs.join('')}).${
      table.some((r) => r.forbidden)
        ? ' Le righe con X usano la combinazione vietata S = R = 1 del flip-flop SR.'
        : ''
    }`,
  });
  steps.push({
    label: 'Tipo di automa',
    value: isMoore ? 'Moore' : 'Mealy',
    note: isMoore
      ? "Nessuna uscita dipende direttamente dagli ingressi: l'uscita è funzione del solo stato."
      : "Almeno un'uscita dipende dagli ingressi oltre che dallo stato.",
  });
  steps.push({
    label: 'Stato di reset',
    value: initial,
    note: 'Dato dai flip-flop con reset (0) o con set (1).',
  });

  return { stateVars, inputVars, excitation, nextStateEq, outputEq, table, fsm, steps };
}

// ---------------------------------------------------------------- automata utilities

function step(fsm: Fsm, s: string, i: string): string | undefined {
  return fsm.next[s]?.[i];
}

/** BFS distances from `from` following defined transitions. */
function distances(fsm: Fsm, from: string): Map<string, number> {
  const dist = new Map<string, number>([[from, 0]]);
  const queue = [from];
  for (let h = 0; h < queue.length; h++) {
    const s = queue[h]!;
    for (const i of fsm.inputs) {
      const t = step(fsm, s, i);
      if (t !== undefined && !dist.has(t)) {
        dist.set(t, dist.get(s)! + 1);
        queue.push(t);
      }
    }
  }
  return dist;
}

/** States reachable from `from` (included), in BFS discovery order. */
export function reachableStates(fsm: Fsm, from: string): string[] {
  return [...distances(fsm, from).keys()];
}

/**
 * Shortest input sequence from `from` to `to`; among equal lengths the lexicographically
 * smallest w.r.t. the order of fsm.inputs. [] if from = to; null if unreachable.
 */
export function shortestInputSequence(fsm: Fsm, from: string, to: string): string[] | null {
  if (from === to) return [];
  const parent = new Map<string, { prev: string; input: string }>();
  const seen = new Set<string>([from]);
  const queue = [from];
  for (let h = 0; h < queue.length; h++) {
    const s = queue[h]!;
    for (const i of fsm.inputs) {
      const t = step(fsm, s, i);
      if (t === undefined || seen.has(t)) continue;
      seen.add(t);
      parent.set(t, { prev: s, input: i });
      if (t === to) {
        const seq: string[] = [];
        for (let c = t; c !== from;) {
          const p = parent.get(c)!;
          seq.push(p.input);
          c = p.prev;
        }
        return seq.reverse();
      }
      queue.push(t);
    }
  }
  return null;
}

/**
 * All shortest sequences from `from` to `to`, in lexicographic order (by fsm.inputs order).
 * `limit` caps the number returned (default 1000). Empty array if unreachable.
 */
export function allShortestSequences(fsm: Fsm, from: string, to: string, limit = 1000): string[][] {
  if (from === to) return [[]];
  const dFrom = distances(fsm, from);
  const target = dFrom.get(to);
  if (target === undefined) return [];
  const result: string[][] = [];
  const path: string[] = [];
  const dfs = (s: string): void => {
    if (result.length >= limit) return;
    const d = dFrom.get(s)!;
    if (s === to) {
      if (d === target) result.push([...path]);
      return;
    }
    if (d >= target) return;
    for (const i of fsm.inputs) {
      const t = step(fsm, s, i);
      if (t === undefined || dFrom.get(t) !== d + 1) continue;
      path.push(i);
      dfs(t);
      path.pop();
    }
  };
  dfs(from);
  return result;
}

/**
 * Run the automaton. `states` = visited states (start included, length k+1).
 * `outputs`: Mealy → output of each transition (length k); Moore → output of each visited
 * state (length k+1). Throws if a transition is undefined.
 */
export function simulateFsm(
  fsm: Fsm,
  start: string,
  inputs: string[],
): { states: string[]; outputs: string[] } {
  const states = [start];
  const outputs: string[] = [];
  let s = start;
  if (fsm.kind === 'moore') outputs.push(fsm.output[s] ?? '');
  for (const i of inputs) {
    const t = step(fsm, s, i);
    if (t === undefined)
      throw new Error(`Transizione non definita dallo stato ${s} con ingresso ${i}.`);
    if (fsm.kind === 'mealy') outputs.push(fsm.output[s]?.[i] ?? '');
    else outputs.push(fsm.output[t] ?? '');
    states.push(t);
    s = t;
  }
  return { states, outputs };
}

/**
 * Moore → Mealy: the output of a transition is the output of the state it enters
 * (so the Mealy output sequence equals the Moore sequence without the initial output).
 */
export function mooreToMealy(fsm: MooreFsm): MealyFsm {
  const output: Record<string, Record<string, string>> = {};
  for (const s of fsm.states) {
    output[s] = {};
    for (const i of fsm.inputs) {
      const t = step(fsm, s, i);
      if (t !== undefined) output[s]![i] = fsm.output[t] ?? '';
    }
  }
  const m: MealyFsm = {
    kind: 'mealy',
    states: [...fsm.states],
    inputs: [...fsm.inputs],
    next: fsm.next,
    output,
  };
  if (fsm.initial !== undefined) m.initial = fsm.initial;
  return m;
}

/**
 * Equivalence from the initial states (BFS on the product automaton). Both must have the same
 * input alphabet and an `initial` state. Two Moore machines compare state outputs; otherwise
 * Moore is first converted with mooreToMealy and transition outputs are compared.
 * The counterexample is an input sequence after which the outputs differ.
 */
export function fsmEquivalent(a: Fsm, b: Fsm): { equivalent: boolean; counterexample?: string[] } {
  if (a.initial === undefined || b.initial === undefined) {
    throw new Error('Entrambi gli automi devono avere uno stato iniziale.');
  }
  if (a.inputs.length !== b.inputs.length || a.inputs.some((x, k) => x !== b.inputs[k])) {
    throw new Error('Gli automi hanno alfabeti di ingresso diversi.');
  }
  const bothMoore = a.kind === 'moore' && b.kind === 'moore';
  const ma = !bothMoore && a.kind === 'moore' ? mooreToMealy(a) : a;
  const mb = !bothMoore && b.kind === 'moore' ? mooreToMealy(b) : b;
  const key = (x: string, y: string): string => `${x}\u0000${y}`;
  const seen = new Set<string>([key(a.initial, b.initial)]);
  const queue: { x: string; y: string; path: string[] }[] = [
    { x: a.initial, y: b.initial, path: [] },
  ];
  for (let h = 0; h < queue.length; h++) {
    const { x, y, path } = queue[h]!;
    if (bothMoore && (ma as MooreFsm).output[x] !== (mb as MooreFsm).output[y]) {
      return { equivalent: false, counterexample: path };
    }
    for (const i of a.inputs) {
      const tx = step(ma, x, i);
      const ty = step(mb, y, i);
      if ((tx === undefined) !== (ty === undefined)) {
        return { equivalent: false, counterexample: [...path, i] };
      }
      if (tx === undefined || ty === undefined) continue;
      if (!bothMoore && (ma as MealyFsm).output[x]?.[i] !== (mb as MealyFsm).output[y]?.[i]) {
        return { equivalent: false, counterexample: [...path, i] };
      }
      const k = key(tx, ty);
      if (!seen.has(k)) {
        seen.add(k);
        queue.push({ x: tx, y: ty, path: [...path, i] });
      }
    }
  }
  return { equivalent: true };
}
