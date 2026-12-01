// Generator of E3 exercises: analysis of a sequential circuit drawn in the figure (2-3 FF of
// type D/JK/T, set/reset or a given initial state, shortest input sequence). Every value
// comes from the engines (fsm.ts analyzeSequential / BFS, circuit.ts extraction).
// Deterministic in (seed, difficulty).

import { fsmToAnswers } from '../engine/answers';
import { evaluate, formatBool, functionFromExpr } from '../engine/bool';
import { extractExpr, FF_PINS, ffNext, simulateComb } from '../engine/circuit';
import type { AnswerField, Difficulty, Exercise, ExercisePart } from '../engine/exercise';
import { allShortestSequences, analyzeSequential, shortestInputSequence } from '../engine/fsm';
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

function quickCheck(c: Circuit, p: Plan, r: Rng): { from: string; to: string } | null {
  const ffs = c.netlist.components.filter(
    (x): x is Extract<Component, { kind: 'ff' }> => x.kind === 'ff',
  );
  const nS = c.stateVars.length;
  const nI = p.inputs.length;
  const numStates = 1 << nS;
  const numInputs = 1 << nI;
  const stateCodes = Array.from({ length: numStates }, (_, i) => i.toString(2).padStart(nS, '0'));
  const pinMask = new Map<string, number>();
  let zMask = 0;
  const adj = Array.from({ length: numStates }, () => new Set<number>());

  for (let si = 0; si < numStates; si++) {
    const stateEnv: Record<string, 0 | 1> = {};
    for (let k = 0; k < nS; k++) {
      stateEnv[c.stateVars[k]!] = ((si >> (nS - 1 - k)) & 1) as 0 | 1;
    }
    for (let xi = 0; xi < numInputs; xi++) {
      const inEnv: Record<string, 0 | 1> = {};
      for (let k = 0; k < nI; k++) {
        inEnv[p.inputs[k]!] = ((xi >> (nI - 1 - k)) & 1) as 0 | 1;
      }
      const sigs = simulateComb(c.netlist, inEnv, stateEnv);
      if (c.zGate) zMask |= 1 << (sigs['z'] ?? 0);
      let nextIdx = 0;
      for (const ff of ffs) {
        const pins: Record<string, 0 | 1> = {};
        for (const pin of FF_PINS[ff.type]) {
          const val = sigs[ff.inputs[pin]!]!;
          pins[pin] = val;
          const k = `${ff.id}.${pin}`;
          pinMask.set(k, (pinMask.get(k) ?? 0) | (1 << val));
        }
        nextIdx = (nextIdx << 1) | ffNext(ff.type, pins, stateEnv[ff.q]!);
      }
      adj[si]!.add(nextIdx);
    }
  }

  for (const ff of ffs) {
    for (const pin of FF_PINS[ff.type]) {
      if (pinMask.get(`${ff.id}.${pin}`) !== 3) return null;
    }
  }
  if (c.zGate && zMask !== 3) return null;

  const initIdx =
    p.init === 'reset'
      ? parseInt(ffs.map((f) => (f.init === 'set' ? '1' : '0')).join(''), 2)
      : r.int(0, numStates - 1);
  const dist = Array<number>(numStates).fill(-1);
  dist[initIdx] = 0;
  const q = [initIdx];
  for (let head = 0; head < q.length; head++) {
    const u = q[head]!;
    for (const v of adj[u]!) {
      if (dist[v] === -1) {
        dist[v] = dist[u]! + 1;
        q.push(v);
      }
    }
  }
  if (q.length < Math.min(numStates, p.nFf === 2 ? 4 : 5)) return null;
  const far = q.filter((s) => dist[s]! >= 2);
  if (far.length === 0) return null;
  return { from: stateCodes[initIdx]!, to: stateCodes[r.pick(far)]! };
}

const FALLBACK_PLAN: Plan = { nFf: 2, inputs: ['A'], types: ['D', 'D'], init: 'reset' };
const FALLBACK_CIRCUIT: Circuit = {
  stateVars: ['y1', 'y0'],
  zGate: true,
  netlist: {
    inputs: ['A'],
    outputs: ['z'],
    components: [
      { kind: 'gate', id: 'g1', type: 'xor', inputs: ['A', 'y0'], output: 'd1' },
      { kind: 'gate', id: 'g2', type: 'not', inputs: ['y1'], output: 'd0' },
      { kind: 'gate', id: 'gz', type: 'and', inputs: ['A', 'y1'], output: 'z' },
      { kind: 'ff', id: 'FF1', type: 'D', inputs: { D: 'd1' }, q: 'y1', init: 'reset' },
      { kind: 'ff', id: 'FF0', type: 'D', inputs: { D: 'd0' }, q: 'y0', init: 'reset' },
    ],
  },
};

// ---------------------------------------------------------------- the exercise

function generateE3(seed: number, difficulty: Difficulty): Exercise {
  const r = rng(seed);
  let p = plan(r, difficulty);
  let pick:
    | { c: Circuit; a: ReturnType<typeof analyzeSequential>; fsm: Fsm; from: string; to: string }
    | undefined;
  for (let attempt = 0; attempt < 400 && !pick; attempt++) {
    const c = buildCircuit(r, p);
    const hit = quickCheck(c, p, r);
    if (!hit) continue;
    const a = analyzeSequential(c.netlist, { stateOrder: c.stateVars });
    const fsm: Fsm = { ...a.fsm, initial: hit.from };
    pick = { c, a, fsm, from: hit.from, to: hit.to };
  }
  if (!pick) {
    p = FALLBACK_PLAN;
    const a = analyzeSequential(FALLBACK_CIRCUIT.netlist, {
      stateOrder: FALLBACK_CIRCUIT.stateVars,
    });
    const fsm: Fsm = { ...a.fsm, initial: '00' };
    pick = { c: FALLBACK_CIRCUIT, a, fsm, from: '00', to: '10' };
  }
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
  const charFfAlt: Record<string, { label: string; f: BoolFunction }[]> = {};
  const rowsCount = 1 << vars.length;
  for (const ff of ffs) {
    const colName = `${ff.q}+`;
    const correctOn = fnOf(colName).on.join();
    const candidates: {
      label: string;
      compute: (pins: Record<string, 0 | 1>, q: 0 | 1) => 0 | 1;
    }[] =
      ff.type === 'T'
        ? [
            {
              label:
                'Hai applicato l’equazione di un flip-flop D invece di T (y+ = T invece di T ⊕ y).',
              compute: (pins) => ffNext('D', { D: pins['T']! }, 0),
            },
          ]
        : ff.type === 'D'
          ? [
              {
                label:
                  'Hai applicato l’equazione di un flip-flop T invece di D (y+ = D ⊕ y invece di D).',
                compute: (pins, q) => ffNext('T', { T: pins['D']! }, q),
              },
            ]
          : ff.type === 'JK'
            ? [
                {
                  label: 'Hai scambiato J e K nell’equazione caratteristica (y+ = K·y′ + J′·y).',
                  compute: (pins, q) => ffNext('JK', { J: pins['K']!, K: pins['J']! }, q),
                },
                {
                  label: 'Con J = 1 e K = 1 il flip-flop JK commuta (y′), non mantiene lo stato.',
                  compute: (pins, q) =>
                    pins['J'] === 1 && pins['K'] === 1 ? q : ffNext('JK', pins, q),
                },
              ]
            : [];
    const list: { label: string; f: BoolFunction }[] = [];
    for (const cand of candidates) {
      const on: number[] = [];
      for (let i = 0; i < rowsCount; i++) {
        const env = Object.fromEntries(
          vars.map((v, k) => [v, ((i >> (vars.length - 1 - k)) & 1) as 0 | 1]),
        );
        const pins = Object.fromEntries(
          FF_PINS[ff.type].map((pin) => [pin, evaluate(a.excitation[ff.id]![pin]!.expr, env)]),
        );
        if (cand.compute(pins, env[ff.q]!) === 1) on.push(i);
      }
      if (on.join() !== correctOn) {
        list.push({ label: cand.label, f: { vars, on, dc: [] } });
      }
    }
    if (list.length) charFfAlt[colName] = list;
  }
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
        ...(Object.keys(charFfAlt).length ? { charFfAlt } : {}),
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
