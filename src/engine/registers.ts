// Registers, counters and register interconnection engine (course topic P2).
// Pure TypeScript, no UI/DOM. User-facing error messages are in Italian.
//
// Conventions (course slides on registers/counters/interconnection):
// - A register is a bit string, FF1 = leftmost character = MSB. "Right" moves FF i into FF i+1
//   (towards the LSB, string end); "left" moves FF i into FF i-1 (towards the MSB).
// - Shift: the exiting bit is lost and the opposite end is filled with a serial-in bit (default 0).
//   Arithmetic right shift keeps the MSB. Rotation re-inserts the exiting bit at the other end
//   (right rotation = "antiorario", left rotation = "orario").
// - Counters are clocked on the falling edge. Synchronous counters are synthesized from the state
//   table with don't cares on unused codes. Asynchronous counters use FFs in toggle mode: FF i+1
//   is clocked by y_i when counting up, by its complement when counting down.
// - Interconnection: MUX selects the source, decoder AND a global write signal enables the
//   destination, mesh = one MUX per destination, bus = tri-state buffers da_Ri plus in_Ri.

import { formatBool, fromPatterns, functionFromTable } from './bool';
import { evalExpr, ffForbidden, ffNext, FF_PINS } from './circuit';
import { ffExcitation } from './fsm';
import { minimizeSop } from './minimize';
import type { BoolExpr, BoolFunction, FlipFlopType, Pattern, Tri } from './types';

type Bit = 0 | 1;

const bin = (value: number, width: number): string =>
  width === 0 ? '' : value.toString(2).padStart(width, '0');

function checkBits(s: string, what = 'Il registro'): void {
  if (!/^[01]+$/.test(s)) throw new Error(`${what} deve essere una stringa di bit non vuota.`);
}

// ================================================================ registers

export type RegisterOp =
  | { op: 'hold' }
  | { op: 'shiftLeft'; serialIn?: Bit }
  | { op: 'shiftRight'; serialIn?: Bit }
  | { op: 'arithShiftRight' }
  | { op: 'rotateLeft' }
  | { op: 'rotateRight' }
  | { op: 'load'; value: string };

export interface RegisterStep {
  next: string;
  /** Bit leaving the register (shifts, rotations: the wrapping bit); null for hold/load. */
  out: Bit | null;
}

/** One clock edge of a register with the given operation. */
export function registerStep(state: string, op: RegisterOp): RegisterStep {
  checkBits(state);
  const n = state.length;
  const first = state[0]!;
  const last = state[n - 1]!;
  switch (op.op) {
    case 'hold':
      return { next: state, out: null };
    case 'shiftLeft':
      return { next: state.slice(1) + String(op.serialIn ?? 0), out: Number(first) as Bit };
    case 'shiftRight':
      return { next: String(op.serialIn ?? 0) + state.slice(0, -1), out: Number(last) as Bit };
    case 'arithShiftRight':
      return { next: first + state.slice(0, -1), out: Number(last) as Bit };
    case 'rotateLeft':
      return { next: state.slice(1) + first, out: Number(first) as Bit };
    case 'rotateRight':
      return { next: last + state.slice(0, -1), out: Number(last) as Bit };
    case 'load':
      checkBits(op.value, 'Il dato da caricare');
      if (op.value.length !== n) {
        throw new Error(`Il dato da caricare deve avere ${n} bit (ne ha ${op.value.length}).`);
      }
      return { next: op.value, out: null };
  }
}

export interface RegisterSimulation {
  /** states[0] = initial, states[t] = content after clock t. */
  states: string[];
  /** outs[t-1] = bit leaving at clock t (null if none). */
  outs: (Bit | null)[];
  /** Concatenation of the exiting bits, in exit order. */
  serialOut: string;
}

/** Apply one operation per clock edge and record every intermediate state. */
export function simulateRegister(initial: string, ops: RegisterOp[]): RegisterSimulation {
  checkBits(initial);
  const states = [initial];
  const outs: (Bit | null)[] = [];
  for (const op of ops) {
    const r = registerStep(states[states.length - 1]!, op);
    states.push(r.next);
    outs.push(r.out);
  }
  return { states, outs, serialOut: outs.filter((b) => b !== null).join('') };
}

/**
 * Universal register control codes. The course has no named universal register (it uses the
 * signals shift/right/hold/load of single shifters); this 2-bit encoding is a site convention.
 */
export const UNIVERSAL_CODES = {
  '00': 'hold',
  '01': 'shiftRight',
  '10': 'shiftLeft',
  '11': 'load',
} as const;
export type UniversalCode = keyof typeof UNIVERSAL_CODES;

export interface UniversalInputs {
  /** Parallel data (code 11). */
  parallel?: string;
  /** Serial input used by the selected shift (default 0). */
  serialIn?: Bit;
}

/** Translate a universal control code into the operation it selects. */
export function universalToOp(code: UniversalCode, inputs: UniversalInputs = {}): RegisterOp {
  switch (UNIVERSAL_CODES[code]) {
    case 'hold':
      return { op: 'hold' };
    case 'shiftRight':
      return { op: 'shiftRight', serialIn: inputs.serialIn ?? 0 };
    case 'shiftLeft':
      return { op: 'shiftLeft', serialIn: inputs.serialIn ?? 0 };
    case 'load':
      if (inputs.parallel === undefined)
        throw new Error('Manca il dato parallelo per il codice 11.');
      return { op: 'load', value: inputs.parallel };
  }
}

/** One clock edge of the universal register. */
export function universalStep(
  state: string,
  code: UniversalCode,
  inputs: UniversalInputs = {},
): RegisterStep {
  return registerStep(state, universalToOp(code, inputs));
}

export interface RegisterMistake {
  kind:
    | 'oppositeDirection'
    | 'rotateAsShift'
    | 'shiftAsRotate'
    | 'wrongSerialIn'
    | 'logicalInsteadOfArithmetic';
  label: string;
  /** Wrong result a student would write (always different from the correct one). */
  result: string;
}

/** Plausible wrong results for one clock of `op` (never equal to the correct result). */
export function registerMistakes(state: string, op: RegisterOp): RegisterMistake[] {
  const correct = registerStep(state, op).next;
  const out: RegisterMistake[] = [];
  const add = (kind: RegisterMistake['kind'], label: string, alt: RegisterOp): void => {
    const result = registerStep(state, alt).next;
    if (result !== correct && !out.some((m) => m.kind === kind && m.result === result)) {
      out.push({ kind, label, result });
    }
  };
  switch (op.op) {
    case 'shiftLeft':
      add('oppositeDirection', 'Scorrimento nella direzione opposta', {
        op: 'shiftRight',
        serialIn: op.serialIn,
      });
      add('shiftAsRotate', 'Rotazione al posto dello scorrimento', { op: 'rotateLeft' });
      add('wrongSerialIn', 'Bit entrante sbagliato', {
        op: 'shiftLeft',
        serialIn: ((op.serialIn ?? 0) ^ 1) as Bit,
      });
      break;
    case 'shiftRight':
      add('oppositeDirection', 'Scorrimento nella direzione opposta', {
        op: 'shiftLeft',
        serialIn: op.serialIn,
      });
      add('shiftAsRotate', 'Rotazione al posto dello scorrimento', { op: 'rotateRight' });
      add('wrongSerialIn', 'Bit entrante sbagliato', {
        op: 'shiftRight',
        serialIn: ((op.serialIn ?? 0) ^ 1) as Bit,
      });
      break;
    case 'arithShiftRight':
      add('logicalInsteadOfArithmetic', 'Scorrimento logico: il segno non viene mantenuto', {
        op: 'shiftRight',
        serialIn: 0,
      });
      add('shiftAsRotate', 'Rotazione al posto dello scorrimento', { op: 'rotateRight' });
      add('oppositeDirection', 'Scorrimento nella direzione opposta', { op: 'shiftLeft' });
      break;
    case 'rotateLeft':
      add('oppositeDirection', 'Rotazione nel verso opposto', { op: 'rotateRight' });
      add('rotateAsShift', 'Scorrimento al posto della rotazione', { op: 'shiftLeft' });
      break;
    case 'rotateRight':
      add('oppositeDirection', 'Rotazione nel verso opposto', { op: 'rotateLeft' });
      add('rotateAsShift', 'Scorrimento al posto della rotazione', { op: 'shiftRight' });
      break;
    default:
      break;
  }
  return out;
}

// ================================================================ synchronous counters

export type CounterDirection = 'up' | 'down' | 'bidirectional';

export interface CounterSpec {
  /** Number of FFs n (state code y_{n-1}..y_0, y_{n-1} = MSB). */
  width: number;
  ffType: FlipFlopType;
  /** Cyclic sequence of state values; takes precedence over `modulus`. */
  sequence?: number[];
  /** Modulus k <= 2^n: sequence 0..k-1 (default 2^n). */
  modulus?: number;
  /** 'up' follows the sequence, 'down' reverses it, 'bidirectional' adds the input `u` (1 = up). */
  direction?: CounterDirection;
  /** Adds parallel load: PL = 1 forces p_{n-1}..p_0 as next state. */
  preload?: boolean;
}

/** Cyclic sequence of a counter (cyclic up order; the direction is applied by the caller). */
export function counterSequence(
  modulus: number,
  direction: 'up' | 'down' = 'up',
  start?: number,
  length?: number,
): number[] {
  if (!Number.isInteger(modulus) || modulus < 1) throw new Error('Il modulo deve essere >= 1.');
  const s = start ?? (direction === 'up' ? 0 : modulus - 1);
  const len = length ?? modulus;
  const step = direction === 'up' ? 1 : -1;
  return Array.from({ length: len }, (_, t) => (((s + step * t) % modulus) + modulus) % modulus);
}

export interface CounterRow {
  /** Input values as a string, in `inputVars` order ('' if no inputs). */
  inputs: string;
  /** Present state code. */
  state: string;
  /** Next-state code, '-' per bit where unspecified (unused state). */
  next: string;
  /** Excitation values keyed by pin and FF index, e.g. J2, K2. */
  pins: Record<string, Tri>;
}

export interface CounterCircuit {
  width: number;
  ffType: FlipFlopType;
  /** y_{n-1}..y_0. */
  stateVars: string[];
  /** Possibly empty: [PL, p_{n-1}..p_0] then [u]. */
  inputVars: string[];
  /** Excitation equation per pin name (J2, K0, D1, ...) over [...inputVars, ...stateVars]. */
  equations: Record<string, BoolExpr>;
}

export interface CounterSynthesis {
  sequence: number[];
  direction: CounterDirection;
  circuit: CounterCircuit;
  vars: string[];
  /** Rows in minterm order (inputs MSB-first, then state). */
  table: CounterRow[];
  /** One incompletely specified function per excitation pin. */
  functions: Record<string, BoolFunction>;
  /** Minimal SOP patterns and expression text per pin. */
  sop: Record<string, { patterns: Pattern[]; expr: BoolExpr; text: string }>;
}

const pinNames = (type: FlipFlopType, width: number): string[] => {
  const out: string[] = [];
  for (let i = width - 1; i >= 0; i--) for (const p of FF_PINS[type]) out.push(`${p}${i}`);
  return out;
};

/** Synthesize a synchronous counter; throws if the equations do not realize the sequence. */
export function counterSynthesis(spec: CounterSpec): CounterSynthesis {
  const n = spec.width;
  if (!Number.isInteger(n) || n < 1 || n > 6) throw new Error('Il numero di FF deve essere 1..6.');
  const size = 1 << n;
  const direction = spec.direction ?? 'up';
  const k = spec.modulus ?? size;
  if (!spec.sequence && (!Number.isInteger(k) || k < 1 || k > size)) {
    throw new Error(`Il modulo deve essere compreso tra 1 e ${size}.`);
  }
  const sequence = spec.sequence ?? Array.from({ length: k }, (_, i) => i);
  if (sequence.length === 0) throw new Error('La sequenza è vuota.');
  if (new Set(sequence).size !== sequence.length) {
    throw new Error('La sequenza contiene stati ripetuti.');
  }
  if (sequence.some((s) => !Number.isInteger(s) || s < 0 || s >= size)) {
    throw new Error(`Gli stati devono essere compresi tra 0 e ${size - 1}.`);
  }
  const stateVars = Array.from({ length: n }, (_, i) => `y${n - 1 - i}`);
  const inputVars: string[] = [];
  if (spec.preload) inputVars.push('PL', ...Array.from({ length: n }, (_, i) => `p${n - 1 - i}`));
  if (direction === 'bidirectional') inputVars.push('u');
  const vars = [...inputVars, ...stateVars];
  const nIn = inputVars.length;
  const names = pinNames(spec.ffType, n);

  const succ = (s: number, up: boolean): number | null => {
    const idx = sequence.indexOf(s);
    if (idx < 0) return null;
    const len = sequence.length;
    return sequence[(idx + (up ? 1 : len - 1)) % len]!;
  };

  const table: CounterRow[] = [];
  const values: Record<string, Tri[]> = Object.fromEntries(names.map((p) => [p, [] as Tri[]]));
  for (let inp = 0; inp < 1 << nIn; inp++) {
    const inBits = bin(inp, nIn);
    const env = (name: string): Bit => Number(inBits[inputVars.indexOf(name)]) as Bit;
    for (let s = 0; s < size; s++) {
      let next: number | null;
      if (spec.preload && env('PL') === 1) {
        next = 0;
        for (let i = 0; i < n; i++) next |= env(`p${i}`) << i;
      } else if (direction === 'down') next = succ(s, false);
      else if (direction === 'bidirectional') next = succ(s, env('u') === 1);
      else next = succ(s, true);
      const pins: Record<string, Tri> = {};
      for (let i = 0; i < n; i++) {
        const q = ((s >> i) & 1) as Bit;
        const ex =
          next === null
            ? Object.fromEntries(FF_PINS[spec.ffType].map((p) => [p, '-' as Tri]))
            : ffExcitation(spec.ffType, q, ((next >> i) & 1) as Bit);
        for (const [p, v] of Object.entries(ex)) pins[`${p}${i}`] = v;
      }
      for (const p of names) values[p]!.push(pins[p]!);
      table.push({
        inputs: inBits,
        state: bin(s, n),
        next: next === null ? '-'.repeat(n) : bin(next, n),
        pins,
      });
    }
  }

  const functions: Record<string, BoolFunction> = {};
  const sop: CounterSynthesis['sop'] = {};
  const equations: Record<string, BoolExpr> = {};
  for (const p of names) {
    const f = functionFromTable({ vars, values: values[p]! });
    functions[p] = f;
    const patterns = minimizeSop(f).solutions[0] ?? [];
    const expr = fromPatterns(patterns, vars, 'sop');
    sop[p] = { patterns, expr, text: formatBool(expr) };
    equations[p] = expr;
  }
  const circuit: CounterCircuit = {
    width: n,
    ffType: spec.ffType,
    stateVars,
    inputVars,
    equations,
  };

  // Verify against the specification on every specified row.
  table.forEach((row, idx) => {
    if (row.next.includes('-')) return;
    const inputs = inputsOf(circuit, row.inputs);
    const r = counterStep(circuit, idx & (size - 1), inputs);
    if (r.next !== parseInt(row.next, 2)) {
      throw new Error(`Le equazioni non realizzano la sequenza (stato ${row.state}).`);
    }
  });
  return { sequence, direction, circuit, vars, table, functions, sop };
}

function inputsOf(c: CounterCircuit, bits: string): Record<string, Bit> {
  return Object.fromEntries(c.inputVars.map((v, i) => [v, Number(bits[i]) as Bit]));
}

export interface CounterStepResult {
  /** Pin values per FF index (pins[i].J ...). */
  pins: Record<string, Bit>[];
  /** Next state value, null if some SR FF receives S = R = 1. */
  next: number | null;
  forbidden: boolean;
}

/** One clock edge of a synchronous counter described by its equations. */
export function counterStep(
  c: CounterCircuit,
  state: number,
  inputs: Record<string, Bit> = {},
): CounterStepResult {
  const env: Record<string, Bit> = { ...inputs };
  c.stateVars.forEach((v, i) => (env[v] = ((state >> (c.width - 1 - i)) & 1) as Bit));
  const pins: Record<string, Bit>[] = [];
  let next = 0;
  let forbidden = false;
  for (let i = 0; i < c.width; i++) {
    const p: Record<string, Bit> = {};
    for (const pin of FF_PINS[c.ffType]) {
      const e = c.equations[`${pin}${i}`];
      if (!e) throw new Error(`Manca l'equazione di ${pin}${i}.`);
      p[pin] = evalExpr(e, env);
    }
    pins.push(p);
    if (ffForbidden(c.ffType, p)) forbidden = true;
    else next |= ffNext(c.ffType, p, ((state >> i) & 1) as Bit) << i;
  }
  return { pins, next: forbidden ? null : next, forbidden };
}

export interface CounterTraceRow {
  clock: number;
  state: string;
  inputs: Record<string, Bit>;
  /** Excitation pins per FF, index 0 = y0. */
  pins: Record<string, Bit>[];
  next: string | null;
}

/** States visited from `start` for `clocks` edges (stops early on a forbidden SR input). */
export function counterTrace(
  c: CounterCircuit,
  start: number,
  clocks: number,
  inputs: Record<string, Bit> | ((t: number) => Record<string, Bit>) = {},
): { states: string[]; values: number[]; rows: CounterTraceRow[] } {
  const values = [start];
  const rows: CounterTraceRow[] = [];
  for (let t = 0; t < clocks; t++) {
    const inp = typeof inputs === 'function' ? inputs(t) : inputs;
    const s = values[values.length - 1]!;
    const r = counterStep(c, s, inp);
    rows.push({
      clock: t + 1,
      state: bin(s, c.width),
      inputs: inp,
      pins: r.pins,
      next: r.next === null ? null : bin(r.next, c.width),
    });
    if (r.next === null) break;
    values.push(r.next);
  }
  return { states: values.map((v) => bin(v, c.width)), values, rows };
}

export interface SelfCorrectionRow {
  state: number;
  /** Visited states from `state` until a valid state is reached (valid state included). */
  path: number[];
  /** Number of clocks needed to re-enter the valid sequence (null if it never does). */
  clocks: number | null;
  /** First valid state reached. */
  enters: number | null;
}

/** Where each state outside `valid` goes (self-correction analysis). */
export function counterSelfCorrection(
  c: CounterCircuit,
  valid: number[],
  inputs: Record<string, Bit> = {},
): SelfCorrectionRow[] {
  const validSet = new Set(valid);
  const rows: SelfCorrectionRow[] = [];
  for (let s = 0; s < 1 << c.width; s++) {
    if (validSet.has(s)) continue;
    const path = [s];
    const seen = new Set(path);
    let cur = s;
    let enters: number | null = null;
    for (;;) {
      const nx = counterStep(c, cur, inputs).next;
      if (nx === null) break;
      path.push(nx);
      if (validSet.has(nx)) {
        enters = nx;
        break;
      }
      if (seen.has(nx)) break;
      seen.add(nx);
      cur = nx;
    }
    rows.push({ state: s, path, clocks: enters === null ? null : path.length - 1, enters });
  }
  return rows;
}

export interface CounterMistake {
  kind: 'noWrap' | 'resetAsSynchronous' | 'wrongDirection';
  label: string;
  sequence: number[];
}

/**
 * Wrong sequences a student may write for a MOD-k counter on `width` FFs (never equal to the
 * correct one). `resetAsSynchronous`: the asynchronous-reset state is counted as a valid state.
 */
export function counterMistakes(args: {
  width: number;
  modulus: number;
  direction: 'up' | 'down';
  start?: number;
  length: number;
}): { correct: number[]; mistakes: CounterMistake[] } {
  const { width, modulus, direction, length } = args;
  const size = 1 << width;
  const up = direction === 'up';
  const start = args.start ?? (up ? 0 : modulus - 1);
  const run = (mod: number, dir: 'up' | 'down'): number[] =>
    counterSequence(mod, dir, start, length);
  const correct = run(modulus, direction);
  const cand: CounterMistake[] = [
    {
      kind: 'noWrap',
      label: `Il contatore non torna a ${up ? 0 : modulus - 1} al modulo ${modulus}`,
      sequence: counterSequence(size, direction, start % size, length),
    },
    {
      kind: 'resetAsSynchronous',
      label: up
        ? `Lo stato ${modulus} (transitorio del reset asincrono) è contato come valido`
        : `Lo stato ${size - 1} (transitorio del reset asincrono) è contato come valido`,
      sequence: up
        ? counterSequence(modulus + 1, 'up', start, length)
        : counterSequence(modulus + 1, 'down', start, length).map((v) =>
            v === modulus ? size - 1 : v,
          ),
    },
    {
      kind: 'wrongDirection',
      label: 'Conteggio in direzione opposta',
      sequence: run(modulus, up ? 'down' : 'up'),
    },
  ];
  const mistakes = cand.filter(
    (m) =>
      m.sequence.join() !== correct.join() &&
      // keep only plausible candidates (states fit the register)
      m.sequence.every((v) => v >= 0 && v < size),
  );
  return { correct, mistakes };
}

// ================================================================ asynchronous counters

export interface AsyncCounterSpec {
  width: number;
  direction: 'up' | 'down';
  /** Modulus k <= 2^n (default 2^n, no reset logic). */
  modulus?: number;
}

export interface AsyncResetLogic {
  /** State code that triggers the reset (transient state shown for an instant). */
  triggerState: number;
  /** FF indices (y_i) ANDed in the reset logic. */
  andBits: number[];
  /** Logic text, e.g. "y2 AND y0". */
  text: string;
  /** Value forced when the trigger is seen: 0 up (CLEAR of all FFs), k-1 down (PRESET/CLEAR). */
  resetTo: number;
  clearBits: number[];
  presetBits: number[];
}

/** Clock source of each FF: FF0 = clock, FF i+1 = y_i (up) or y_i' (down). */
export function asyncClockSources(width: number, direction: 'up' | 'down'): string[] {
  return Array.from({ length: width }, (_, i) =>
    i === 0 ? 'clock' : direction === 'up' ? `y${i - 1}` : `y${i - 1}'`,
  );
}

/**
 * Asynchronous reset logic of a MOD-k counter, or null if k = 2^n.
 * Up: reset when the state k appears (AND of the 1-bits of k, CLEAR all FFs).
 * Down: after 0 the counter underflows to 2^n-1 (AND of all bits), which forces k-1.
 */
export function asyncResetLogic(spec: AsyncCounterSpec): AsyncResetLogic | null {
  const n = spec.width;
  const size = 1 << n;
  const k = spec.modulus ?? size;
  if (!Number.isInteger(n) || n < 1 || n > 8) throw new Error('Il numero di FF deve essere 1..8.');
  if (!Number.isInteger(k) || k < 2 || k > size) {
    throw new Error(`Il modulo deve essere compreso tra 2 e ${size}.`);
  }
  if (k === size) return null;
  const all = Array.from({ length: n }, (_, i) => n - 1 - i);
  if (spec.direction === 'up') {
    const andBits = all.filter((i) => (k >> i) & 1);
    return {
      triggerState: k,
      andBits,
      text: andBits.map((i) => `y${i}`).join(' AND '),
      resetTo: 0,
      clearBits: all,
      presetBits: [],
    };
  }
  const target = k - 1;
  return {
    triggerState: size - 1,
    andBits: all,
    text: all.map((i) => `y${i}`).join(' AND '),
    resetTo: target,
    clearBits: all.filter((i) => !((target >> i) & 1)),
    presetBits: all.filter((i) => (target >> i) & 1),
  };
}

export interface AsyncClockRow {
  clock: number;
  before: string;
  /** States after each FF toggle while the change ripples through (last = settled value). */
  ripple: string[];
  /** Transient state shown before the asynchronous reset, null if none. */
  transient: string | null;
  after: string;
}

/** Simulate `clocks` falling edges of a ripple counter, exposing false counts and the reset. */
export function simulateAsyncCounter(
  spec: AsyncCounterSpec,
  clocks: number,
  start?: number,
): { states: string[]; rows: AsyncClockRow[]; reset: AsyncResetLogic | null } {
  const n = spec.width;
  const reset = asyncResetLogic(spec);
  const size = 1 << n;
  const k = spec.modulus ?? size;
  let s = start ?? (spec.direction === 'up' ? 0 : k - 1);
  if (s < 0 || s >= size) throw new Error(`Lo stato iniziale deve essere tra 0 e ${size - 1}.`);
  const states = [bin(s, n)];
  const rows: AsyncClockRow[] = [];
  for (let t = 1; t <= clocks; t++) {
    const before = s;
    const ripple: string[] = [];
    // FF0 toggles at every edge; FF i+1 toggles when its clock source has a falling edge.
    let cur = s;
    for (let i = 0; i < n; i++) {
      cur ^= 1 << i;
      ripple.push(bin(cur, n));
      const bit = (cur >> i) & 1;
      const fell = spec.direction === 'up' ? bit === 0 : bit === 1; // Q falls / Q' falls
      if (!fell) break;
    }
    let transient: string | null = null;
    let after = cur;
    if (reset && cur === reset.triggerState) {
      transient = bin(cur, n);
      after = reset.resetTo;
    }
    rows.push({ clock: t, before: bin(before, n), ripple, transient, after: bin(after, n) });
    s = after;
    states.push(bin(s, n));
  }
  return { states, rows, reset };
}

// ================================================================ interconnection

export type InterconnectScheme = 'fixed' | 'mux' | 'decoder' | 'mesh' | 'bus';

export interface InterconnectNet {
  scheme: InterconnectScheme;
  /** Number of registers N (R0..R{N-1}), N >= 2; any register can be source and destination. */
  registers: number;
  /** Fixed source index ('fixed', 'decoder'). */
  fixedSource?: number;
  /** Fixed destination index ('fixed', 'mux'). */
  fixedDest?: number;
}

export interface Transfer {
  from: number;
  to: number;
}

export interface ControlSignals {
  /** MUX select bits c1..cm (scheme 'mux'), null if idle. */
  sel: string | null;
  /** Decoder input bits (scheme 'decoder'), null if idle. */
  dec: string | null;
  /** Global write signal of the decoder scheme. */
  write: Bit;
  /** Select bits of the MUX of each destination (scheme 'mesh'), null if not written. */
  meshSel: (string | null)[];
  /** da_Ri tri-state enables of the bus (scheme 'bus'). */
  da: Bit[];
  /** in_Ri load enables, one per register. */
  load: Bit[];
}

/** Number of select bits m = ceil(log2 N). */
export const selectWidth = (registers: number): number =>
  Math.max(1, Math.ceil(Math.log2(registers)));

function checkNet(net: InterconnectNet): void {
  const N = net.registers;
  if (!Number.isInteger(N) || N < 2) throw new Error('Servono almeno 2 registri.');
  const inRange = (x: number | undefined): boolean => x !== undefined && x >= 0 && x < N;
  if ((net.scheme === 'fixed' || net.scheme === 'decoder') && !inRange(net.fixedSource)) {
    throw new Error('Sorgente fissa mancante o fuori intervallo.');
  }
  if ((net.scheme === 'fixed' || net.scheme === 'mux') && !inRange(net.fixedDest)) {
    throw new Error('Destinazione fissa mancante o fuori intervallo.');
  }
}

/** Control signals that realize the transfers of ONE clock cycle (empty list = idle cycle). */
export function interconnectControl(net: InterconnectNet, transfers: Transfer[]): ControlSignals {
  checkNet(net);
  const N = net.registers;
  const m = selectWidth(N);
  for (const t of transfers) {
    if (!(t.from >= 0 && t.from < N && t.to >= 0 && t.to < N)) {
      throw new Error(`Registro inesistente nel trasferimento R${t.from} → R${t.to}.`);
    }
  }
  if (new Set(transfers.map((t) => t.to)).size !== transfers.length) {
    throw new Error('Due trasferimenti nello stesso ciclo scrivono lo stesso registro.');
  }
  const sig: ControlSignals = {
    sel: null,
    dec: null,
    write: 0,
    meshSel: Array<string | null>(N).fill(null),
    da: Array<Bit>(N).fill(0),
    load: Array<Bit>(N).fill(0),
  };
  for (const t of transfers) sig.load[t.to] = 1;
  if (transfers.length === 0) return sig;
  const first = transfers[0]!;
  switch (net.scheme) {
    case 'fixed':
      if (transfers.length > 1 || first.from !== net.fixedSource || first.to !== net.fixedDest) {
        throw new Error(
          `Il collegamento fisso permette solo R${net.fixedSource} → R${net.fixedDest}.`,
        );
      }
      break;
    case 'mux':
      if (transfers.length > 1 || first.to !== net.fixedDest) {
        throw new Error(`Con il MUX la destinazione è sempre R${net.fixedDest}.`);
      }
      sig.sel = bin(first.from, m);
      break;
    case 'decoder':
      if (transfers.length > 1 || first.from !== net.fixedSource) {
        throw new Error(`Con il decodificatore la sorgente è sempre R${net.fixedSource}.`);
      }
      sig.dec = bin(first.to, m);
      sig.write = 1;
      break;
    case 'mesh':
      for (const t of transfers) sig.meshSel[t.to] = bin(t.from, m);
      break;
    case 'bus':
      if (transfers.some((t) => t.from !== first.from)) {
        throw new Error('Il bus ammette una sola sorgente per ciclo.');
      }
      sig.da[first.from] = 1;
      break;
  }
  return sig;
}

/** Inverse of interconnectControl: the transfers performed by the given signals. */
export function decodeControl(net: InterconnectNet, sig: ControlSignals): Transfer[] {
  checkNet(net);
  const N = net.registers;
  const parse = (bits: string): number => {
    const v = parseInt(bits, 2);
    if (!(v < N)) throw new Error(`Il selettore ${bits} non indica nessun registro (N = ${N}).`);
    return v;
  };
  switch (net.scheme) {
    case 'fixed':
      return sig.load[net.fixedDest!] === 1 ? [{ from: net.fixedSource!, to: net.fixedDest! }] : [];
    case 'mux':
      if (sig.load[net.fixedDest!] !== 1) return [];
      if (sig.sel === null) throw new Error('Selettore del MUX mancante.');
      return [{ from: parse(sig.sel), to: net.fixedDest! }];
    case 'decoder':
      if (sig.write !== 1) return [];
      if (sig.dec === null) throw new Error('Ingresso del decodificatore mancante.');
      return [{ from: net.fixedSource!, to: parse(sig.dec) }];
    case 'mesh': {
      const out: Transfer[] = [];
      sig.load.forEach((l, to) => {
        if (l !== 1) return;
        const s = sig.meshSel[to];
        if (s === null || s === undefined) throw new Error(`Selettore del MUX di R${to} mancante.`);
        out.push({ from: parse(s), to });
      });
      return out;
    }
    case 'bus': {
      const sources = sig.da.flatMap((d, i) => (d === 1 ? [i] : []));
      if (sources.length > 1) throw new Error('Conflitto sul bus: più di un da_Ri attivo.');
      const dests = sig.load.flatMap((l, i) => (l === 1 ? [i] : []));
      if (dests.length > 0 && sources.length === 0) {
        throw new Error('Nessun registro sorgente abilitato sul bus.');
      }
      return dests.map((to) => ({ from: sources[0]!, to }));
    }
  }
}

export interface TransferCycle {
  clock: number;
  transfers: Transfer[];
  signals: ControlSignals;
  /** Register contents after this clock. */
  after: string[];
}

/** Run one list of transfers per clock; all sources are read before any destination is written. */
export function simulateTransfers(
  net: InterconnectNet,
  initial: string[],
  cycles: Transfer[][],
): { states: string[][]; cycles: TransferCycle[] } {
  checkNet(net);
  if (initial.length !== net.registers) {
    throw new Error(
      `Servono ${net.registers} contenuti iniziali (ne sono stati dati ${initial.length}).`,
    );
  }
  initial.forEach((r) => checkBits(r));
  if (new Set(initial.map((r) => r.length)).size !== 1) {
    throw new Error('I registri devono avere tutti lo stesso numero di bit.');
  }
  const states = [initial.slice()];
  const out: TransferCycle[] = [];
  cycles.forEach((transfers, t) => {
    const signals = interconnectControl(net, transfers);
    const cur = states[states.length - 1]!;
    const next = cur.slice();
    for (const tr of decodeControl(net, signals)) next[tr.to] = cur[tr.from]!;
    states.push(next);
    out.push({ clock: t + 1, transfers, signals, after: next });
  });
  return { states, cycles: out };
}
