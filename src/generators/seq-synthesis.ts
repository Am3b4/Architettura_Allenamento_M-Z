// Builder for "sequential synthesis" exercises (rubric E1, automatic except the circuit): from the
// designed automaton, a state encoding and the flip-flop types it computes with the engines
// the next-state table, the excitation table, the minimal equations (unused codes = don't
// care) and the final circuit (gates or ROM), then checks that the circuit realises the
// automaton (analyzeSequential + fsmEquivalent). Nothing is typed by hand.

import { canonical, formatBool, fromPatterns, functionFromTable } from '../engine/bool';
import { FF_PINS } from '../engine/circuit';
import { fsmToAnswers } from '../engine/answers';
import type { Difficulty, Exercise, ExercisePart, SeqRef } from '../engine/exercise';
import {
  encodedTable,
  excitationColumns,
  nextStateColumns,
  pinColumns,
} from '../engine/seq-correct';
import { analyzeSequential, excitationTable, ffExcitation, fsmEquivalent } from '../engine/fsm';
import type { TopicId } from '../engine/grading';
import { minimizeSop } from '../engine/minimize';
import type {
  BoolExpr,
  BoolFunction,
  Component,
  FlipFlopType,
  Fsm,
  MealyFsm,
  MooreFsm,
  Netlist,
  Step,
  Tri,
} from '../engine/types';

export interface SeqSynthesisSpec {
  /** 'bank:e1-01' or 'gen:...'. */
  id: string;
  title: string;
  /** Markdown statement (alphabet, condition, FF to use, combinational part). */
  statement: string;
  difficulty: Difficulty;
  points: number;
  /** Input bits, MSB first (the FSM input symbols are bit strings over them). */
  inputs: string[];
  /** Output bits, MSB first (FSM outputs are bit strings over them). */
  outputs: string[];
  /** Designed automaton (Mealy or Moore) with symbolic state names; `initial` required. */
  fsm: Fsm;
  /** Meaning of each state, shown in the solution (e.g. "ricevuto T O"). */
  stateNotes?: Record<string, string>;
  /** Code of each state, MSB first; codes not used are don't care. */
  encoding: Record<string, string>;
  /** Flip-flop type for each state bit, MSB first. */
  ffTypes: FlipFlopType[];
  /** Combinational part of the circuit. */
  combinational: 'gates' | 'rom';
  topics?: TopicId[];
}

export interface SeqSynthesisResult {
  netlist: Netlist;
  stateVars: string[];
  /** Pin / output name → minimal SOP. */
  equations: Record<string, BoolExpr>;
  functions: Record<string, BoolFunction>;
}

const bits = (v: number, w: number) => (w === 0 ? '' : v.toString(2).padStart(w, '0'));

function outputOf(fsm: Fsm, s: string, i: string): string {
  return fsm.kind === 'mealy' ? (fsm.output[s]?.[i] ?? '') : (fsm.output[s] ?? '');
}

/**
 * Gate-level realisation of SOP equations: shared NOTs, one AND per product, one OR.
 * Returns the signal carrying each equation: a FF pin equal to a literal or a constant is
 * wired directly (no buffer); netlist outputs (`named`) always get their own signal.
 */
function gatesFor(
  equations: [string, BoolExpr][],
  comps: Component[],
  named: Set<string>,
): Map<string, string> {
  const carrier = new Map<string, string>();
  const nots = new Map<string, string>();
  let k = 0;
  const id = () => `g${++k}`;
  const buf = (input: string, output: string) =>
    comps.push({ kind: 'gate', id: id(), type: 'buf', inputs: [input], output });
  const lit = (e: BoolExpr): string => {
    if (e.kind === 'var') return e.name;
    if (e.kind === 'not' && e.arg.kind === 'var') {
      const name = e.arg.name;
      let s = nots.get(name);
      if (!s) {
        s = `${name}n`;
        nots.set(name, s);
        comps.push({ kind: 'gate', id: id(), type: 'not', inputs: [name], output: s });
      }
      return s;
    }
    throw new Error('Literal expected in a minimal SOP');
  };
  for (const [signal, e] of equations) {
    carrier.set(signal, signal);
    if (e.kind === 'const') {
      if (named.has(signal)) buf(String(e.value), signal);
      else carrier.set(signal, String(e.value));
      continue;
    }
    const terms = e.kind === 'or' ? e.args : [e];
    const termSignals = terms.map((t, j) => {
      if (t.kind !== 'and') return lit(t);
      const out = terms.length === 1 ? signal : `${signal}_p${j}`;
      comps.push({ kind: 'gate', id: id(), type: 'and', inputs: t.args.map(lit), output: out });
      return out;
    });
    if (terms.length > 1) {
      comps.push({ kind: 'gate', id: id(), type: 'or', inputs: termSignals, output: signal });
    } else if (termSignals[0] !== signal) {
      if (named.has(signal)) buf(termSignals[0]!, signal);
      else carrier.set(signal, termSignals[0]!);
    }
  }
  return carrier;
}

/** Computes equations and circuit; throws if the circuit does not realise the automaton. */
export function synthesizeSequential(spec: SeqSynthesisSpec): SeqSynthesisResult {
  const { fsm, encoding, ffTypes, inputs, outputs } = spec;
  const nS = ffTypes.length;
  const nI = inputs.length;
  const stateVars = Array.from({ length: nS }, (_, i) => `y${nS - 1 - i}`);
  const vars = [...stateVars, ...inputs];
  if (fsm.initial === undefined) throw new Error(`${spec.id}: automa senza stato iniziale`);
  const byCode = new Map<string, string>();
  for (const s of fsm.states) {
    const c = encoding[s];
    if (c === undefined || c.length !== nS || !/^[01]+$/.test(c))
      throw new Error(`${spec.id}: codifica mancante o errata per ${s}`);
    if (byCode.has(c)) throw new Error(`${spec.id}: codice ${c} usato due volte`);
    byCode.set(c, s);
  }
  const symbols = Array.from({ length: 1 << nI }, (_, i) => bits(i, nI));
  if (symbols.some((x) => !fsm.inputs.includes(x)))
    throw new Error(`${spec.id}: l'automa deve definire tutti i simboli d'ingresso`);

  // Columns over the rows (code · input).
  const cols: Record<string, Tri[]> = {};
  const pinNames: { ff: number; pin: string; name: string }[] = [];
  ffTypes.forEach((t, k) => {
    for (const pin of FF_PINS[t]) pinNames.push({ ff: k, pin, name: `${pin}${nS - 1 - k}` });
  });
  for (const p of pinNames) cols[p.name] = [];
  for (const o of outputs) cols[o] = [];
  for (let c = 0; c < 1 << nS; c++) {
    const code = bits(c, nS);
    const s = byCode.get(code);
    for (const x of symbols) {
      if (s === undefined) {
        for (const key of Object.keys(cols)) cols[key]!.push('-');
        continue;
      }
      const t = fsm.next[s]?.[x];
      if (t === undefined) throw new Error(`${spec.id}: transizione mancante da ${s} con ${x}`);
      const nextCode = encoding[t]!;
      for (const p of pinNames) {
        const q = Number(code[p.ff]) as 0 | 1;
        const qn = Number(nextCode[p.ff]) as 0 | 1;
        cols[p.name]!.push(ffExcitation(ffTypes[p.ff]!, q, qn)[p.pin]!);
      }
      const out = outputOf(fsm, s, x);
      if (out.length !== outputs.length) throw new Error(`${spec.id}: uscita ${out} di ${s}`);
      outputs.forEach((o, k) => cols[o]!.push(Number(out[k]) as 0 | 1));
    }
  }
  const functions: Record<string, BoolFunction> = {};
  const equations: Record<string, BoolExpr> = {};
  for (const [name, values] of Object.entries(cols)) {
    const f = functionFromTable({ vars, values });
    functions[name] = f;
    equations[name] = fromPatterns(minimizeSop(f).solutions[0] ?? [], vars, 'sop');
  }

  // Circuit.
  const comps: Component[] = [];
  let carrier = new Map<string, string>();
  if (spec.combinational === 'gates') {
    carrier = gatesFor(Object.entries(equations), comps, new Set(outputs));
  } else {
    const romOuts = Object.keys(cols);
    const words = Array.from({ length: 1 << vars.length }, (_, row) =>
      romOuts.map((o) => (cols[o]![row] === 1 ? '1' : '0')).join(''),
    );
    comps.push({ kind: 'rom', id: 'ROM', address: vars, words, outputs: romOuts });
  }
  const initCode = encoding[fsm.initial]!;
  ffTypes.forEach((t, k) => {
    const idx = nS - 1 - k;
    const pins: Record<string, string> = {};
    for (const pin of FF_PINS[t]) pins[pin] = carrier.get(`${pin}${idx}`) ?? `${pin}${idx}`;
    comps.push({
      kind: 'ff',
      id: `FF${idx}`,
      type: t,
      inputs: pins,
      q: stateVars[k]!,
      init: initCode[k] === '1' ? 'set' : 'reset',
    });
  });
  const netlist: Netlist = { inputs: [...inputs], outputs: [...outputs], components: comps };

  // Verification: the circuit behaves as the designed automaton from the reset state.
  const circuit = analyzeSequential(netlist, { stateOrder: stateVars }).fsm;
  const encoded = encodeFsm(fsm, encoding);
  const eq = fsmEquivalent(encoded, { ...circuit, initial: initCode });
  if (!eq.equivalent)
    throw new Error(
      `${spec.id}: il circuito non realizza l'automa (controesempio ${eq.counterexample?.join(',')})`,
    );
  return { netlist, stateVars, equations, functions };
}

/** The designed automaton with states renamed to their codes. */
export function encodeFsm(fsm: Fsm, encoding: Record<string, string>): Fsm {
  const states = fsm.states.map((s) => encoding[s]!);
  const next: Record<string, Record<string, string>> = {};
  for (const s of fsm.states) {
    next[encoding[s]!] = {};
    for (const [i, t] of Object.entries(fsm.next[s] ?? {})) next[encoding[s]!]![i] = encoding[t]!;
  }
  const initial = encoding[fsm.initial!]!;
  if (fsm.kind === 'mealy') {
    const output: Record<string, Record<string, string>> = {};
    for (const s of fsm.states) output[encoding[s]!] = { ...fsm.output[s] };
    const m: MealyFsm = { kind: 'mealy', states, inputs: [...fsm.inputs], initial, next, output };
    return m;
  }
  const output: Record<string, string> = {};
  for (const s of fsm.states) output[encoding[s]!] = fsm.output[s]!;
  const m: MooreFsm = { kind: 'moore', states, inputs: [...fsm.inputs], initial, next, output };
  return m;
}

const T = (...xs: TopicId[]) => xs;

/** Builds an E1 exercise (rubric 'E1'): parts a–d corrected automatically, circuit self-assessed. */
export function buildSeqSynthesis(spec: SeqSynthesisSpec): Exercise {
  const res = synthesizeSequential(spec);
  const { fsm, encoding, inputs, outputs, ffTypes } = spec;
  const nI = inputs.length;
  const symbols = Array.from({ length: 1 << nI }, (_, i) => bits(i, nI));
  const isMoore = fsm.kind === 'moore';
  const stateText = res.stateVars.join('');
  const inText = inputs.join('');
  const outText = outputs.join('');

  const automaSteps: Step[] = [
    {
      label: 'Modello',
      value: isMoore ? 'Moore' : 'Mealy',
      note: isMoore
        ? 'L’uscita è scritta negli stati.'
        : 'L’uscita è scritta sugli archi (ingresso/uscita).',
    },
    ...fsm.states.map((s) => ({
      label: `Stato ${s}${s === fsm.initial ? ' (iniziale)' : ''}`,
      value: isMoore ? `uscita ${fsm.output[s] ?? ''}` : '',
      ...(spec.stateNotes?.[s] ? { note: spec.stateNotes[s] } : {}),
    })),
    {
      label: 'Diagramma degli stati',
      value: `${fsm.states.length} stati`,
      figure: { kind: 'fsm', fsm, caption: `Automa di ${isMoore ? 'Moore' : 'Mealy'}` },
    },
  ];

  const tableLines: string[] = [];
  for (const s of fsm.states) {
    for (const x of symbols) {
      const t = fsm.next[s]![x]!;
      tableLines.push(
        `${s} = ${encoding[s]} | ${x} → ${encoding[t]} (${t}) | ${outputOf(fsm, s, x)}`,
      );
    }
  }
  const unused = Array.from({ length: 1 << ffTypes.length }, (_, c) =>
    bits(c, ffTypes.length),
  ).filter((c) => !Object.values(encoding).includes(c));
  const tabellaSteps: Step[] = [
    {
      label: `Codifica degli stati (${stateText})`,
      value: fsm.states.map((s) => `${s} = ${encoding[s]}`).join(', '),
      ...(unused.length
        ? { note: `Codici non usati: ${unused.join(', ')} (don’t care nelle mappe).` }
        : {}),
    },
    {
      label: 'Tabella degli stati futuri',
      value: tableLines.join('\n'),
      note: `Colonne: stato attuale (${stateText}), ingresso (${inText}), stato futuro, uscita (${outText}).`,
    },
  ];

  const pins = Object.keys(res.functions).filter((k) => !outputs.includes(k));
  const types = [...new Set(ffTypes)];
  const eccSteps: Step[] = [
    ...types.map((t) => {
      const ex = excitationTable(t);
      return {
        label: `Tabella di eccitazione del FF ${t}`,
        value: ex.rows
          .map((r) => `${r.q}→${r.qNext}: ${ex.pinNames.map((p) => `${p}=${r.pins[p]}`).join(' ')}`)
          .join('\n'),
      };
    }),
    ...pins.map((p) => {
      const f = res.functions[p]!;
      return {
        label: `Colonna ${p} (righe ${stateText}${inText} = 0…${(1 << (res.stateVars.length + nI)) - 1})`,
        value: [...Array(1 << f.vars.length).keys()]
          .map((i) => (f.dc.includes(i) ? '-' : f.on.includes(i) ? '1' : '0'))
          .join(''),
      };
    }),
  ];

  const eqSteps: Step[] = Object.entries(res.equations).map(([name, e]) => {
    const c = canonical(res.functions[name]!);
    return {
      label: `${name} = ${c.sopText}`,
      value: `${name} = ${formatBool(e)}`,
      note: 'SOP minima dalla mappa di Karnaugh.',
    };
  });

  const circSteps: Step[] = [
    {
      label: 'Schema del circuito',
      value:
        spec.combinational === 'rom'
          ? `ROM ${2 ** (res.stateVars.length + nI)} × ${pins.length + outputs.length}: indirizzo ${stateText}${inText}, parola ${[...pins, ...outputs].join(' ')}`
          : 'Porte logiche dalle equazioni minime, retroazione delle uscite dei FF.',
      figure: { kind: 'netlist', netlist: res.netlist, caption: 'Circuito sintetizzato' },
    },
  ];
  if (spec.combinational === 'rom') {
    const rom = res.netlist.components.find((c) => c.kind === 'rom');
    if (rom?.kind === 'rom') {
      circSteps.push({
        label: 'Contenuto della ROM (indirizzo: parola)',
        value: rom.words.map((w, i) => `${bits(i, rom.address.length)}: ${w}`).join('\n'),
        note: 'Le righe dei codici non usati sono messe a 0.',
      });
    }
  }

  // Structured answers (UAC-COR-9): fields and model answers from the reference solution.
  const ref: SeqRef = {
    fsm,
    encoding,
    stateVars: res.stateVars,
    inputs: [...inputs],
    outputs: [...outputs],
    ffTypes: [...ffTypes],
  };
  const shape = { stateVars: res.stateVars, inputs: [...inputs], outputs: [...outputs] };
  const vars = [...res.stateVars, ...inputs];
  const nextCols = encodedTable(fsm, encoding, shape);
  const excCols = excitationColumns(nextCols, ffTypes, shape);
  const colText = (c: Tri[]) => c.map(String).join('');
  const links = { fsmField: 'A', encodingField: 'C' };
  const eqSignals = Object.keys(res.equations);

  const parts: ExercisePart[] = [
    {
      id: 'a',
      rubricPart: 'automa',
      prompt: `Progetta l’automa e scrivilo come **tabella di transizione**: una riga per stato (la prima è lo stato iniziale), una colonna per simbolo d’ingresso (${inText}). ${
        isMoore
          ? 'Per Moore scrivi l’uscita nella colonna dello stato e nelle celle solo lo stato futuro.'
          : 'Per Mealy scrivi in ogni cella stato futuro / uscita, es. `B/0`.'
      }`,
      fields: [
        {
          id: 'A',
          label: 'Automa',
          kind: 'fsmTable',
          inputs: symbols,
          outputWidth: outputs.length,
        },
      ],
      grading: 'auto',
      check: { kind: 'automaton', field: 'A', fsm, model: fsm.kind, minimal: true },
      solution: automaSteps,
      expected: fsmToAnswers('A', fsm),
      topics: T('seq.synth', isMoore ? 'fsm.moore' : 'fsm.mealy'),
    },
    {
      id: 'b',
      rubricPart: 'tabella',
      prompt: `Scegli una codifica degli stati del tuo automa (${stateText}) e scrivi la tabella degli stati futuri. Le righe dei codici non usati sono *don’t care* (–).`,
      fields: [
        {
          id: 'C',
          label: `Codifica (${stateText})`,
          kind: 'encoding',
          fsmField: 'A',
          vars: res.stateVars,
        },
        {
          id: 'S',
          label: 'Tabella degli stati futuri',
          kind: 'truthTable',
          vars,
          outputs: nextStateColumns(shape),
          allowDc: true,
        },
      ],
      grading: 'auto',
      check: { kind: 'seqTable', ref, ...links, field: 'S' },
      solution: tabellaSteps,
      expected: {
        ...Object.fromEntries(fsm.states.map((s) => [`C.${s}`, encoding[s]!])),
        ...Object.fromEntries(Object.entries(nextCols).map(([k, c]) => [`S.${k}`, colText(c)])),
      },
      topics: T('seq.synth'),
    },
    {
      id: 'c',
      rubricPart: 'eccitazione',
      prompt: `Scrivi la tabella di eccitazione dei flip-flop richiesti (${types.join(', ')}): per ogni riga i valori dei loro ingressi (– dove indifferente).`,
      fields: [
        {
          id: 'E',
          label: 'Tabella di eccitazione',
          kind: 'truthTable',
          vars,
          outputs: pinColumns(ffTypes),
          allowDc: true,
        },
      ],
      grading: 'auto',
      check: { kind: 'seqExcitation', ref, ...links, tableField: 'S', field: 'E' },
      solution: eccSteps,
      expected: Object.fromEntries(Object.entries(excCols).map(([k, c]) => [`E.${k}`, colText(c)])),
      topics: T('ff.excit'),
    },
    {
      id: 'd',
      rubricPart: 'equazioni',
      prompt: 'Ricava le equazioni minime (SOP) degli ingressi dei flip-flop e delle uscite.',
      fields: eqSignals.map((sig) => ({
        id: `F_${sig}`,
        label: sig,
        kind: 'boolExpr' as const,
        vars,
      })),
      grading: 'auto',
      check: {
        kind: 'seqEquations',
        ref,
        ...links,
        tableField: 'S',
        excitationField: 'E',
        items: eqSignals.map((sig) => ({ field: `F_${sig}`, signal: sig })),
      },
      solution: eqSteps,
      expected: Object.fromEntries(
        eqSignals.map((sig) => [`F_${sig}`, formatBool(res.equations[sig]!)]),
      ),
      topics: T('min.kmap', 'min.dc'),
    },
    {
      id: 'e',
      rubricPart: 'circuito',
      prompt: 'Disegna il circuito.',
      fields: [],
      grading: 'self',
      solution: circSteps,
      topics: spec.combinational === 'rom' ? T('seq.synth', 'msi.rom') : T('seq.synth'),
    },
  ];
  return {
    id: spec.id,
    examType: 'E1',
    rubricId: 'E1',
    topics: [...new Set([...parts.flatMap((p) => p.topics), ...(spec.topics ?? [])])],
    difficulty: spec.difficulty,
    points: spec.points,
    title: spec.title,
    statement: spec.statement,
    parts,
  };
}
