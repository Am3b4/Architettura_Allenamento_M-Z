// Reusable builder for "combinational synthesis" exercises (rubric E2, without the MUX
// part): truth table, minimal SOP and minimal POS of one or more outputs. Used by the
// parametric generator `comb-synth` and by the curated bank. All solution data comes
// from the engines (bool.ts, minimize.ts), never typed by hand.

import { canonical, formatBool, fromPatterns, functionFromTable } from '../engine/bool';
import { simulateComb, validateNetlist } from '../engine/circuit';
import type { Difficulty, Exercise, ExercisePart } from '../engine/exercise';
import type { TopicId } from '../engine/grading';
import { minimizePos, minimizeSop } from '../engine/minimize';
import type { BoolFunction, Netlist, Step, Tri } from '../engine/types';

export interface SynthesisSpec {
  /** Exercise id ('gen:...' or 'bank:...'). */
  id: string;
  title: string;
  /** Markdown statement (input encoding, output meaning, don't cares). */
  statement: string;
  difficulty: Difficulty;
  points: number;
  /** Input variable names; inputs[0] is the MSB of the row index. */
  inputs: string[];
  /** Output names (one truth table column and one expression field each). */
  outputs: string[];
  /** Outputs of a row (0 .. 2^n-1): one value per output, '-' = don't care. */
  fn: (row: number) => Tri[];
  /** Extra topics (added to the default synthesis topics). */
  topics?: TopicId[];
  /** Forms asked after the truth table (default both). */
  forms?: ('sop' | 'pos')[];
  /**
   * Optional "realizzazione" part (self-assessed): e.g. "realizza f con il numero minimo di
   * MUX 2-a-1", ROM or PLA. The netlist (same input names, outputs among `outputs`) is
   * checked against the truth table on every row that is not a don't care.
   */
  realization?: {
    prompt: string;
    netlist: Netlist;
    /** Extra solution steps (choice of the selectors, residues, ROM words…). */
    steps?: Step[];
    topics?: TopicId[];
  };
}

const column = (values: Tri[]) => values.map(String).join('');

/** Builds an E2 exercise: parts 'tavola', 'sop' and/or 'pos' (rubric 'E2'). */
export function buildSynthesis(spec: SynthesisSpec): Exercise {
  const { inputs, outputs } = spec;
  const forms = spec.forms ?? ['sop', 'pos'];
  const rows = 1 << inputs.length;
  const cols: Tri[][] = outputs.map(() => []);
  for (let row = 0; row < rows; row++) {
    const v = spec.fn(row);
    if (v.length !== outputs.length)
      throw new Error(`fn(${row}) returned ${v.length} values, expected ${outputs.length}`);
    v.forEach((x, k) => cols[k]!.push(x));
  }
  const funcs: Record<string, BoolFunction> = {};
  outputs.forEach((o, k) => {
    funcs[o] = functionFromTable({ vars: inputs, values: cols[k]! });
  });
  const hasDc = Object.values(funcs).some((f) => f.dc.length > 0);
  const label = (o: string) => `\`b:${o}\``;

  // --- truth table
  const ttSteps: Step[] = [];
  const ttExpected: Record<string, string> = {};
  outputs.forEach((o, k) => {
    const f = funcs[o]!;
    const c = canonical(f);
    ttExpected[`T.${o}`] = column(cols[k]!);
    ttSteps.push({
      label: `Colonna ${o} (righe 0…${rows - 1}, ingressi ${inputs.join('')})`,
      value: column(cols[k]!),
      note: `${c.sopText} (uni: ${c.minterms.join(', ') || 'nessuno'})`,
    });
  });
  const parts: ExercisePart[] = [
    {
      id: 'tavola',
      rubricPart: 'tavola',
      prompt: `Scrivi la tavola di verità${hasDc ? " (usa `-` per i don't care)" : ''}.`,
      fields: [
        {
          id: 'T',
          label: 'Tavola',
          kind: 'truthTable',
          vars: inputs,
          outputs,
          allowDc: true,
        },
      ],
      grading: 'auto',
      check: { kind: 'truthTable', field: 'T', functions: funcs },
      solution: ttSteps,
      expected: ttExpected,
      topics: ['comb.synth', ...(hasDc ? ['min.dc'] : [])],
    },
  ];

  // --- minimal SOP / POS
  for (const form of forms) {
    const steps: Step[] = [];
    const expected: Record<string, string> = {};
    const items: { field: string; f: BoolFunction }[] = [];
    for (const o of outputs) {
      const f = funcs[o]!;
      const res = form === 'sop' ? minimizeSop(f) : minimizePos(f);
      const expr = fromPatterns(res.solutions[0] ?? [], inputs, form);
      const text = formatBool(expr);
      const c = canonical(f);
      const forma = form === 'sop' ? 'Σm' : 'ΠM';
      steps.push({
        label: `Forma canonica ${form === 'sop' ? 'SOP' : 'POS'} di ${o}`,
        value: form === 'sop' ? c.sopText : c.posText,
        note: `${forma}: ${(form === 'sop' ? c.minterms : c.maxterms).join(', ') || 'nessuno'}`,
      });
      steps.push(...res.steps);
      steps.push({
        label: `${form === 'sop' ? 'SOP' : 'POS'} minima di ${o}`,
        value: text,
        note: `${res.cost.terms} termini, ${res.cost.literals} letterali`,
      });
      expected[`${form}.${o}`] = text;
      items.push({ field: `${form}.${o}`, f });
    }
    parts.push({
      id: form,
      rubricPart: form,
      prompt:
        form === 'sop'
          ? `Ricava la forma **SOP minima** ${outputs.length > 1 ? 'di ciascuna uscita' : "dell'uscita"} con le mappe di Karnaugh.`
          : `Ricava la forma **POS minima** ${outputs.length > 1 ? 'di ciascuna uscita' : "dell'uscita"} con le mappe di Karnaugh (raggruppa gli zeri).`,
      fields: outputs.map((o) => ({
        id: `${form}.${o}`,
        label: label(o),
        kind: 'boolExpr' as const,
        vars: inputs,
      })),
      grading: 'auto',
      check: form === 'sop' ? { kind: 'minimalSop', items } : { kind: 'minimalPos', items },
      stepsRequired: true,
      solution: steps,
      expected,
      topics: ['min.kmap', form === 'sop' ? 'min.sop' : 'min.pos', ...(hasDc ? ['min.dc'] : [])],
    });
  }

  // --- realization (MUX / ROM / PLA / gates), self-assessed with the drawn solution
  if (spec.realization) {
    const { netlist } = spec.realization;
    const problems = validateNetlist(netlist);
    if (problems.length) throw new Error(`${spec.id}: ${problems.join(' ')}`);
    if (netlist.inputs.join() !== inputs.join())
      throw new Error(`${spec.id}: la realizzazione deve avere gli ingressi ${inputs.join(', ')}`);
    for (let row = 0; row < rows; row++) {
      const env: Record<string, 0 | 1> = {};
      inputs.forEach((x, k) => (env[x] = ((row >> (inputs.length - 1 - k)) & 1) as 0 | 1));
      const v = simulateComb(netlist, env);
      for (const o of netlist.outputs) {
        const k = outputs.indexOf(o);
        if (k < 0) throw new Error(`${spec.id}: uscita ${o} non prevista`);
        const want = cols[k]![row];
        if (want !== '-' && v[o] !== want)
          throw new Error(`${spec.id}: la realizzazione di ${o} sbaglia la riga ${row}`);
      }
    }
    parts.push({
      id: 'real',
      rubricPart: 'realizzazione',
      prompt: spec.realization.prompt,
      fields: [],
      grading: 'self',
      solution: [
        ...(spec.realization.steps ?? []),
        {
          label: 'Schema',
          value: '',
          figure: { kind: 'netlist', netlist, caption: 'Realizzazione' },
        },
      ],
      topics: spec.realization.topics ?? ['msi.mux'],
    });
  }

  return {
    id: spec.id,
    examType: 'E2',
    rubricId: 'E2',
    topics: [...new Set(['comb.synth', 'min.kmap', 'min.sop', 'min.pos', ...(spec.topics ?? [])])],
    difficulty: spec.difficulty,
    points: spec.points,
    title: spec.title,
    statement: spec.statement,
    parts,
  };
}
