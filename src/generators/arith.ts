// Generators "sommatori e comparatori" (rubric ARIT, training only, P2): carries, sum and
// overflow of a ripple-carry adder; expressions of an n-bit comparator. All values come
// from the engines (rippleCarryAdd, parseBool/functionFromExpr).

import { formatBool, functionFromExpr, parseBool } from '../engine/bool';
import type { Difficulty, Exercise, ExercisePart, ValueItem } from '../engine/exercise';
import { invertBits, rippleCarryAdd } from '../engine/numbers';
import type { BoolFunction, Step } from '../engine/types';
import { rng } from './random';
import { generatedId, type Generator } from './types';

const YES_NO = [
  { value: 'yes', label: 'Sì' },
  { value: 'no', label: 'No' },
];
const yn = (b: boolean) => (b ? 'yes' : 'no');

function xorBits(a: string, b: string): string {
  return [...a].map((x, i) => (x === b[i] ? '0' : '1')).join('');
}

/** Typical answers different from the expected value and from each other. */
function typicals(value: string, list: { value: string; itemId: string; note: string }[]) {
  const seen = new Set([value]);
  return list.filter((t) => !seen.has(t.value) && seen.add(t.value));
}

// ------------------------------------------------------------------------ ripple-adder

function genRippleAdder(seed: number, difficulty: Difficulty): Exercise {
  const r = rng(((seed >>> 0) + difficulty * 7919) >>> 0);
  const n = difficulty === 1 ? 4 : difficulty === 2 ? 6 : 8;
  const sub = difficulty === 3 || (difficulty === 2 && r.chance(0.5));
  const rand = () => Array.from({ length: n }, () => (r.chance(0.5) ? '1' : '0')).join('');
  // Data with a few carries, so that the exercise is not trivial.
  let A = rand();
  let B = rand();
  for (let i = 0; i < 50; i++) {
    const t = rippleCarryAdd(A, sub ? invertBits(B) : B, sub ? 1 : 0);
    if (t.carriesOut.replace(/0/g, '').length >= 2 && A !== B) break;
    A = rand();
    B = rand();
  }
  const Bop = sub ? invertBits(B) : B;
  const cin = sub ? 1 : 0;
  const res = rippleCarryAdd(A, Bop, cin);
  const noCin = rippleCarryAdd(A, Bop, 0);
  const op = sub ? 'A − B' : 'A + B';

  const carryItem: ValueItem = {
    field: 'C',
    value: res.carriesOut,
    typical: typicals(res.carriesOut, [
      {
        value: res.carriesIn,
        itemId: 'arit.carry.shift',
        note: `Hai scritto i riporti entranti (c${n - 1} … c0), non quelli uscenti (c${n} … c1).`,
      },
    ]),
    errorId: 'arit.carry',
    perDiff: true,
  };
  const sumItem: ValueItem = {
    field: 'S',
    value: res.sum,
    typical: typicals(res.sum, [
      ...(sub
        ? [
            {
              value: noCin.sum,
              itemId: 'arit.sub.cin',
              note: 'Hai sommato A e B complementato a 1 senza il riporto entrante c0 = 1.',
            },
          ]
        : []),
      {
        value: xorBits(A, Bop),
        itemId: 'arit.nocarry',
        note: 'Hai sommato bit a bit senza propagare i riporti.',
      },
    ]),
    errorId: 'arit.sum',
    perDiff: true,
  };
  const ovfItem: ValueItem = {
    field: 'V',
    value: yn(res.overflow),
    typical:
      res.overflow !== (res.carryOut === 1)
        ? [
            {
              value: yn(res.carryOut === 1),
              itemId: 'arit.ovf',
              note: `L’overflow in Ca2 è c${n} ⊕ c${n - 1}, non il solo riporto uscente c${n}.`,
            },
          ]
        : [],
  };

  const steps: Step[] = [
    { label: 'A', value: A },
    ...(sub
      ? [
          { label: 'B', value: B },
          {
            label: 'B complementato a 1 (secondo ingresso dei full adder)',
            value: Bop,
            note: 'Per la sottrazione: A − B = A + B̄ + 1, con c0 = 1.',
          },
        ]
      : [{ label: 'B', value: B }]),
    { label: 'Riporto entrante c0', value: String(cin) },
    {
      label: `Riporti entranti c${n - 1} … c0`,
      value: res.carriesIn,
      note: 'Ogni full adder FAi calcola si = ai ⊕ bi ⊕ ci e ci+1 = ai·bi + ci·(ai ⊕ bi), dal bit meno significativo.',
    },
    { label: `Riporti uscenti c${n} … c1`, value: res.carriesOut },
    { label: 'Somma S', value: res.sum },
    {
      label: 'Overflow in Ca2',
      value: res.overflow ? 'sì' : 'no',
      note: `c${n} ⊕ c${n - 1} = ${res.carriesOut[0]} ⊕ ${res.carriesOut[1]} (riporto uscente c${n} = ${res.carryOut}).`,
    },
  ];
  const topics = ['comb.adder', 'comb.adder.ripple'] as const;
  const part = (
    id: string,
    rubricPart: string,
    prompt: string,
    fields: ExercisePart['fields'],
    item: ValueItem,
    solution: Step[],
    extraTopics: string[] = [],
  ): ExercisePart => ({
    id,
    rubricPart,
    prompt,
    fields,
    grading: 'auto',
    check: { kind: 'values', items: [item] },
    solution,
    expected: {
      [item.field]: item.field === 'V' ? item.value : item.value,
    },
    topics: [...topics, ...extraTopics],
  });
  return {
    id: generatedId('ripple-adder', difficulty, seed),
    examType: null,
    rubricId: 'ARIT',
    topics: [...topics, 'num.ca2.overflow'],
    difficulty,
    points: 3,
    title: sub
      ? `Sottrazione con sommatore ripple carry a ${n} bit`
      : `Sommatore ripple carry a ${n} bit`,
    statement: [
      `Un sommatore *ripple carry* è formato da ${n} full adder FA${n - 1} … FA0 in cascata (FA0 riceve i bit meno significativi e il riporto entrante c0; FAi produce il riporto ci+1).`,
      sub
        ? `Lo si usa per calcolare ${op} con A = \`${A}\` e B = \`${B}\`: al secondo ingresso arriva B complementato bit a bit e c0 = 1.`
        : `Lo si usa per calcolare ${op} con A = \`${A}\`, B = \`${B}\` e c0 = 0.`,
      'Scrivi i bit dal più significativo al meno significativo.',
    ].join('\n\n'),
    parts: [
      part(
        'a',
        'riporti',
        `Scrivi i riporti **uscenti** dai full adder, c${n} … c1.`,
        [{ id: 'C', kind: 'bits', bits: n, label: `c${n} … c1` }],
        carryItem,
        steps.slice(0, -2),
      ),
      part(
        'b',
        'somma',
        `Scrivi il risultato S (${n} bit) prodotto dal sommatore.`,
        [{ id: 'S', kind: 'bits', bits: n, label: 'S' }],
        sumItem,
        steps.slice(0, -1),
      ),
      part(
        'c',
        'overflow',
        'Interpretando operandi e risultato in complemento a 2, si verifica overflow?',
        [{ id: 'V', kind: 'choice', options: YES_NO, label: 'Overflow' }],
        ovfItem,
        steps,
        ['num.ca2.overflow'],
      ),
    ],
  };
}

// ------------------------------------------------------------------------ comparator

const fn = (src: string, vars: string[]): BoolFunction => {
  const p = parseBool(src);
  if (!p.ok) throw new Error(`${src}: ${p.error}`);
  return functionFromExpr(p.value, vars);
};
const fmt = (src: string): string => {
  const p = parseBool(src);
  if (!p.ok) throw new Error(`${src}: ${p.error}`);
  return formatBool(p.value);
};

/** Expressions of an n-bit comparator: correct and typical (LSB first, XOR for XNOR). */
function comparatorExprs(n: number) {
  const idx = Array.from({ length: n }, (_, k) => n - 1 - k); // MSB first
  const e = (i: number) => `xnor(a${i}, b${i})`;
  const x = (i: number) => `xor(a${i}, b${i})`;
  const chain = (order: number[], term: (i: number) => string) =>
    order.map((i, k) => [...order.slice(0, k).map(e), term(i)].join(' ')).join(' + ');
  const gt = (i: number) => `a${i} b${i}'`;
  const lt = (i: number) => `a${i}' b${i}`;
  const lsb = [...idx].reverse();
  return {
    G: chain(idx, gt),
    L: chain(idx, lt),
    E: idx.map(e).join(' '),
    Glsb: chain(lsb, gt),
    Llsb: chain(lsb, lt),
    Exor: idx.map(x).join(' '),
  };
}

function genComparator(seed: number, difficulty: Difficulty): Exercise {
  const r = rng(((seed >>> 0) + difficulty * 7919) >>> 0);
  const n = difficulty === 3 ? 3 : 2;
  const idx = Array.from({ length: n }, (_, k) => n - 1 - k);
  const vars = [...idx.map((i) => `a${i}`), ...idx.map((i) => `b${i}`)];
  const x = comparatorExprs(n);
  const outs: ('G' | 'E' | 'L')[] =
    difficulty === 1
      ? ['G', 'E']
      : difficulty === 2
        ? ['G', 'E', 'L']
        : (r.shuffle(['G', 'L']).slice(0, 1).concat('E') as ('G' | 'E' | 'L')[]);
  const meaning = { G: 'A > B', E: 'A = B', L: 'A < B' };
  const correct = { G: x.G, E: x.E, L: x.L };
  const typical = {
    G: {
      src: x.Glsb,
      itemId: 'arit.cmp.order',
      note: 'Il confronto parte dai bit più significativi: un bit meno significativo decide solo se quelli superiori sono uguali.',
    },
    L: {
      src: x.Llsb,
      itemId: 'arit.cmp.order',
      note: 'Il confronto parte dai bit più significativi: un bit meno significativo decide solo se quelli superiori sono uguali.',
    },
    E: {
      src: x.Exor,
      itemId: 'arit.cmp.xor',
      note: 'L’uguaglianza di due bit è lo XNOR (vale 1 se i bit sono uguali), non lo XOR.',
    },
  };
  const expected: Record<string, string> = {};
  for (const o of outs) expected[o] = fmt(correct[o]);
  const A = `A = a${idx.join(' a')}`;
  const B = `B = b${idx.join(' b')}`;
  const solution: Step[] = [
    {
      label: 'Uguaglianza dei bit',
      value: idx.map((i) => `e${i} = a${i} ⊙ b${i}`).join(', '),
      note: 'ei = XNOR(ai, bi) vale 1 quando i due bit sono uguali.',
    },
    ...outs.map((o) => ({
      label: `${o} (${meaning[o]})`,
      value: expected[o]!,
      note:
        o === 'E'
          ? 'A = B se tutti i bit sono uguali: prodotto degli ei.'
          : `Si decide sul bit più significativo diverso: ${o === 'G' ? 'ai·b̄i' : 'āi·bi'} conta solo se tutti i bit superiori sono uguali.`,
    })),
  ];
  return {
    id: generatedId('comparator', difficulty, seed),
    examType: null,
    rubricId: 'ARIT',
    topics: ['comb.comparator', 'comb.comparator.n'],
    difficulty,
    points: 3,
    title: `Comparatore a ${n} bit`,
    statement: `Un comparatore confronta due naturali a ${n} bit, ${A} e ${B} (a${n - 1}, b${n - 1} più significativi). Scrivi le espressioni delle uscite in funzione di ${vars.join(', ')}; puoi usare XOR/XNOR (es. \`xnor(a1, b1)\`).`,
    parts: [
      {
        id: 'a',
        rubricPart: 'comparatore',
        prompt: outs.map((o) => `- ${o} = 1 se e solo se ${meaning[o]}`).join('\n'),
        fields: outs.map((o) => ({ id: o, kind: 'boolExpr' as const, vars, label: o })),
        grading: 'auto',
        check: {
          kind: 'equivalentEach',
          items: outs.map((o) => ({
            field: o,
            f: fn(correct[o], vars),
            typical: [
              { f: fn(typical[o].src, vars), itemId: typical[o].itemId, note: typical[o].note },
            ],
          })),
        },
        solution,
        expected,
        topics: ['comb.comparator', 'comb.comparator.n'],
      },
    ],
  };
}

export const ARITH_GENERATORS: Generator[] = [
  {
    id: 'ripple-adder',
    label: 'Sommatore ripple carry: riporti, somma, overflow',
    examType: null,
    rubricId: 'ARIT',
    topics: ['comb.adder', 'comb.adder.ripple', 'num.ca2.overflow'],
    points: 3,
    generate: genRippleAdder,
  },
  {
    id: 'comparator',
    label: 'Comparatore a n bit',
    examType: null,
    rubricId: 'ARIT',
    topics: ['comb.comparator', 'comb.comparator.n'],
    points: 3,
    generate: genComparator,
  },
];
