// Generatore "minimizzazione di automi" (rubrica FSMMIN, solo allenamento): un automa con
// stati ridondanti; lo studente compila la tabella triangolare, conta gli stati del minimo e
// scrive l'automa minimo. Tutto è calcolato e verificato con minimizeFsm (UAC-ENG-14).

import { fsmToAnswers } from '../engine/answers';
import type { Answers, Difficulty, Exercise } from '../engine/exercise';
import { minimizeFsm } from '../engine/fsm-min';
import type { Fsm, MealyFsm, MooreFsm } from '../engine/types';
import { rng, type Rng } from './random';
import { generatedId, type Generator } from './types';

interface Params {
  kind: 'mealy' | 'moore';
  symbols: string[];
  minimal: number;
  total: number;
}

function params(r: Rng, d: Difficulty): Params {
  if (d === 1) return { kind: 'moore', symbols: ['0', '1'], minimal: 3, total: r.int(4, 5) };
  if (d === 2) return { kind: 'mealy', symbols: ['0', '1'], minimal: r.int(3, 4), total: 6 };
  return {
    kind: r.chance(0.5) ? 'mealy' : 'moore',
    symbols: ['00', '01', '10', '11'],
    minimal: 3,
    total: r.int(5, 6),
  };
}

/** Random complete automaton on states 0..n-1 (as strings), initial '0'. */
function randomFsm(r: Rng, p: Params, n: number): Fsm {
  const states = Array.from({ length: n }, (_, i) => String(i));
  const next: Record<string, Record<string, string>> = {};
  for (const s of states) {
    next[s] = {};
    for (const x of p.symbols) next[s]![x] = r.pick(states);
  }
  const base = { states, inputs: [...p.symbols], initial: '0', next };
  if (p.kind === 'moore') {
    const output = Object.fromEntries(states.map((s) => [s, String(r.int(0, 1))]));
    return { kind: 'moore', ...base, output } satisfies MooreFsm;
  }
  const output: Record<string, Record<string, string>> = {};
  for (const s of states)
    output[s] = Object.fromEntries(p.symbols.map((x) => [x, String(r.int(0, 1))]));
  return { kind: 'mealy', ...base, output } satisfies MealyFsm;
}

/**
 * Adds a copy of a state (same outputs, transitions to the same states or to their copies)
 * and redirects some of the arcs entering the original to the copy. Null if not possible.
 */
function split(r: Rng, fsm: Fsm, copyOf: Map<string, string>): Fsm | null {
  const s = r.pick(fsm.states);
  const incoming: [string, string][] = [];
  for (const a of fsm.states)
    for (const x of fsm.inputs) if (fsm.next[a]![x] === s) incoming.push([a, x]);
  const keep = s === fsm.initial ? 0 : 1;
  if (incoming.length < keep + 1) return null;
  const t = String(fsm.states.length);
  copyOf.set(t, copyOf.get(s) ?? s);
  const twin = (u: string) => {
    const twins = fsm.states.filter((v) => (copyOf.get(v) ?? v) === (copyOf.get(u) ?? u));
    return r.pick(twins);
  };
  const next = structuredClone(fsm.next);
  next[t] = Object.fromEntries(fsm.inputs.map((x) => [x, twin(fsm.next[s]![x]!)]));
  const moved = r.shuffle(incoming).slice(0, r.int(1, incoming.length - keep));
  for (const [a, x] of moved) next[a]![x] = t;
  const states = [...fsm.states, t];
  if (fsm.kind === 'moore') {
    return { ...fsm, states, next, output: { ...fsm.output, [t]: fsm.output[s]! } };
  }
  return { ...fsm, states, next, output: { ...fsm.output, [t]: { ...fsm.output[s]! } } };
}

/** Renames the states to A, B, C… in a shuffled order, the initial state being A. */
function rename(r: Rng, fsm: Fsm): Fsm {
  const others = r.shuffle(fsm.states.filter((s) => s !== fsm.initial));
  const order = [fsm.initial!, ...others];
  const name = new Map(order.map((s, i) => [s, String.fromCharCode(65 + i)]));
  const states = order.map((s) => name.get(s)!).sort();
  const next: Record<string, Record<string, string>> = {};
  for (const s of fsm.states)
    next[name.get(s)!] = Object.fromEntries(
      fsm.inputs.map((x) => [x, name.get(fsm.next[s]![x]!)!]),
    );
  const base = { states, inputs: [...fsm.inputs], initial: 'A', next };
  if (fsm.kind === 'moore')
    return {
      kind: 'moore',
      ...base,
      output: Object.fromEntries(fsm.states.map((s) => [name.get(s)!, fsm.output[s]!])),
    };
  return {
    kind: 'mealy',
    ...base,
    output: Object.fromEntries(fsm.states.map((s) => [name.get(s)!, { ...fsm.output[s]! }])),
  };
}

function tableMarkdown(fsm: Fsm): string {
  const head = [
    'Stato',
    ...(fsm.kind === 'moore' ? ['Uscita'] : []),
    ...fsm.inputs.map((x) => `\`${x}\``),
  ];
  const rows = fsm.states.map((s) => [
    s === fsm.initial ? `**${s}** (iniziale)` : s,
    ...(fsm.kind === 'moore' ? [fsm.output[s]!] : []),
    ...fsm.inputs.map((x) =>
      fsm.kind === 'mealy' ? `${fsm.next[s]![x]}/${fsm.output[s]![x]}` : fsm.next[s]![x]!,
    ),
  ]);
  const line = (cells: string[]) => `| ${cells.join(' | ')} |`;
  return [line(head), line(head.map(() => '---')), ...rows.map(line)].join('\n');
}

function generateFsmMin(seed: number, difficulty: Difficulty): Exercise {
  const r = rng(seed);
  const p = params(r, difficulty);
  let fsm: Fsm | null = null;
  for (let attempt = 0; attempt < 500 && !fsm; attempt++) {
    const base = randomFsm(r, p, p.minimal);
    const m = minimizeFsm(base);
    if (m.classes.length !== p.minimal || m.unreachable.length) continue;
    let cur: Fsm | null = base;
    const copyOf = new Map<string, string>();
    for (let k = 0; k < 20 && cur && cur.states.length < p.total; k++)
      cur = split(r, cur, copyOf) ?? cur;
    if (!cur || cur.states.length !== p.total) continue;
    const named = rename(r, cur);
    const res = minimizeFsm(named);
    if (res.classes.length !== p.minimal || res.unreachable.length) continue;
    // Almeno una coppia distinta solo per implicazione (passo ≥ 1) dalla difficoltà 2.
    if (difficulty > 1 && !res.table.some((c) => (c.round ?? 0) >= 1)) continue;
    fsm = named;
  }
  if (!fsm) throw new Error(`fsm-min: nessun automa adatto (seed ${seed})`);
  const res = minimizeFsm(fsm);
  const isMoore = fsm.kind === 'moore';
  const model = isMoore ? 'Moore' : 'Mealy';
  const triangle: Answers = {};
  for (const c of res.table) triangle[`T.${c.a}|${c.b}`] = c.round === null ? '=' : 'x';
  const minStep = res.steps.filter((s) => s.label === 'Automa minimo');
  const otherSteps = res.steps.filter((s) => s.label !== 'Automa minimo');

  const statement = `Considera l’automa di ${model} con stato iniziale **A**, ingress${fsm.inputs[0]!.length > 1 ? 'i' : 'o'} ${fsm.inputs[0]!.length > 1 ? 'su due bit' : 'di un bit'} e un’uscita di un bit${isMoore ? ' (scritta nello stato)' : ' (sugli archi: stato futuro / uscita)'}:

${tableMarkdown(fsm)}

Minimizzalo con la **tabella triangolare** delle coppie di stati.`;

  return {
    id: generatedId('fsm-min', difficulty, seed),
    examType: null,
    rubricId: 'FSMMIN',
    topics: ['fsm.min', isMoore ? 'fsm.moore' : 'fsm.mealy'],
    difficulty,
    points: 4,
    title: `Minimizzazione di un automa di ${model} (${fsm.states.length} stati)`,
    statement,
    figure: { kind: 'fsm', fsm, caption: `Automa di ${model} da minimizzare` },
    parts: [
      {
        id: 'a',
        rubricPart: 'tabella',
        prompt:
          'Compila la tabella triangolare: **X** se i due stati sono distinguibili (uscite diverse, o un ingresso li porta in una coppia già marcata), **=** se sono equivalenti. Poi indica quanti stati ha l’automa minimo.',
        fields: [
          { id: 'T', label: 'Tabella triangolare', kind: 'triangle', states: [...res.states] },
          { id: 'N', label: 'Numero di stati dell’automa minimo', kind: 'integer', base: 10 },
        ],
        grading: 'auto',
        check: { kind: 'fsmMinimize', fsm, tableField: 'T', countField: 'N' },
        stepsRequired: true,
        solution: otherSteps,
        expected: { ...triangle, N: String(res.classes.length) },
        topics: ['fsm.min'],
      },
      {
        id: 'b',
        rubricPart: 'automa',
        prompt: `Scrivi l’automa minimo (di ${model}) come tabella di transizione, con lo stato iniziale nella prima riga.`,
        fields: [
          {
            id: 'MIN',
            label: 'Automa minimo',
            kind: 'fsmTable',
            inputs: [...fsm.inputs],
            outputWidth: 1,
          },
        ],
        grading: 'auto',
        check: { kind: 'automaton', field: 'MIN', fsm, model: fsm.kind, minimal: true },
        solution: minStep,
        expected: fsmToAnswers('MIN', res.minimal),
        topics: ['fsm.min'],
      },
    ],
  };
}

export const FSM_MIN_GENERATORS: Generator[] = [
  {
    id: 'fsm-min',
    label: 'Minimizzazione di automi (tabella triangolare)',
    examType: null,
    rubricId: 'FSMMIN',
    topics: ['fsm.min', 'fsm.mealy', 'fsm.moore'],
    points: 4,
    generate: generateFsmMin,
  },
];
