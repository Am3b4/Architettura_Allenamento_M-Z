// Generators for Boolean algebra (E6), combinational synthesis (E2, no MUX) and
// combinational analysis from an expression (E4). Deterministic in (seed, difficulty).

import {
  canonical,
  cost,
  formatBool,
  fromPatterns,
  functionFromExpr,
  parseBool,
} from '../engine/bool';
import { referenceOnly } from '../engine/detect-bool';
import type { Difficulty, Exercise, ExercisePart } from '../engine/exercise';
import type { TopicId } from '../engine/grading';
import { minimizePos, minimizeSop } from '../engine/minimize';
import type { BoolExpr, BoolFunction, Step, Tri } from '../engine/types';
import { rng, type Rng } from './random';
import { buildSynthesis } from './synthesis';
import { generatedId, type Generator } from './types';

// ---------------------------------------------------------------- random expressions

const VARS = ['a', 'b', 'c', 'd'];
const mkNot = (arg: BoolExpr): BoolExpr => ({ kind: 'not', arg });

/** Exam-style SOP: 3-5 products, distinct variables inside each product, 1-2 negated sums. */
function randExpr(r: Rng, vars: string[]): BoolExpr {
  const lit = (name: string): BoolExpr => {
    const v: BoolExpr = { kind: 'var', name };
    return r.chance(0.4) ? mkNot(v) : v;
  };
  let negBudget = r.int(1, 2);
  const nTerms = r.int(3, Math.min(5, vars.length + 1));
  const terms: BoolExpr[] = [];
  for (let t = 0; t < nTerms; t++) {
    const pool = r.shuffle(vars);
    const k = Math.min(r.int(2, 3), vars.length);
    const factors: BoolExpr[] = [];
    while (factors.length < k && pool.length > 0) {
      if (negBudget > 0 && pool.length >= 2 && r.chance(0.35)) {
        negBudget--;
        const x = lit(pool.pop()!);
        const y = lit(pool.pop()!);
        factors.push(mkNot({ kind: 'or', args: [x, y] }));
      } else factors.push(lit(pool.pop()!));
    }
    terms.push(factors.length === 1 ? factors[0]! : { kind: 'and', args: factors });
  }
  return { kind: 'or', args: terms };
}

function occurrences(e: BoolExpr): number {
  switch (e.kind) {
    case 'var':
      return 1;
    case 'const':
      return 0;
    case 'not':
      return occurrences(e.arg);
    default:
      return e.args.reduce((s, a) => s + occurrences(a), 0);
  }
}

const FALLBACKS = ["(a + b'c)' + ab", "(a'b + c)' + a(b + c')", "((a + b)'c + ad)' + b"];

interface RandomFunction {
  expr: BoolExpr;
  f: BoolFunction;
  /** Literals of the better of minimal SOP / POS. */
  best: number;
}

/** Non-constant exam-style expression that is not already minimal (retries, then fallback). */
function randomFunction(
  r: Rng,
  difficulty: Difficulty,
  requireNotMinimal: boolean,
): RandomFunction {
  const vars = VARS.slice(0, difficulty === 1 ? 3 : 4);
  const lo = difficulty === 1 ? 5 : 6;
  for (let attempt = 0; attempt < 400; attempt++) {
    const expr = randExpr(r, vars);
    const lits = occurrences(expr);
    if (lits < lo || lits > 13) continue;
    const f = functionFromExpr(expr, vars);
    if (f.on.length === 0 || f.on.length === 1 << vars.length) continue;
    const best = Math.min(minimizeSop(f).cost.literals, minimizePos(f).cost.literals);
    if (best < 2) continue;
    if (requireNotMinimal && cost(expr).literals <= best) continue;
    return { expr, f, best };
  }
  const src = r.pick(FALLBACKS);
  const expr = parseFallback(src);
  const f = functionFromExpr(expr, vars);
  const best = Math.min(minimizeSop(f).cost.literals, minimizePos(f).cost.literals);
  return { expr, f, best };
}

function parseFallback(src: string): BoolExpr {
  const p = parseBool(src);
  if (!p.ok) throw new Error(`Bad fallback expression ${src}`);
  return p.value;
}

const T = (...xs: TopicId[]) => xs;

// ---------------------------------------------------------------- E6

type E6Part = 'simp' | 'can' | 'nand' | 'nor';

function bestForm(f: BoolFunction): { form: 'sop' | 'pos'; expr: BoolExpr; steps: Step[] } {
  const s = minimizeSop(f);
  const p = minimizePos(f);
  const useSop = s.cost.literals <= p.cost.literals;
  const res = useSop ? s : p;
  const form = useSop ? 'sop' : 'pos';
  return { form, expr: fromPatterns(res.solutions[0] ?? [], f.vars, form), steps: res.steps };
}

function generateE6(seed: number, difficulty: Difficulty): Exercise {
  const r = rng(seed);
  const { expr, f } = randomFunction(r, difficulty, true);
  const vars = f.vars;
  const all: E6Part[] = ['simp', 'can', 'nand', 'nor'];
  const count = r.int(2, 3);
  const chosen = r.shuffle(all).slice(0, count);
  const order = all.filter((p) => chosen.includes(p));
  const canForm: 'sop' | 'pos' = r.chance(0.5) ? 'sop' : 'pos';
  const can = canonical(f);
  const parts: ExercisePart[] = [];
  const letter = (i: number) => String.fromCharCode(97 + i);
  order.forEach((kind, i) => {
    const id = letter(i);
    if (kind === 'simp') {
      const best = bestForm(f);
      const startText = formatBool(expr);
      const text = formatBool(best.expr);
      parts.push({
        id,
        rubricPart: 'semplificazione',
        prompt:
          'Semplifica `f` fino alla forma minima usando **assiomi e teoremi** dell’algebra di Boole (De Morgan, assorbimento, …), senza mappe di Karnaugh. Scrivi i passaggi.',
        fields: [
          {
            id: 'simp_steps',
            label: 'Passaggi intermedi (opzionali, verificati uno per uno)',
            kind: 'stepChain',
            vars,
            startExpr: startText,
            optional: true,
          },
          { id: 'simp', label: '`b:f` (risultato finale)', kind: 'boolExpr', vars },
        ],
        grading: 'partial',
        check: {
          kind: 'simplified',
          f,
          field: 'simp',
          startExpr: startText,
          stepsField: 'simp_steps',
        },
        selfItems: ['e6.simp.theorem', 'e6.simp.kmap'],
        stepsRequired: true,
        solution: [
          { label: 'Espressione di partenza', value: startText },
          {
            label: `Forma minima (${best.form === 'sop' ? 'SOP' : 'POS'})`,
            value: text,
            note: 'Ottenibile applicando De Morgan per eliminare le negazioni sulle parentesi, poi distributiva, assorbimento e consenso.',
          },
          ...best.steps,
        ],
        expected: { simp: text },
        topics: T('bool.alg', 'bool.dual', 'bool.consensus', 'bool.sop'),
      });
    } else if (kind === 'can') {
      const text = canForm === 'sop' ? can.sopText : can.posText;
      parts.push({
        id,
        rubricPart: 'canonica',
        prompt: `Scrivi la forma canonica **${canForm === 'sop' ? 'SOP' : 'POS'}** di \`f\` come elenco di indici (ordine delle variabili: ${vars.join(', ')}, con \`${vars[0]}\` bit più significativo).`,
        fields: [{ id: 'can', label: canForm === 'sop' ? 'Σm' : 'ΠM', kind: 'indexList' }],
        grading: 'auto',
        check: { kind: 'canonical', f, form: canForm, field: 'can' },
        solution: [
          { label: 'Mintermini (f = 1)', value: can.minterms.join(', ') },
          { label: 'Maxtermini (f = 0)', value: can.maxterms.join(', ') },
          { label: `Forma canonica ${canForm === 'sop' ? 'SOP' : 'POS'}`, value: text },
        ],
        expected: { can: text.replace(/ \+ d\(.*$/, '') },
        topics: T('bool.canon', 'bool.sop'),
      });
    } else {
      const op = kind === 'nand' ? 'nand' : 'nor';
      const ref = referenceOnly(f, op);
      const min = op === 'nand' ? minimizeSop(f) : minimizePos(f);
      const base = fromPatterns(min.solutions[0] ?? [], vars, op === 'nand' ? 'sop' : 'pos');
      parts.push({
        id,
        rubricPart: kind,
        prompt:
          op === 'nand'
            ? 'Scrivi `f` usando **solo porte NAND** (forma minima; la NOT si realizza con una NAND a ingressi uniti).'
            : 'Scrivi `f` usando **solo porte NOR** (forma minima; la NOT si realizza con una NOR a ingressi uniti).',
        fields: [{ id: kind, label: `\`b:f\` (${op.toUpperCase()})`, kind: 'boolExpr', vars }],
        grading: 'auto',
        check: { kind: 'onlyGates', f, op, field: kind },
        solution: [
          {
            label: op === 'nand' ? 'SOP minima' : 'POS minima',
            value: formatBool(base),
          },
          {
            label: `Forma all-${op.toUpperCase()}`,
            value: formatBool(ref),
            note:
              op === 'nand'
                ? 'Doppia negazione e De Morgan: ogni prodotto diventa una NAND, la somma una NAND dei prodotti negati.'
                : 'Doppia negazione e De Morgan: ogni somma diventa una NOR, il prodotto una NOR delle somme negate.',
          },
        ],
        expected: { [kind]: formatBool(ref) },
        topics: T(
          op === 'nand' ? 'bool.nand' : 'bool.nor',
          op === 'nand' ? 'bool.sop' : 'bool.dual',
        ),
      });
    }
  });
  const topics = [...new Set(parts.flatMap((p) => p.topics))];
  return {
    id: generatedId('bool-e6', difficulty, seed),
    examType: 'E6',
    rubricId: 'E6',
    topics,
    difficulty,
    points: 4,
    title: 'Algebra di Boole',
    statement: `Considera la funzione \`f(${vars.join(', ')})\` data dall’espressione \`b:${formatBool(expr)}\`.`,
    parts,
  };
}

// ---------------------------------------------------------------- E4 (analysis from expression)

function generateE4(seed: number, difficulty: Difficulty): Exercise {
  const r = rng(seed);
  const { expr, f } = randomFunction(r, difficulty, false);
  const vars = f.vars;
  const can = canonical(f);
  const form: 'sop' | 'pos' = r.chance(0.6) ? 'sop' : 'pos';
  const res = form === 'sop' ? minimizeSop(f) : minimizePos(f);
  const minExpr = fromPatterns(res.solutions[0] ?? [], vars, form);
  const minText = formatBool(minExpr);
  const col = f.vars.length;
  const rows = 1 << col;
  const column = Array.from({ length: rows }, (_, i) => (f.on.includes(i) ? '1' : '0')).join('');
  const parts: ExercisePart[] = [
    {
      id: 'a',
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
        { label: 'Espressione di partenza', value: formatBool(expr) },
        { label: 'Mintermini', value: can.minterms.join(', ') },
        { label: 'Forma canonica SOP', value: can.sopText, note: formatBool(can.sop) },
      ],
      expected: { alg: can.sopText },
      topics: T('bool.alg', 'bool.canon'),
    },
    {
      id: 'c',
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
  return {
    id: generatedId('comb-analysis', difficulty, seed),
    examType: 'E4',
    rubricId: 'E4',
    topics: [...new Set(parts.flatMap((p) => p.topics))],
    difficulty,
    points: 4,
    title: 'Analisi di una rete combinatoria',
    statement: `Una rete combinatoria con ingressi ${vars.map((v) => `\`${v}\``).join(', ')} realizza la funzione \`f\` = \`b:${formatBool(expr)}\`. (Nella versione d’esame l’espressione va ricavata dalla figura della rete.)`,
    parts,
  };
}

// ---------------------------------------------------------------- E2 (synthesis from a numeric spec)

interface Cond {
  text: string;
  test: (row: number, v: number) => boolean;
}

const popcount = (x: number) => x.toString(2).replace(/0/g, '').length;
const isPrime = (n: number) => {
  if (n < 2) return false;
  for (let k = 2; k * k <= n; k++) if (n % k === 0) return false;
  return true;
};

/** Conditions on a single number with values in [minV, maxV]. */
function singleCond(r: Rng, minV: number, maxV: number, signed: boolean): Cond {
  const kinds = ['mult', 'prime', 'interval', 'parity', 'gt'] as const;
  switch (r.pick(kinds)) {
    case 'mult': {
      const k = r.pick([3, 4, 5, 6].filter((x) => x <= maxV));
      return { text: `\`N\` è un multiplo di ${k} (lo 0 incluso)`, test: (_, v) => v % k === 0 };
    }
    case 'prime':
      return {
        text: `\`N\` è un numero primo${signed ? ' (positivo)' : ''}`,
        test: (_, v) => isPrime(v),
      };
    case 'interval': {
      const lo = r.int(signed ? minV + 1 : 1, maxV - 3);
      const hi = r.int(lo + 1, Math.min(maxV - 1, lo + 5));
      return { text: `${lo} ≤ \`N\` ≤ ${hi}`, test: (_, v) => v >= lo && v <= hi };
    }
    case 'parity': {
      const odd = r.chance(0.5);
      return {
        text: `il numero di bit a 1 nella configurazione di ingresso è ${odd ? 'dispari' : 'pari'}`,
        test: (row) => popcount(row) % 2 === (odd ? 1 : 0),
      };
    }
    default: {
      const t = r.int(signed ? minV + 1 : 1, maxV - 2);
      return { text: `\`N\` > ${t}`, test: (_, v) => v > t };
    }
  }
}

/** Conditions on two 2-bit numbers X = ab, Y = cd (row = abcd). */
function pairCond(r: Rng): Cond {
  const xy = (row: number) => [row >> 2, row & 3] as const;
  switch (r.int(0, 5)) {
    case 0:
      return { text: '`X` > `Y`', test: (row) => xy(row)[0] > xy(row)[1] };
    case 1:
      return { text: '`X` = `Y`', test: (row) => xy(row)[0] === xy(row)[1] };
    case 2: {
      const k = r.int(3, 5);
      return {
        text: `la somma \`X\` + \`Y\` è almeno ${k}`,
        test: (row) => xy(row)[0] + xy(row)[1] >= k,
      };
    }
    case 3:
      return {
        text: 'la somma `X` + `Y` è pari',
        test: (row) => (xy(row)[0] + xy(row)[1]) % 2 === 0,
      };
    case 4:
      return {
        text: 'la differenza in valore assoluto |`X` − `Y`| è almeno 2',
        test: (row) => Math.abs(xy(row)[0] - xy(row)[1]) >= 2,
      };
    default:
      return { text: '`X` < `Y`', test: (row) => xy(row)[0] < xy(row)[1] };
  }
}

function generateSynth(seed: number, difficulty: Difficulty): Exercise {
  const r = rng(seed);
  type Mode = 'u3' | 'u4' | 'ms4' | 'pair';
  const modes: Mode[] =
    difficulty === 1
      ? ['u3', 'u4']
      : difficulty === 2
        ? ['u4', 'u4', 'pair']
        : ['ms4', 'ms4', 'pair', 'u4'];
  const mode = r.pick(modes);
  const nOut = difficulty === 3 ? 2 : 1;
  const bits = mode === 'u3' ? 3 : 4;
  const inputs = VARS.slice(0, bits);
  const rows = 1 << bits;
  const outputs = nOut === 1 ? ['f'] : ['f', 'g'];

  // decoded value of a row and description of the encoding
  const value = (row: number) => (mode === 'ms4' ? (row & 8 ? -1 : 1) * (row & 7) : row);
  const maxV = mode === 'ms4' ? 7 : (1 << bits) - 1;
  const minV = mode === 'ms4' ? -7 : 0;

  // don't cares ("values that never occur")
  let dcText = '';
  let isDc: (row: number) => boolean = () => false;
  if (difficulty >= 2) {
    if (mode === 'u4') {
      const lim = r.pick([10, 12]);
      isDc = (row) => row >= lim;
      dcText =
        lim === 10
          ? 'Il numero rappresenta una cifra decimale: i valori da 10 a 15 non si presentano mai (uscite indifferenti, *don’t care*).'
          : 'Il numero non supera mai 11: i valori da 12 a 15 non si presentano (uscite indifferenti, *don’t care*).';
    } else if (mode === 'ms4') {
      isDc = (row) => row === 8;
      dcText =
        'La configurazione "−0" (`1000`) non si presenta mai (uscite indifferenti, *don’t care*).';
    } else if (mode === 'pair') {
      isDc = (row) => row === 0;
      dcText = 'La coppia `X` = `Y` = 0 non si presenta mai (uscite indifferenti, *don’t care*).';
    } else {
      isDc = (row) => row === 7;
      dcText = 'Il valore 7 non si presenta mai (uscite indifferenti, *don’t care*).';
    }
  }

  const makeCond = (): Cond => {
    if (mode === 'pair') return pairCond(r);
    const c1 = singleCond(r, minV, maxV, mode === 'ms4');
    if (difficulty >= 2 && r.chance(0.4)) {
      const c2 = singleCond(r, minV, maxV, mode === 'ms4');
      const and = r.chance(0.5);
      return {
        text: `${c1.text} ${and ? '**e**' : '**oppure**'} ${c2.text}`,
        test: (row, v) =>
          and ? c1.test(row, v) && c2.test(row, v) : c1.test(row, v) || c2.test(row, v),
      };
    }
    return c1;
  };

  // Choose conditions giving non-constant outputs on the care rows.
  const care: number[] = [];
  for (let row = 0; row < rows; row++) if (!isDc(row)) care.push(row);
  const conds: Cond[] = [];
  for (let attempt = 0; attempt < 200 && conds.length < nOut; attempt++) {
    const c = makeCond();
    const ones = care.filter((row) => c.test(row, value(row))).length;
    if (ones < 2 || ones > care.length - 2) continue;
    if (conds.some((x) => x.text === c.text)) continue;
    conds.push(c);
  }
  while (conds.length < nOut) conds.push({ text: '`N` è dispari', test: (row) => (row & 1) === 1 });

  const encoding =
    mode === 'pair'
      ? 'Due numeri senza segno di 2 bit, `X` = `ab` e `Y` = `cd` (`a` e `c` sono i bit più significativi).'
      : mode === 'ms4'
        ? 'Un intero `N` è rappresentato su 4 bit `abcd` in **modulo e segno**: `a` è il segno (1 = negativo), `bcd` il modulo in binario naturale (`b` più significativo).'
        : `Un numero intero senza segno \`N\` è rappresentato su ${bits} bit \`${inputs.join('')}\` in binario naturale (\`a\` è il bit più significativo).`;
  const outText = outputs
    .map((o, k) => `l’uscita \`${o}\` vale 1 se e solo se ${conds[k]!.text}`)
    .join('; ');
  const statement = [
    'Progetta una rete combinatoria (senza multiplexer) con ingresso come segue.',
    '',
    `- Ingresso: ${encoding}`,
    `- Uscite: ${outText}, altrimenti vale 0.`,
    ...(dcText ? [`- ${dcText}`] : []),
    '',
    'Scrivi la tavola di verità e ricava le forme SOP e POS minime con le mappe di Karnaugh.',
  ].join('\n');

  const fn = (row: number): Tri[] =>
    outputs.map((_, k) => (isDc(row) ? '-' : conds[k]!.test(row, value(row)) ? 1 : 0));

  return buildSynthesis({
    id: generatedId('comb-synth', difficulty, seed),
    title: 'Sintesi da specifica numerica',
    statement,
    difficulty,
    points: difficulty === 1 ? 4 : 5,
    inputs,
    outputs,
    fn,
    topics: dcText ? ['min.dc'] : [],
  });
}

// ---------------------------------------------------------------- exports

export const BOOL_GENERATORS: Generator[] = [
  {
    id: 'bool-e6',
    label: 'Algebra di Boole: semplificazione, forme canoniche, NAND/NOR',
    examType: 'E6',
    rubricId: 'E6',
    topics: T('bool.alg', 'bool.canon', 'bool.nand', 'bool.nor', 'bool.sop'),
    points: 4,
    generate: generateE6,
  },
  {
    id: 'comb-synth',
    label: 'Sintesi combinatoria da specifica',
    examType: 'E2',
    rubricId: 'E2',
    topics: T('comb.synth', 'min.kmap', 'min.sop', 'min.pos', 'min.dc'),
    points: 5,
    generate: generateSynth,
  },
  {
    id: 'comb-analysis',
    label: 'Analisi combinatoria da espressione',
    examType: 'E4',
    rubricId: 'E4',
    topics: T('comb.analysis', 'bool.alg', 'bool.canon', 'min.kmap'),
    points: 4,
    generate: generateE4,
  },
];
