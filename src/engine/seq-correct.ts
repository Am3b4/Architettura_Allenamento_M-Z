// Automatic correction of sequential exercises (PRD F4, UAC-COR-9): automaton by
// equivalence (independent of state names and encoding), next-state and excitation tables
// cell by cell against the student's own earlier answers (propagated error), equations by
// simulation of the flip-flops, minimality. Detector item ids are generic ('aut.*',
// 'tab.*', 'exc.*', 'eq.*') and mapped onto the rubric by correct.ts (last id segment).

import { cost as exprCost, functionFromTable, matchesFunction } from './bool';
import { ffForbidden, ffNext, FF_PINS } from './circuit';
import { ffExcitation, fsmEquivalent, mooreToMealy, reachableStates, simulateFsm } from './fsm';
import { minimizeFsm } from './fsm-min';
import type { Detection, FoundError } from './grading';
import { minimizeSop } from './minimize';
import type { BoolExpr, BoolFunction, FlipFlopType, Fsm, MealyFsm, MooreFsm, Tri } from './types';

type Bit = 0 | 1;

const ok = (): Detection => ({ correct: true, wrong: false, errors: [], notes: [] });
const bits = (v: number, w: number) => (w === 0 ? '' : v.toString(2).padStart(w, '0'));
const list = (xs: string[], max = 6) =>
  xs.length > max ? `${xs.slice(0, max).join('; ')}; …` : xs.join('; ');

// ---------------------------------------------------------------- automaton

export interface AutomatonOptions {
  /** Model the statement asks for: a different (even if equivalent) one is 'aut.model'. */
  model?: 'mealy' | 'moore';
  /** Missing or redundant states are an error ('aut.states'), as in synthesis (E1). */
  minimal?: boolean;
}

function outOf(fsm: Fsm, s: string, i: string): string | undefined {
  return fsm.kind === 'mealy' ? fsm.output[s]?.[i] : fsm.output[s];
}

/** Both automata in a comparable form: Moore/Moore stays, otherwise both Mealy. */
function comparable(a: Fsm, b: Fsm): [Fsm, Fsm] {
  if (a.kind === 'moore' && b.kind === 'moore') return [a, b];
  return [a.kind === 'moore' ? mooreToMealy(a) : a, b.kind === 'moore' ? mooreToMealy(b) : b];
}

/**
 * Maps each reachable student state to a reference state: first pairing met by a BFS on the
 * product automaton, then refined so that each state matches the reference state that agrees
 * with it on the most outputs and transitions (the initial state stays paired with the
 * reference initial state). It is an estimate used to count the wrong cells.
 */
function mapStates(st: Fsm, ref: Fsm): Map<string, string> {
  const m = new Map<string, string>([[st.initial!, ref.initial!]]);
  const queue: [string, string][] = [[st.initial!, ref.initial!]];
  for (let h = 0; h < queue.length; h++) {
    const [x, y] = queue[h]!;
    for (const i of st.inputs) {
      const tx = st.next[x]?.[i];
      const ty = ref.next[y]?.[i];
      if (tx === undefined || ty === undefined || m.has(tx)) continue;
      m.set(tx, ty);
      queue.push([tx, ty]);
    }
  }
  const score = (s: string, r: string) => {
    let n = 0;
    if (st.kind === 'moore' && ref.kind === 'moore' && st.output[s] === ref.output[r]) n++;
    for (const i of st.inputs) {
      if (st.kind === 'mealy' && outOf(st, s, i) === outOf(ref, r, i)) n++;
      const t = st.next[s]?.[i];
      if (t !== undefined && m.get(t) === ref.next[r]?.[i]) n++;
    }
    return n;
  };
  for (let round = 0; round < 6; round++) {
    let changed = false;
    for (const s of m.keys()) {
      if (s === st.initial) continue;
      let best = m.get(s)!;
      let bestScore = score(s, best);
      for (const r of ref.states) {
        const sc = score(s, r);
        if (sc > bestScore) {
          best = r;
          bestScore = sc;
        }
      }
      if (best !== m.get(s)) {
        m.set(s, best);
        changed = true;
      }
    }
    if (!changed) break;
  }
  return m;
}

/** Output produced after `seq` (Mealy: by its last symbol; Moore: by the state reached). */
function outputAfter(fsm: Fsm, seq: string[]): string {
  try {
    const r = simulateFsm(fsm, fsm.initial!, seq);
    return r.outputs[r.outputs.length - 1] ?? '';
  } catch {
    return '(transizione non definita)';
  }
}

/**
 * Student automaton vs reference (both with `initial`, same input alphabet). Errors:
 * 'aut.transition' / 'aut.output' (counted on the cells of the table, estimated through a
 * state mapping), 'aut.states' (only with `minimal`), 'aut.model'.
 */
export function detectAutomaton(
  student: Fsm,
  reference: Fsm,
  opts: AutomatonOptions = {},
): Detection {
  const errors: FoundError[] = [];
  const notes: string[] = [];
  const modelName = (k: 'mealy' | 'moore') => (k === 'mealy' ? 'Mealy' : 'Moore');
  if (opts.model && student.kind !== opts.model) {
    errors.push({ itemId: 'aut.model' });
    notes.push(
      `È richiesto un automa di ${modelName(opts.model)}, hai scritto un automa di ${modelName(student.kind)}.`,
    );
  }
  const reach = reachableStates(student, student.initial!);
  const unreachable = student.states.filter((s) => !reach.includes(s));
  const refMin = minimizeFsm(reference).minimal;
  const stMin = minimizeFsm(student);
  if (opts.minimal) {
    const redundant = stMin.classes.filter((c) => c.length > 1);
    const wrongModel = Boolean(opts.model && student.kind !== opts.model);
    const tooFewStates = !wrongModel && stMin.classes.length < refMin.states.length;
    if (unreachable.length || redundant.length || tooFewStates) {
      errors.push({ itemId: 'aut.states' });
      if (unreachable.length)
        notes.push(`Stati non raggiungibili dallo stato iniziale: ${unreachable.join(', ')}.`);
      if (redundant.length)
        notes.push(
          `Stati equivalenti (ridondanti): ${redundant.map((c) => c.join(' ≡ ')).join('; ')}.`,
        );
      if (tooFewStates)
        notes.push(
          `Servono ${refMin.states.length} stati distinti, il tuo automa ne distingue ${stMin.classes.length}.`,
        );
    }
  }

  const eq = fsmEquivalent(student, reference);
  if (eq.equivalent) {
    if (!errors.length) return ok();
    return { correct: false, wrong: false, errors, notes };
  }

  const seq = eq.counterexample ?? [];
  notes.push(
    seq.length === 0
      ? `Già nello stato iniziale l’uscita è ${outputAfter(student, [])} invece di ${outputAfter(reference, [])}.`
      : `Controesempio più breve: con la sequenza ${seq.join(', ')} il tuo automa dà in uscita ${outputAfter(student, seq)}, ma deve dare ${outputAfter(reference, seq)}.`,
  );

  const [st, ref] = comparable(student, refMin);
  const m = mapStates(st, ref);
  const wrongNext: string[] = [];
  const wrongOut: string[] = [];
  let cells = 0;
  for (const s of reach) {
    const r = m.get(s);
    if (r === undefined) continue;
    if (st.kind === 'moore' && ref.kind === 'moore') {
      cells++;
      if (st.output[s] !== ref.output[r])
        wrongOut.push(`${s} (scritto ${st.output[s]}, atteso ${ref.output[r]})`);
    }
    for (const i of st.inputs) {
      cells += st.kind === 'mealy' ? 2 : 1;
      const t = st.next[s]?.[i];
      if (t === undefined || m.get(t) !== ref.next[r]?.[i]) wrongNext.push(`da ${s} con ${i}`);
      if (st.kind === 'mealy' && outOf(st, s, i) !== outOf(ref, r, i))
        wrongOut.push(`${s} con ${i} (scritto ${outOf(st, s, i)}, atteso ${outOf(ref, r, i)})`);
    }
  }
  if (wrongNext.length === 0 && wrongOut.length === 0) wrongNext.push('(non localizzata)');
  if (wrongNext.length) {
    errors.push({ itemId: 'aut.transition', count: wrongNext.length });
    notes.push(`Transizioni probabilmente errate: ${list(wrongNext)}.`);
  }
  if (wrongOut.length) {
    errors.push({ itemId: 'aut.output', count: wrongOut.length });
    notes.push(`Uscite probabilmente errate: ${list(wrongOut)}.`);
  }
  const bad = wrongNext.length + wrongOut.length;
  return { correct: false, wrong: bad > cells / 2, errors, notes };
}

/**
 * Automaton of an analysis (E3), whose states are named by their codes: compared cell by
 * cell with the reference ('aut.transition', 'aut.output', 'aut.model'). If the model
 * differs, outputs are compared on the transitions (Moore converted to Mealy).
 */
export function detectAutomatonByName(student: Fsm, reference: Fsm): Detection {
  const errors: FoundError[] = [];
  const notes: string[] = [];
  if (student.kind !== reference.kind) {
    errors.push({ itemId: 'aut.model' });
    notes.push(
      `Il circuito realizza un automa di ${reference.kind === 'mealy' ? 'Mealy' : 'Moore'}.`,
    );
  }
  const [st, ref] = comparable(student, reference);
  const missing = ref.states.filter((s) => !st.states.includes(s));
  const wrongNext: string[] = [];
  const wrongOut: string[] = [];
  let cells = 0;
  for (const s of ref.states) {
    if (st.kind === 'moore' && ref.kind === 'moore') {
      cells++;
      if (st.output[s] !== ref.output[s]) wrongOut.push(`${s} (atteso ${ref.output[s]})`);
    }
    for (const i of ref.inputs) {
      cells += st.kind === 'mealy' ? 2 : 1;
      if (st.next[s]?.[i] !== ref.next[s]?.[i])
        wrongNext.push(`da ${s} con ${i} (atteso ${ref.next[s]?.[i]})`);
      if (st.kind === 'mealy' && outOf(st, s, i) !== outOf(ref, s, i))
        wrongOut.push(`${s} con ${i} (atteso ${outOf(ref, s, i)})`);
    }
  }
  if (missing.length) notes.push(`Stati mancanti: ${missing.join(', ')}.`);
  if (wrongNext.length) {
    errors.push({ itemId: 'aut.transition', count: wrongNext.length });
    notes.push(`Transizioni errate: ${list(wrongNext)}.`);
  }
  if (wrongOut.length) {
    errors.push({ itemId: 'aut.output', count: wrongOut.length });
    notes.push(`Uscite errate: ${list(wrongOut)}.`);
  }
  if (!errors.length) return ok();
  const bad = wrongNext.length + wrongOut.length;
  return { correct: false, wrong: bad > cells / 2, errors, notes };
}

// ---------------------------------------------------------------- tables of the synthesis

/** Shape of a sequential synthesis: state variables and input/output bits, MSB first. */
export interface SeqShape {
  stateVars: string[];
  inputs: string[];
  outputs: string[];
}

/** Column names of the next-state table: `y1+`, `y0+`, then the outputs. */
export function nextStateColumns(shape: SeqShape): string[] {
  return [...shape.stateVars.map((v) => `${v}+`), ...shape.outputs];
}

/** Pin column names of the excitation table (`J1`, `K1`, `D0`…), FF of the MSB first. */
export function pinColumns(ffTypes: FlipFlopType[]): string[] {
  const n = ffTypes.length;
  return ffTypes.flatMap((t, k) => FF_PINS[t].map((p) => `${p}${n - 1 - k}`));
}

/**
 * Next-state table (rows = state code · input, MSB first) of an automaton under an encoding:
 * one column per next-state bit and per output; codes not used are don't care.
 */
export function encodedTable(
  fsm: Fsm,
  encoding: Record<string, string>,
  shape: SeqShape,
): Record<string, Tri[]> {
  const nS = shape.stateVars.length;
  const nI = shape.inputs.length;
  const names = nextStateColumns(shape);
  const cols: Record<string, Tri[]> = Object.fromEntries(names.map((n) => [n, []]));
  const byCode = new Map(fsm.states.map((s) => [encoding[s], s]));
  for (let c = 0; c < 1 << nS; c++) {
    const s = byCode.get(bits(c, nS));
    for (let i = 0; i < 1 << nI; i++) {
      const x = bits(i, nI);
      const t = s === undefined ? undefined : fsm.next[s]?.[x];
      const tc = t === undefined ? undefined : encoding[t];
      const out = s === undefined ? undefined : outOf(fsm, s, x);
      shape.stateVars.forEach((v, k) =>
        cols[`${v}+`]!.push(tc === undefined ? '-' : (Number(tc[k]) as Bit)),
      );
      shape.outputs.forEach((o, k) =>
        cols[o]!.push(out === undefined || out[k] === undefined ? '-' : (Number(out[k]) as Bit)),
      );
    }
  }
  return cols;
}

/** Encoding of the student's states: one distinct code each ('tab.encoding'). */
export function detectEncoding(
  states: string[],
  codes: Record<string, string>,
  width: number,
): Detection {
  const notes: string[] = [];
  const missing = states.filter((s) => !codes[s]);
  if (missing.length) notes.push(`Stati senza codice: ${missing.join(', ')}.`);
  const seen = new Map<string, string>();
  for (const s of states) {
    const c = codes[s];
    if (!c) continue;
    const other = seen.get(c);
    if (other) notes.push(`Gli stati ${other} e ${s} hanno lo stesso codice ${c}.`);
    seen.set(c, s);
  }
  if (states.length > 1 << width)
    notes.push(`${states.length} stati non si codificano con ${width} bit.`);
  if (!notes.length) return ok();
  return { correct: false, wrong: false, errors: [{ itemId: 'tab.encoding' }], notes };
}

/** Rows of a table (code · input) as text, e.g. "01·10". */
function rowName(row: number, shape: SeqShape): string {
  const nS = shape.stateVars.length;
  const nI = shape.inputs.length;
  const code = bits(row >> nI, nS);
  return nI ? `${code}·${bits(row & ((1 << nI) - 1), nI)}` : code;
}

/** Next-state table: wrong rows ('tab.row'); don't care rows are free. */
export function detectStateTable(
  expected: Record<string, Tri[]>,
  answer: Record<string, Tri[]>,
  shape: SeqShape,
): Detection {
  const names = Object.keys(expected);
  const rows = expected[names[0]!]!.length;
  const wrongRows: number[] = [];
  let care = 0;
  for (let r = 0; r < rows; r++) {
    const caring = names.filter((n) => expected[n]![r] !== '-');
    if (caring.length) care++;
    if (caring.some((n) => answer[n]?.[r] !== expected[n]![r])) wrongRows.push(r);
  }
  if (!wrongRows.length) return ok();
  return {
    correct: false,
    wrong: wrongRows.length > care / 2,
    errors: [{ itemId: 'tab.row', count: wrongRows.length }],
    notes: [
      `Righe errate (stato·ingresso): ${wrongRows.map((r) => rowName(r, shape)).join(', ')}.`,
    ],
  };
}

/** Excitation columns that drive each FF from the code to the next code ('-' = free). */
export function excitationColumns(
  next: Record<string, Tri[]>,
  ffTypes: FlipFlopType[],
  shape: SeqShape,
): Record<string, Tri[]> {
  const nS = shape.stateVars.length;
  const nI = shape.inputs.length;
  const cols: Record<string, Tri[]> = Object.fromEntries(pinColumns(ffTypes).map((p) => [p, []]));
  const rows = 1 << (nS + nI);
  for (let r = 0; r < rows; r++) {
    const code = bits(r >> nI, nS);
    ffTypes.forEach((t, k) => {
      const idx = nS - 1 - k;
      const qn = next[`${shape.stateVars[k]}+`]![r]!;
      const ex = qn === '-' ? null : ffExcitation(t, Number(code[k]) as Bit, qn);
      for (const p of FF_PINS[t]) cols[`${p}${idx}`]!.push(ex ? ex[p]! : '-');
    });
  }
  return cols;
}

/** All 0/1 completions of pin values with '-'. */
function completions(pins: Record<string, Tri>): Record<string, Bit>[] {
  let out: Record<string, Bit>[] = [{}];
  for (const [p, v] of Object.entries(pins)) {
    const vals: Bit[] = v === '-' ? [0, 1] : [v];
    out = out.flatMap((o) => vals.map((b) => ({ ...o, [p]: b })));
  }
  return out;
}

/**
 * Excitation table: each row must drive every FF from its code to the next code of `next`
 * (the student's next-state table when available), whatever the value of its '-' cells.
 * Errors: 'exc.table' (wrong rows), 'exc.sr11' (S = R = 1 written).
 */
export function detectExcitation(
  next: Record<string, Tri[]>,
  ffTypes: FlipFlopType[],
  answer: Record<string, Tri[]>,
  shape: SeqShape,
): Detection {
  const nS = shape.stateVars.length;
  const nI = shape.inputs.length;
  const rows = 1 << (nS + nI);
  const wrongRows: number[] = [];
  const sr11: number[] = [];
  let care = 0;
  for (let r = 0; r < rows; r++) {
    const code = bits(r >> nI, nS);
    let rowCare = false;
    let rowWrong = false;
    ffTypes.forEach((t, k) => {
      const idx = nS - 1 - k;
      const pins: Record<string, Tri> = {};
      for (const p of FF_PINS[t]) pins[p] = answer[`${p}${idx}`]?.[r] ?? '-';
      if (t === 'SR' && pins.S === 1 && pins.R === 1) sr11.push(r);
      const qn = next[`${shape.stateVars[k]}+`]?.[r];
      if (qn === undefined || qn === '-') return;
      rowCare = true;
      const q = Number(code[k]) as Bit;
      const good = completions(pins).every((c) => !ffForbidden(t, c) && ffNext(t, c, q) === qn);
      if (!good) rowWrong = true;
    });
    if (rowCare) care++;
    if (rowWrong) wrongRows.push(r);
  }
  const errors: FoundError[] = [];
  const notes: string[] = [];
  const srRows = [...new Set(sr11)];
  if (srRows.length) {
    errors.push({ itemId: 'exc.sr11' });
    notes.push(
      `Combinazione vietata S = R = 1 nelle righe ${srRows.map((r) => rowName(r, shape)).join(', ')}.`,
    );
  }
  const other = wrongRows.filter((r) => !srRows.includes(r));
  if (other.length) {
    errors.push({ itemId: 'exc.table' });
    notes.push(
      `Righe in cui gli ingressi dei FF non portano allo stato futuro della tabella: ${other.map((r) => rowName(r, shape)).join(', ')} (controlla la tabella di eccitazione del FF).`,
    );
  }
  if (!errors.length) return ok();
  return { correct: false, wrong: other.length > care / 2, errors, notes };
}

/** Function of a table column over [...stateVars, ...inputs]. */
export function columnFunction(col: Tri[], shape: SeqShape): BoolFunction {
  return functionFromTable({ vars: [...shape.stateVars, ...shape.inputs], values: col });
}

function minLiterals(f: BoolFunction): number {
  return minimizeSop(f).cost.literals;
}

/**
 * Equation of a FF input or output. `candidates` = functions it may realise, in order of
 * preference (e.g. the student's excitation column, then the one obtained by simulating the
 * FF on the next-state table): matching any of them is correct (propagated error).
 * Errors: 'eq.notequiv', 'eq.dc' (minimal only if the don't cares are read as 0), 'eq.notmin'.
 */
export function detectSeqEquation(
  answer: BoolExpr,
  name: string,
  candidates: BoolFunction[],
): Detection {
  const matching = candidates.filter((c) => matchesFunction(answer, c).equivalent);
  if (matching.length === 0) {
    const d = matchesFunction(answer, candidates[0]!).differences;
    return {
      correct: false,
      wrong: false,
      errors: [{ itemId: 'eq.notequiv' }],
      notes: [
        `${name}: non equivalente, sbaglia le righe ${d.slice(0, 8).join(', ')}${d.length > 8 ? ', …' : ''}.`,
      ],
    };
  }
  // Prefer the matching candidate with the most don't cares (e.g. FF excitation from the
  // next-state table), so filling '-' with 0/1 in the excitation table cannot bypass eq.dc.
  const f = matching.reduce((best, c) => (c.dc.length > best.dc.length ? c : best));
  const lits = exprCost(answer).literals;
  const best = minLiterals(f);
  if (lits <= best) return ok();
  const noDc = minLiterals({ vars: f.vars, on: f.on, dc: [] });
  const dcIssue = f.dc.length > 0 && lits <= noDc;
  return {
    correct: false,
    wrong: false,
    errors: [{ itemId: dcIssue ? 'eq.dc' : 'eq.notmin' }],
    notes: [
      dcIssue
        ? `${name}: equivalente, ma non sfrutta i don’t care (${lits} letterali, ne bastano ${best}).`
        : `${name}: equivalente ma non minima (${lits} letterali, ne bastano ${best}).`,
    ],
  };
}

export type { MealyFsm, MooreFsm };
