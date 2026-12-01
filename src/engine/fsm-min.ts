// FSM minimization with the triangular (implication) table. Pure TypeScript.
import { reachableStates } from './fsm';
import type { Fsm, MealyFsm, MooreFsm, Step } from './types';

/** Key of an unordered pair, in the order of `states`: `${a}|${b}` with a first. */
export function pairKey(a: string, b: string, states: string[]): string {
  return states.indexOf(a) <= states.indexOf(b) ? `${a}|${b}` : `${b}|${a}`;
}

export interface PairCell {
  /** a precedes b in the state order. */
  a: string;
  b: string;
  /** Round in which the pair is marked distinguishable: 0 = different outputs; k >= 1 = some input leads to a pair marked at a round < k; null = equivalent. */
  round: number | null;
  /** Round 0: input (Mealy) on which outputs differ, or null (Moore state output). Round >= 1: input and target pair. */
  reason?: { input: string | null } | { input: string; to: [string, string] };
}

export interface FsmMinimization {
  /** Considered states = reachable from the initial state (all if `initial` is missing). */
  states: string[];
  unreachable: string[];
  /** All pairs (i<j) in the order of `states`, row by row. */
  table: PairCell[];
  /** Equivalence classes, each in `states` order; classes sorted by first state. */
  classes: string[][];
  /** Minimal automaton; each class is named after its first state. */
  minimal: Fsm;
  /** Step-by-step explanation in Italian. */
  steps: Step[];
}

function nextOf(fsm: Fsm, s: string, i: string): string | undefined {
  return fsm.next[s]?.[i];
}

/** Round-0 distinguishing input: null = Moore state output, undefined = not distinguished. */
function outputDiff(fsm: Fsm, a: string, b: string): { input: string | null } | undefined {
  if (fsm.kind === 'moore') {
    if (fsm.output[a] !== fsm.output[b]) return { input: null };
    for (const i of fsm.inputs) {
      const ta = nextOf(fsm, a, i);
      const tb = nextOf(fsm, b, i);
      if ((ta === undefined) !== (tb === undefined)) return { input: i };
    }
    return undefined;
  }
  for (const i of fsm.inputs) {
    const ta = nextOf(fsm, a, i);
    const tb = nextOf(fsm, b, i);
    if ((ta === undefined) !== (tb === undefined)) return { input: i };
    if (ta === undefined) continue;
    if (fsm.output[a]?.[i] !== fsm.output[b]?.[i]) return { input: i };
  }
  return undefined;
}

export function minimizeFsm(fsm: Fsm): FsmMinimization {
  const reach =
    fsm.initial === undefined ? new Set(fsm.states) : new Set(reachableStates(fsm, fsm.initial));
  const states = fsm.states.filter((s) => reach.has(s));
  const unreachable = fsm.states.filter((s) => !reach.has(s));

  const table: PairCell[] = [];
  const cell = new Map<string, PairCell>();
  for (let x = 0; x < states.length; x++) {
    for (let y = x + 1; y < states.length; y++) {
      const c: PairCell = { a: states[x]!, b: states[y]!, round: null };
      table.push(c);
      cell.set(`${c.a}|${c.b}`, c);
    }
  }
  const get = (p: string, q: string): PairCell | undefined => cell.get(pairKey(p, q, states));

  const steps: Step[] = [];
  if (unreachable.length > 0) {
    steps.push({
      label: 'Stati irraggiungibili',
      value: unreachable.join(', '),
      note: `Questi stati non si raggiungono dallo stato iniziale ${fsm.initial}: si eliminano prima di minimizzare.`,
    });
  }

  // Round 0: different outputs.
  const marked0: string[] = [];
  for (const c of table) {
    const d = outputDiff(fsm, c.a, c.b);
    if (d) {
      c.round = 0;
      c.reason = d;
      marked0.push(`${c.a}|${c.b}`);
    }
  }
  steps.push({
    label: 'Passo 0: uscite diverse',
    value: marked0.length > 0 ? marked0.join(', ') : 'nessuna coppia',
    note:
      fsm.kind === 'moore'
        ? 'Si marcano le coppie di stati con uscita diversa.'
        : 'Si marcano le coppie che, per qualche ingresso, producono uscite diverse (o di cui una sola ha la transizione definita).',
  });

  // Rounds k >= 1: only pairs marked at rounds < k are used.
  for (let k = 1; ; k++) {
    const newly: PairCell[] = [];
    for (const c of table) {
      if (c.round !== null) continue;
      for (const i of fsm.inputs) {
        const ta = nextOf(fsm, c.a, i);
        const tb = nextOf(fsm, c.b, i);
        if (ta === undefined || tb === undefined || ta === tb) continue;
        const t = get(ta, tb);
        if (t && t.round !== null && t.round < k) {
          newly.push(c);
          c.reason = { input: i, to: [t.a, t.b] };
          break;
        }
      }
    }
    if (newly.length === 0) break;
    for (const c of newly) c.round = k;
    steps.push({
      label: `Passo ${k}: coppie che portano a coppie già marcate`,
      value: newly.map((c) => `${c.a}|${c.b}`).join(', '),
      note: newly
        .map((c) => {
          const r = c.reason as { input: string; to: [string, string] };
          return `${c.a},${c.b}: con ingresso ${r.input} vanno in ${r.to[0]},${r.to[1]} (già distinguibili)`;
        })
        .join('; '),
    });
  }

  // Classes: union by equivalent pairs (equivalence is transitive for these machines).
  const classes: string[][] = [];
  const classOf = new Map<string, string>();
  for (const s of states) {
    const rep = classes.find((cl) => get(cl[0]!, s)?.round === null);
    if (rep) {
      rep.push(s);
      classOf.set(s, rep[0]!);
    } else {
      classes.push([s]);
      classOf.set(s, s);
    }
  }
  steps.push({
    label: 'Classi di equivalenza',
    value: classes.map((cl) => `{${cl.join(', ')}}`).join(' '),
    note: `Gli stati minimi sono ${classes.length}.`,
  });

  // Readable triangular table: rows = states from the 2nd, columns = states up to the penultimate.
  if (states.length > 1) {
    const lines = states.slice(1).map((b, r) => {
      const cols = states.slice(0, r + 1).map((a) => {
        const c = get(a, b)!;
        return `${a}:${c.round === null ? '=' : 'X'}`;
      });
      return `${b} | ${cols.join('  ')}`;
    });
    steps.push({
      label: 'Tabella triangolare',
      value: lines.join('\n'),
      note: "'X' = distinguibili, '=' = equivalenti.",
    });
  }

  // Minimal automaton.
  const next: Record<string, Record<string, string>> = {};
  for (const cl of classes) {
    const rep = cl[0]!;
    next[rep] = {};
    for (const i of fsm.inputs) {
      const t = nextOf(fsm, rep, i);
      if (t !== undefined) next[rep][i] = classOf.get(t)!;
    }
  }
  const names = classes.map((cl) => cl[0]!);
  let minimal: Fsm;
  if (fsm.kind === 'moore') {
    const output: Record<string, string> = {};
    for (const n of names) output[n] = fsm.output[n]!;
    const m: MooreFsm = { kind: 'moore', states: names, inputs: [...fsm.inputs], next, output };
    minimal = m;
  } else {
    const output: Record<string, Record<string, string>> = {};
    for (const n of names) {
      output[n] = {};
      for (const i of fsm.inputs) {
        const o = fsm.output[n]?.[i];
        if (o !== undefined && next[n]![i] !== undefined) output[n][i] = o;
      }
    }
    const m: MealyFsm = { kind: 'mealy', states: names, inputs: [...fsm.inputs], next, output };
    minimal = m;
  }
  if (fsm.initial !== undefined) minimal.initial = classOf.get(fsm.initial)!;
  steps.push({
    label: 'Automa minimo',
    value: names.join(', '),
    note: 'Ogni classe diventa uno stato, chiamato come il suo primo stato.',
    figure: { kind: 'fsm', fsm: minimal },
  });

  return { states, unreachable, table, classes, minimal, steps };
}

/**
 * Compare a student's triangular table: answer[pairKey] = 'x' (distinguishable) | '=' (equivalent).
 * Returns wrong cells (answered, different or invalid) and missing cells (not answered).
 */
export function checkTriangularTable(
  fsm: Fsm,
  answer: Record<string, string>,
): { wrong: string[]; missing: string[] } {
  const wrong: string[] = [];
  const missing: string[] = [];
  for (const c of minimizeFsm(fsm).table) {
    const key = `${c.a}|${c.b}`;
    const raw = answer[key];
    if (raw === undefined || raw.trim() === '') {
      missing.push(key);
      continue;
    }
    const v = raw.trim().toLowerCase();
    const expected = c.round === null ? '=' : 'x';
    if (v !== expected) wrong.push(key);
  }
  return { wrong, missing };
}
