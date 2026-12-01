// Generators of exercises "in figura": combinational analysis of a drawn circuit (E4: gates,
// MUX, PLA). The figure is a netlist drawn by src/figures; every value comes from the engines
// (circuit.ts extraction/simulation, bool.ts, minimize.ts). Deterministic in (seed, difficulty).

import { canonical, formatBool, fromPatterns, functionFromExpr } from '../engine/bool';
import { extractExpr } from '../engine/circuit';
import type { Difficulty, Exercise, ExercisePart } from '../engine/exercise';
import type { TopicId } from '../engine/grading';
import { minimizePos, minimizeSop } from '../engine/minimize';
import type { BoolFunction, Component, GateType, Netlist, Step } from '../engine/types';
import { rng, type Rng } from './random';
import { generatedId, type Generator } from './types';

const T = (...xs: TopicId[]) => xs;

const GATE_NAME: Record<GateType, string> = {
  and: 'AND',
  or: 'OR',
  nand: 'NAND',
  nor: 'NOR',
  xor: 'XOR',
  xnor: 'XNOR',
  not: 'NOT',
  buf: 'buffer',
};

/** True if the function depends on every variable. */
function dependsOnAll(f: BoolFunction): boolean {
  const n = f.vars.length;
  const on = new Set(f.on);
  return f.vars.every((_, k) => {
    const bit = 1 << (n - 1 - k);
    for (let i = 0; i < 1 << n; i++) if (on.has(i) !== on.has(i ^ bit)) return true;
    return false;
  });
}

function bestLiterals(f: BoolFunction): number {
  return Math.min(minimizeSop(f).cost.literals, minimizePos(f).cost.literals);
}

/** Acceptable function for an analysis exercise: not trivial, every input matters. */
function interesting(f: BoolFunction): boolean {
  const rows = 1 << f.vars.length;
  return f.on.length > 1 && f.on.length < rows - 1 && dependsOnAll(f) && bestLiterals(f) >= 3;
}

// ---------------------------------------------------------------- random circuits

type Variant = 'gates' | 'mux' | 'mux2' | 'pla';

interface Built {
  netlist: Netlist;
  vars: string[];
  /** Output asked in part a (one or more), and the analysed function f. */
  asked: string[];
  f: BoolFunction;
  fText: string;
  variant: Variant;
}

const TWO_IN: GateType[] = ['and', 'or', 'nand', 'nor', 'xor'];

function randomGates(r: Rng, vars: string[], deep: boolean): Netlist {
  const comps: Component[] = [];
  let k = 0;
  const gate = (type: GateType, inputs: string[]): string => {
    k++;
    const out = `t${k}`;
    comps.push({ kind: 'gate', id: `g${k}`, type, inputs, output: out });
    return out;
  };
  // An inverter on one input, as often in the exam figures.
  const lits: string[] = [...vars];
  if (r.chance(0.7)) {
    const v = r.pick(vars);
    lits.push(gate('not', [v]));
  }
  const nFirst = deep ? 3 : r.int(2, 3);
  const first: string[] = [];
  for (let i = 0; i < nFirst; i++) {
    const a = r.pick(lits);
    let b = r.pick(lits);
    for (let t = 0; t < 5 && (b === a || (a.startsWith('t') && b.startsWith('t'))); t++)
      b = r.pick(lits);
    if (b === a) b = vars.find((v) => v !== a)!;
    first.push(gate(r.pick(TWO_IN), [a, b]));
  }
  let pool = [...first];
  if (deep || pool.length === 3) {
    const [a, b] = r.shuffle(pool).slice(0, 2) as [string, string];
    const g = gate(r.pick(TWO_IN), [a, b]);
    pool = [...pool.filter((x) => x !== a && x !== b), g];
  }
  if (r.chance(0.35)) pool.push(r.pick(vars));
  const finalType: GateType = r.pick(['or', 'and', 'nand', 'nor', 'or', 'xor']);
  k++;
  comps.push({ kind: 'gate', id: `g${k}`, type: finalType, inputs: pool, output: 'f' });
  return { inputs: [...vars], outputs: ['f'], components: comps };
}

function randomMux(r: Rng, vars: string[]): Netlist {
  const [s1, s0, x, y] = r.shuffle(vars) as [string, string, string, string];
  const comps: Component[] = [];
  let k = 0;
  const gate = (type: GateType, inputs: string[]): string => {
    k++;
    const out = `t${k}`;
    comps.push({ kind: 'gate', id: `g${k}`, type, inputs, output: out });
    return out;
  };
  const choices = (): string => {
    const c = r.int(0, 9);
    if (c <= 4) return gate(r.pick(TWO_IN), [x, y]);
    if (c <= 6) return r.pick([x, y]);
    if (c === 7) return gate('not', [r.pick([x, y])]);
    return r.pick(['0', '1']);
  };
  const data = [choices(), choices(), choices(), choices()];
  comps.push({ kind: 'mux', id: 'M1', select: [s1, s0], data, output: 'f' });
  return { inputs: [...vars], outputs: ['f'], components: comps };
}

/** Two-level tree of 2-to-1 multiplexers: M1 and M2 feed M3 (selectTop). */
function randomMux2(r: Rng, vars: string[]): Netlist {
  const shuffled = r.shuffle(vars);
  const sTop = shuffled[0]!;
  const sLeft = shuffled[1]!;
  const sRight = shuffled[2]!;
  const rest = vars.slice(3).length > 0 ? shuffled.slice(3) : [sLeft, sRight];
  const comps: Component[] = [];
  let k = 0;
  const inv = new Map<string, string>();
  const not = (v: string): string => {
    const hit = inv.get(v);
    if (hit) return hit;
    k++;
    const out = `n${k}`;
    comps.push({ kind: 'gate', id: `g${k}`, type: 'not', inputs: [v], output: out });
    inv.set(v, out);
    return out;
  };
  const pickData = (forbid: string): string => {
    const pool = vars.filter((v) => v !== forbid);
    const v = r.pick(pool.length ? pool : rest);
    const c = r.int(0, 5);
    if (c <= 1) return v;
    if (c <= 3) return not(v);
    return r.pick(['0', '1']);
  };
  comps.push({
    kind: 'mux',
    id: 'M1',
    select: [sLeft],
    data: [pickData(sLeft), pickData(sLeft)],
    output: 'w1',
  });
  comps.push({
    kind: 'mux',
    id: 'M2',
    select: [sRight],
    data: [pickData(sRight), pickData(sRight)],
    output: 'w2',
  });
  comps.push({
    kind: 'mux',
    id: 'M3',
    select: [sTop],
    data: ['w1', 'w2'],
    output: 'f',
  });
  return { inputs: [...vars], outputs: ['f'], components: comps };
}

function randomPattern(r: Rng, n: number): string {
  for (;;) {
    const p = Array.from({ length: n }, () => r.pick(['0', '1', '-', '-'])).join('');
    const lits = p.replace(/-/g, '').length;
    if (lits >= 2 && lits <= 3) return p;
  }
}

function randomPla(r: Rng, vars: string[]): Netlist {
  const nP = vars.length === 3 ? 3 : 4;
  const andPlane: string[] = [];
  while (andPlane.length < nP) {
    const p = randomPattern(r, vars.length);
    if (!andPlane.includes(p)) andPlane.push(p);
  }
  // Y and Z share one product.
  const shared = r.int(0, nP - 1);
  const rest = r.shuffle([...Array(nP).keys()].filter((i) => i !== shared));
  const half = Math.ceil(rest.length / 2);
  const y = [shared, ...rest.slice(0, half)].sort((a, b) => a - b);
  const z = [shared, ...rest.slice(half)].sort((a, b) => a - b);
  return {
    inputs: [...vars],
    outputs: ['Y', 'Z'],
    components: [
      { kind: 'pla', id: 'PLA', inputs: [...vars], andPlane, orPlane: [y, z], outputs: ['Y', 'Z'] },
    ],
  };
}

const FALLBACK: Netlist = {
  inputs: ['a', 'b', 'c'],
  outputs: ['f'],
  components: [
    { kind: 'gate', id: 'g1', type: 'not', inputs: ['b'], output: 't1' },
    { kind: 'gate', id: 'g2', type: 'nand', inputs: ['a', 't1'], output: 't2' },
    { kind: 'gate', id: 'g3', type: 'xor', inputs: ['b', 'c'], output: 't3' },
    { kind: 'gate', id: 'g4', type: 'and', inputs: ['t2', 't3'], output: 'f' },
  ],
};

function build(r: Rng, difficulty: Difficulty): Built {
  const variant: Variant =
    difficulty === 1
      ? 'gates'
      : r.pick(
          difficulty === 2
            ? ['gates', 'mux', 'mux2', 'pla']
            : ['gates', 'mux', 'mux2', 'mux2', 'pla'],
        );
  const vars = ['a', 'b', 'c', 'd'].slice(
    0,
    difficulty === 1 || (variant === 'pla' && difficulty === 2) ? 3 : 4,
  );
  for (let attempt = 0; attempt < 300; attempt++) {
    const netlist =
      variant === 'gates'
        ? randomGates(r, vars, difficulty === 3)
        : variant === 'mux'
          ? randomMux(r, vars)
          : variant === 'mux2'
            ? randomMux2(r, vars)
            : randomPla(r, vars);
    if (variant === 'pla') {
      const y = functionFromExpr(extractExpr(netlist, 'Y'), vars);
      const z = functionFromExpr(extractExpr(netlist, 'Z'), vars);
      const fExpr = {
        kind: 'or' as const,
        args: [extractExpr(netlist, 'Y'), extractExpr(netlist, 'Z')],
      };
      const f = functionFromExpr(fExpr, vars);
      if (y.on.length === 0 || z.on.length === 0 || !interesting(f)) continue;
      return { netlist, vars, asked: ['Y', 'Z'], f, fText: formatBool(fExpr), variant };
    }
    const e = extractExpr(netlist, 'f');
    const f = functionFromExpr(e, vars);
    if (!interesting(f)) continue;
    return { netlist, vars, asked: ['f'], f, fText: formatBool(e), variant };
  }
  const e = extractExpr(FALLBACK, 'f');
  return {
    netlist: FALLBACK,
    vars: ['a', 'b', 'c'],
    asked: ['f'],
    f: functionFromExpr(e, ['a', 'b', 'c']),
    fText: formatBool(e),
    variant: 'gates',
  };
}

// ---------------------------------------------------------------- solution of part a

function readingSteps(n: Netlist): Step[] {
  const steps: Step[] = [];
  for (const c of n.components) {
    switch (c.kind) {
      case 'gate': {
        if (c.output === 'f') break;
        steps.push({
          label: `Uscita della porta ${GATE_NAME[c.type]}${c.type === 'not' ? ` su ${c.inputs[0]}` : ''}`,
          value: formatBool(extractExpr(n, c.output)),
        });
        break;
      }
      case 'mux': {
        const sel = c.select;
        c.data.forEach((d, i) => {
          const code = i.toString(2).padStart(sel.length, '0');
          steps.push({
            label: `Ingresso ${code} del MUX (${sel.map((s, k) => `${s} = ${code[k]}`).join(', ')})`,
            value: d === '0' || d === '1' ? d : formatBool(extractExpr(n, d)),
          });
        });
        steps.push({
          label: 'Uscita del MUX: somma dei prodotti selettori · dato',
          value: formatBool(extractExpr(n, c.output)),
          note: 'I termini con dato 0 spariscono, quelli con dato 1 restano solo i letterali dei selettori.',
        });
        break;
      }
      case 'pla': {
        c.andPlane.forEach((p, j) => {
          steps.push({
            label: `Prodotto P${j} (crocette ${p})`,
            value: formatBool(fromPatterns([p], c.inputs, 'sop')),
          });
        });
        c.outputs.forEach((o, k) => {
          steps.push({
            label: `${o} = ${c.orPlane[k]!.map((j) => `P${j}`).join(' + ')}`,
            value: formatBool(extractExpr(n, o)),
          });
        });
        break;
      }
      default:
        break;
    }
  }
  const last = n.components.find((c) => c.kind === 'gate' && c.output === 'f');
  if (last && last.kind === 'gate') {
    steps.push({
      label: `Porta d'uscita ${GATE_NAME[last.type]}: f`,
      value: formatBool(extractExpr(n, 'f')),
    });
  }
  return steps;
}

// ---------------------------------------------------------------- E4 from figure

function generateE4Figure(seed: number, difficulty: Difficulty): Exercise {
  const r = rng(seed);
  const b = build(r, difficulty);
  const { netlist, vars, f } = b;
  const can = canonical(f);
  const form: 'sop' | 'pos' = r.chance(0.5) ? 'sop' : 'pos';
  const res = form === 'sop' ? minimizeSop(f) : minimizePos(f);
  const minText = formatBool(fromPatterns(res.solutions[0] ?? [], vars, form));
  const rows = 1 << vars.length;
  const column = Array.from({ length: rows }, (_, i) => (f.on.includes(i) ? '1' : '0')).join('');
  const pla = b.variant === 'pla';
  const askedFns = b.asked.map((o) => ({
    o,
    fn: functionFromExpr(extractExpr(netlist, o), vars),
    text: formatBool(extractExpr(netlist, o)),
  }));

  const partA: ExercisePart = {
    id: 'a',
    rubricPart: 'espressione',
    prompt: pla
      ? 'Scrivi le espressioni delle uscite `Y` e `Z` della PLA.'
      : 'Scrivi l’espressione booleana di `f` ricavata dal circuito.',
    fields: askedFns.map((x) => ({
      id: x.o,
      label: `\`b:${x.o}\``,
      kind: 'boolExpr' as const,
      vars,
    })),
    grading: 'auto',
    check: pla
      ? { kind: 'equivalentEach', items: askedFns.map((x) => ({ field: x.o, f: x.fn })) }
      : { kind: 'equivalent', f: askedFns[0]!.fn, field: 'f' },
    solution: [
      ...readingSteps(netlist),
      ...(pla ? [{ label: 'Funzione f = Y + Z', value: b.fText }] : []),
    ],
    expected: Object.fromEntries(askedFns.map((x) => [x.o, x.text])),
    topics: pla
      ? T('comb.analysis', 'msi.pla')
      : b.variant === 'mux'
        ? T('comb.analysis', 'msi.mux')
        : T('comb.analysis'),
  };
  const parts: ExercisePart[] = [
    partA,
    {
      id: 'b',
      rubricPart: 'algebra',
      prompt:
        'Con i teoremi dell’algebra di Boole porta `f` in **forma canonica SOP** e scrivila come elenco di mintermini. Mostra i passaggi.',
      fields: [{ id: 'alg', label: 'Σm', kind: 'indexList' }],
      grading: 'partial',
      check: { kind: 'canonical', f, form: 'sop', field: 'alg' },
      selfItems: ['e4.alg.theorem', 'e4.alg.skipped'],
      stepsRequired: true,
      solution: [
        { label: 'Espressione di partenza', value: b.fText },
        { label: 'Mintermini', value: can.minterms.join(', ') },
        { label: 'Forma canonica SOP', value: can.sopText, note: formatBool(can.sop) },
      ],
      expected: { alg: can.sopText },
      topics: T('bool.alg', 'bool.canon'),
    },
    {
      id: 'c',
      rubricPart: 'tavola',
      prompt: 'Scrivi la tavola di verità di `f`.',
      fields: [
        { id: 'T', label: 'Tavola', kind: 'truthTable', vars, outputs: ['f'], allowDc: false },
      ],
      grading: 'auto',
      check: { kind: 'truthTable', field: 'T', functions: { f } },
      solution: [
        { label: `Colonna f (righe 0…${rows - 1}, ingressi ${vars.join('')})`, value: column },
      ],
      expected: { 'T.f': column },
      topics: T('comb.analysis'),
    },
    {
      id: 'd',
      rubricPart: 'minima',
      prompt: `Ricava la forma **${form === 'sop' ? 'SOP' : 'POS'} minima** di \`f\`.`,
      fields: [{ id: 'min', label: '`b:f`', kind: 'boolExpr', vars }],
      grading: 'auto',
      check:
        form === 'sop'
          ? { kind: 'minimalSop', items: [{ field: 'min', f }] }
          : { kind: 'minimalPos', items: [{ field: 'min', f }] },
      solution: [
        ...res.steps,
        { label: `${form === 'sop' ? 'SOP' : 'POS'} minima`, value: minText },
      ],
      expected: { min: minText },
      topics: T('min.kmap', form === 'sop' ? 'min.sop' : 'min.pos'),
    },
  ];
  const inputsText = vars.map((v) => `\`${v}\``).join(', ');
  const statement = pla
    ? `Considera la PLA in figura, con ingressi ${inputsText} e uscite \`Y\` e \`Z\` (le crocette indicano i collegamenti nei piani AND e OR). Sia \`f\` = \`b:Y + Z\`.`
    : b.variant === 'mux'
      ? `Considera il circuito in figura, con ingressi ${inputsText} e uscita \`f\`. Il MUX 4-a-1 ha come selettori \`${(netlist.components.find((c) => c.kind === 'mux') as Extract<Component, { kind: 'mux' }>).select.join('` (s1) e `')}\` (s0); gli ingressi dati sono numerati con il codice dei selettori.`
      : `Considera il circuito in figura, con ingressi ${inputsText} e uscita \`f\`.`;
  return {
    id: generatedId('comb-figure', difficulty, seed),
    examType: 'E4',
    rubricId: 'E4',
    topics: [...new Set(parts.flatMap((p) => p.topics))],
    difficulty,
    points: 4,
    title: pla
      ? 'Analisi di una PLA'
      : b.variant === 'mux'
        ? 'Analisi di un circuito con MUX'
        : 'Analisi di un circuito',
    statement,
    figure: { kind: 'netlist', netlist, caption: 'Circuito da analizzare' },
    parts,
  };
}

export const CIRCUIT_GENERATORS: Generator[] = [
  {
    id: 'comb-figure',
    label: 'Analisi combinatoria da figura (porte, MUX, PLA)',
    examType: 'E4',
    rubricId: 'E4',
    topics: T('comb.analysis', 'msi.mux', 'msi.pla', 'bool.alg', 'bool.canon', 'min.kmap'),
    points: 4,
    generate: generateE4Figure,
  },
];
