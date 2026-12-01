// Generator of E3 exercises: analysis of a sequential circuit drawn in the figure (2-3 FF of
// type D/JK/T, set/reset or a given initial state, shortest input sequence). Every value
// comes from the engines (fsm.ts analyzeSequential / BFS, circuit.ts extraction).
// Deterministic in (seed, difficulty).

import { fsmToAnswers } from '../engine/answers';
import { formatBool, functionFromExpr } from '../engine/bool';
import { extractExpr, FF_PINS } from '../engine/circuit';
import type { AnswerField, Difficulty, Exercise, ExercisePart } from '../engine/exercise';
import {
  allShortestSequences,
  analyzeSequential,
  reachableStates,
  shortestInputSequence,
} from '../engine/fsm';
import type { TopicId } from '../engine/grading';
import type {
  BoolFunction,
  Component,
  FlipFlopType,
  Fsm,
  GateType,
  Netlist,
  Step,
} from '../engine/types';
import { rng, type Rng } from './random';
import { generatedId, type Generator } from './types';

const T = (...xs: TopicId[]) => xs;
const TWO_IN: GateType[] = ['and', 'or', 'nand', 'nor', 'xor'];

interface Plan {
  nFf: number;
  inputs: string[];
  types: FlipFlopType[];
  /** 'reset' = FF set/reset drawn and asked; 'given' = initial state given in the text. */
  init: 'reset' | 'given';
}

function plan(r: Rng, difficulty: Difficulty): Plan {
  if (difficulty === 1) return { nFf: 2, inputs: ['A'], types: ['D', 'D'], init: 'reset' };
  const big = difficulty === 3 && r.chance(0.5);
  const nFf = big ? 3 : 2;
  const inputs = difficulty === 3 && !big ? ['A', 'B'] : r.chance(0.3) ? ['A', 'B'] : ['A'];
  const pool: FlipFlopType[] = ['D', 'JK', 'T'];
  const types = Array.from({ length: nFf }, () => r.pick(pool));
  if (difficulty === 3 && !types.includes('JK')) types[r.int(0, nFf - 1)] = 'JK';
  return { nFf, inputs, types, init: r.chance(0.5) ? 'reset' : 'given' };
}

interface Circuit {
  netlist: Netlist;
  stateVars: string[];
  /** Output asked in the equations (absent when the output is a FF output itself). */
  zGate: boolean;
}

function buildCircuit(r: Rng, p: Plan): Circuit {
  const stateVars = Array.from({ length: p.nFf }, (_, i) => `y${p.nFf - 1 - i}`);
  const signals = [...p.inputs, ...stateVars];
  const comps: Component[] = [];
  let k = 0;
  const nots = new Map<string, string>();
  const not = (s: string): string => {
    const hit = nots.get(s);
    if (hit) return hit;
    k++;
    const out = `n${k}`;
    comps.push({ kind: 'gate', id: `g${k}`, type: 'not', inputs: [s], output: out });
    nots.set(s, out);
    return out;
  };
  const gate = (type: GateType, inputs: string[]): string => {
    k++;
    const out = `t${k}`;
    comps.push({ kind: 'gate', id: `g${k}`, type, inputs, output: out });
    return out;
  };
  const literal = (s: string): string => (r.chance(0.3) ? not(s) : s);
  const logic = (pool: string[]): string => {
    if (r.chance(0.2)) return literal(r.pick(pool));
    const [a, b] = r.shuffle(pool) as [string, string];
    return gate(r.pick(TWO_IN), [literal(a), r.chance(0.8) ? b : literal(b)]);
  };
  const ffs: Component[] = [];
  stateVars.forEach((q, i) => {
    const type = p.types[i]!;
    const pins: Record<string, string> = {};
    for (const pin of FF_PINS[type]) pins[pin] = logic(signals);
    const idx = q.slice(1);
    const ff: Extract<Component, { kind: 'ff' }> = {
      kind: 'ff',
      id: `FF${idx}`,
      type,
      inputs: pins,
      q,
    };
    if (p.init === 'reset') ff.init = r.chance(0.35) ? 'set' : 'reset';
    ffs.push(ff);
  });
  // Output: Moore (state only), Mealy (state and input) or the MSB FF output itself.
  const kind = r.pick(['moore', 'mealy', 'mealy', 'q']);
  let outputs: string[];
  let zGate = true;
  if (kind === 'q') {
    outputs = [stateVars[0]!];
    zGate = false;
  } else {
    // A Mealy output reads one input and one state variable, a Moore output two state variables.
    const [a, b] =
      kind === 'moore'
        ? (r.shuffle(stateVars) as [string, string])
        : [r.pick(p.inputs), r.pick(stateVars)];
    comps.push({
      kind: 'gate',
      id: 'gz',
      type: r.pick(TWO_IN),
      inputs: [literal(a), b],
      output: 'z',
    });
    outputs = ['z'];
  }
  return {
    netlist: { inputs: [...p.inputs], outputs, components: [...comps, ...ffs] },
    stateVars,
    zGate,
  };
}

const isConstFn = (f: BoolFunction) => f.on.length === 0 || f.on.length === 1 << f.vars.length;

// ---------------------------------------------------------------- the exercise

function generateE3(seed: number, difficulty: Difficulty): Exercise {
  const r = rng(seed);
  const p = plan(r, difficulty);
  let pick:
    | { c: Circuit; a: ReturnType<typeof analyzeSequential>; fsm: Fsm; from: string; to: string }
    | undefined;
  for (let attempt = 0; attempt < 400 && !pick; attempt++) {
    const c = buildCircuit(r, p);
    const a = analyzeSequential(c.netlist, { stateOrder: c.stateVars });
    const vars = [...c.stateVars, ...p.inputs];
    // Every pin and the output must depend on something.
    const pinFns = Object.values(a.excitation).flatMap((pins) =>
      Object.values(pins).map((e) => functionFromExpr(e.expr, vars)),
    );
    if (pinFns.some(isConstFn)) continue;
    if (c.zGate && isConstFn(functionFromExpr(extractExpr(c.netlist, 'z'), vars))) continue;
    const states = a.fsm.states;
    const from = p.init === 'reset' ? a.fsm.initial! : r.pick(states);
    const fsm: Fsm = { ...a.fsm, initial: from };
    const reach = reachableStates(fsm, from);
    if (reach.length < Math.min(states.length, p.nFf === 2 ? 4 : 5)) continue;
    const far = reach.filter((s) => (shortestInputSequence(fsm, from, s)?.length ?? 0) >= 2);
    if (far.length === 0) continue;
    pick = { c, a, fsm, from, to: r.pick(far) };
  }
  if (!pick) throw new Error(`E3: nessun circuito adatto (seed ${seed})`);
  const { c, a, fsm, from, to } = pick;
  const n = c.netlist;
  const vars = [...c.stateVars, ...p.inputs];
  const stateText = c.stateVars.join('');
  const inText = p.inputs.join('');
  const out = n.outputs[0]!;
  const ffs = n.components.filter((x): x is Extract<Component, { kind: 'ff' }> => x.kind === 'ff');

  // a) equations
  const eqItems: { field: string; label: string; f: BoolFunction; text: string }[] = [];
  for (const ff of ffs) {
    const idx = ff.q.slice(1);
    for (const pin of FF_PINS[ff.type]) {
      const e = a.excitation[ff.id]![pin]!;
      eqItems.push({
        field: `${pin}${idx}`,
        label: `${pin}${idx}`,
        f: functionFromExpr(e.expr, vars),
        text: formatBool(e.sop),
      });
    }
  }
  if (c.zGate) {
    eqItems.push({
      field: 'z',
      label: 'z',
      f: functionFromExpr(extractExpr(n, 'z'), vars),
      text: formatBool(a.outputEq['z']!),
    });
  }
  const eqSteps: Step[] = a.steps.filter(
    (s) =>
      s.label.startsWith('Equazione di eccitazione') || s.label.startsWith("Equazione dell'uscita"),
  );

  // b) next-state table (and output column when it is not a FF output)
  const nextCols = c.stateVars.map((q) => `${q}+`);
  const tableOuts = [...nextCols, ...(c.zGate ? ['z'] : [])];
  const colOf = (name: string): string =>
    a.table
      .map((row) => {
        const k = nextCols.indexOf(name);
        return k >= 0 ? row.next[k]! : row.output[0]!;
      })
      .join('');
  const fnOf = (name: string): BoolFunction => ({
    vars,
    on: [...colOf(name)].flatMap((ch, i) => (ch === '1' ? [i] : [])),
    dc: [],
  });
  const tableField: AnswerField = {
    id: 'tab',
    label: 'Tabella degli stati futuri',
    kind: 'truthTable',
    vars,
    outputs: tableOuts,
    allowDc: false,
  };

  // c) automaton (self-assessment, with the diagram in the solution)
  const isMoore = a.fsm.kind === 'moore';

  // d) reset state and shortest sequence
  const best = shortestInputSequence(fsm, from, to)!;
  const all = allShortestSequences(fsm, from, to, 6);
  const dFields: AnswerField[] = [];
  if (p.init === 'reset')
    dFields.push({
      id: 'init',
      label: `Stato dopo il reset (${stateText})`,
      kind: 'bits',
      bits: c.stateVars.length,
    });
  dFields.push({
    id: 'seq',
    label: `Sequenza di ingressi (${inText})`,
    kind: 'sequence',
    width: p.inputs.length,
  });

  const parts: ExercisePart[] = [
    {
      id: 'a',
      rubricPart: 'equazioni',
      prompt: `Scrivi le equazioni di eccitazione dei flip-flop${c.zGate ? ' e l’equazione dell’uscita `z`' : ''}, in funzione di ${vars.map((v) => `\`${v}\``).join(', ')}.`,
      fields: eqItems.map((it) => ({
        id: it.field,
        label: `\`${it.label}\``,
        kind: 'boolExpr' as const,
        vars,
      })),
      grading: 'auto',
      check: { kind: 'equivalentEach', items: eqItems.map((it) => ({ field: it.field, f: it.f })) },
      solution: eqSteps,
      expected: Object.fromEntries(eqItems.map((it) => [it.field, it.text])),
      topics: T('seq.analysis', 'comb.analysis'),
    },
    {
      id: 'b',
      rubricPart: 'tabella',
      prompt: `Compila la tabella degli stati futuri: per ogni stato \`${stateText}\` e ingresso \`${inText}\` lo stato futuro${c.zGate ? ' e l’uscita `z`' : ''}.`,
      fields: [tableField],
      grading: 'auto',
      check: {
        kind: 'truthTable',
        field: 'tab',
        functions: Object.fromEntries(tableOuts.map((o) => [o, fnOf(o)])),
      },
      solution: [
        ...a.steps.filter((s) => s.label.startsWith('Equazione dello stato futuro')),
        ...a.steps.filter((s) => s.label === 'Tabella degli stati futuri'),
      ],
      expected: Object.fromEntries(tableOuts.map((o) => [`tab.${o}`, colOf(o)])),
      topics: T('seq.analysis', 'ff.char'),
    },
    {
      id: 'c',
      rubricPart: 'automa',
      prompt: `Scrivi l’automa come **tabella di transizione** (gli stati sono i codici ${stateText}, una colonna per simbolo d’ingresso ${inText}) e indica se è di Mealy o di Moore. Per Mealy ogni cella è stato futuro / uscita (es. \`01/1\`), per Moore l’uscita va nella colonna dello stato.`,
      fields: [
        {
          id: 'AUT',
          label: 'Automa',
          kind: 'fsmTable',
          inputs: [...a.fsm.inputs],
          outputWidth: n.outputs.length,
        },
      ],
      grading: 'auto',
      check: { kind: 'automaton', field: 'AUT', fsm: a.fsm, byName: true },
      expected: fsmToAnswers('AUT', a.fsm),
      solution: [
        {
          label: 'Tipo di automa',
          value: isMoore ? 'Moore' : 'Mealy',
          note: isMoore
            ? 'L’uscita dipende solo dallo stato: si scrive dentro gli stati.'
            : 'L’uscita dipende anche dall’ingresso: si scrive sugli archi (ingresso/uscita).',
        },
        {
          label: 'Diagramma degli stati',
          value: '',
          figure: {
            kind: 'fsm',
            fsm,
            caption: `Automa di ${isMoore ? 'Moore' : 'Mealy'} (stati ${stateText})`,
          },
        },
      ],
      topics: T('fsm.mealy', 'fsm.moore'),
    },
    {
      id: 'd',
      rubricPart: 'domanda',
      prompt:
        p.init === 'reset'
          ? `Indica lo stato dopo il reset e la sequenza di ingressi più breve che porta il circuito da quello stato allo stato \`${to}\`.`
          : `Determina la sequenza di ingressi più breve che porta il circuito dallo stato iniziale \`${from}\` allo stato \`${to}\`.`,
      fields: dFields,
      grading: 'auto',
      check: {
        kind: 'shortestSequence',
        fsm,
        from,
        to,
        field: 'seq',
        ...(p.init === 'reset' ? { initialField: 'init' } : {}),
      },
      solution: [
        ...(p.init === 'reset'
          ? [
              {
                label: 'Stato dopo il reset',
                value: from,
                note: 'I flip-flop con *set* partono da 1, quelli con *reset* da 0.',
              },
            ]
          : []),
        {
          label: 'Visita in ampiezza dallo stato iniziale',
          value: `${from} → ${to} in ${best.length} passi`,
          note: 'Si esplorano gli stati raggiungibili con 1, 2, … ingressi finché compare lo stato cercato.',
        },
        {
          label: all.length > 1 ? 'Sequenze più brevi (tutte valide)' : 'Sequenza più breve',
          value: all.map((sq) => sq.join(', ')).join('  oppure  '),
        },
      ],
      expected: { ...(p.init === 'reset' ? { init: from } : {}), seq: best.join(', ') },
      topics: T('seq.shortest', 'ff.setreset'),
    },
  ];

  const ffText = ffs.map((f) => `${f.id} (${f.type}, uscita \`${f.q}\`)`).join(', ');
  const outText = c.zGate ? 'uscita `z`' : `uscita \`${out}\` (l’uscita del ${ffs[0]!.id})`;
  const initText =
    p.init === 'reset'
      ? 'Ogni flip-flop è indicato in figura come *con set* (parte da 1) o *con reset* (parte da 0).'
      : `Lo stato iniziale è \`${from}\`.`;
  const statement = `Analizza il circuito sequenziale in figura, con ingress${p.inputs.length > 1 ? 'i' : 'o'} ${p.inputs.map((x) => `\`${x}\``).join(' e ')} e ${outText}. Flip-flop: ${ffText}; lo stato è \`${stateText}\` (\`${c.stateVars[0]}\` più significativo). ${initText}`;

  return {
    id: generatedId('seq-analysis', difficulty, seed),
    examType: 'E3',
    rubricId: 'E3',
    topics: [...new Set(parts.flatMap((x) => x.topics))],
    difficulty,
    points: 6,
    title: `Analisi sequenziale (${ffs.map((f) => f.type).join(', ')})`,
    statement,
    figure: { kind: 'netlist', netlist: n, caption: 'Circuito sequenziale da analizzare' },
    parts,
  };
}

export const SEQUENTIAL_GENERATORS: Generator[] = [
  {
    id: 'seq-analysis',
    label: 'Analisi sequenziale da figura',
    examType: 'E3',
    rubricId: 'E3',
    topics: T('seq.analysis', 'seq.shortest', 'ff.char', 'ff.setreset', 'fsm.mealy', 'fsm.moore'),
    points: 6,
    generate: generateE3,
  },
];
