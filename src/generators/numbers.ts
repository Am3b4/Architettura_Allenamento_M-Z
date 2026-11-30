// Parametric generators for the "numbers" area: base conversions, two's complement (E6-ca2)
// and IEEE 754 half precision (E5). Pure and deterministic in (seed, difficulty).

import type { Answers, Difficulty, Exercise, ExercisePart } from '../engine/exercise';
import { addHalf, decodeHalf, encodeHalf, formatHex, subHalf } from '../engine/ieee754';
import {
  addBits,
  convertBase,
  fromBits,
  range,
  subBits,
  toBase,
  toBits,
  twosComplementNegate,
} from '../engine/numbers';
import type { Step } from '../engine/types';
import { rng, type Rng } from './random';
import { generatedId, type Generator } from './types';

const SUB: Record<number, string> = { 2: '₂', 8: '₈', 10: '₁₀', 16: '₁₆' };
const BASE_NAME: Record<number, string> = {
  2: 'binario',
  8: 'ottale',
  10: 'decimale',
  16: 'esadecimale',
};

function mkRng(seed: number, difficulty: Difficulty): Rng {
  return rng(((seed >>> 0) + difficulty * 7919) >>> 0);
}

const header = (label: string, value: string): Step => ({ label, value });

// ------------------------------------------------------------------------ conv-base

type BasePair = [number, number];
const PAIRS_1: BasePair[] = [
  [10, 2],
  [2, 10],
];
const PAIRS_2: BasePair[] = [
  [10, 2],
  [2, 10],
  [10, 8],
  [8, 10],
  [10, 16],
  [16, 10],
  [2, 16],
  [16, 2],
];
const PAIRS_3: BasePair[] = [
  [2, 16],
  [16, 2],
  [16, 8],
  [8, 16],
];

function genConvBase(seed: number, difficulty: Difficulty): Exercise {
  const r = mkRng(seed, difficulty);
  const pairs = difficulty === 1 ? PAIRS_1 : difficulty === 2 ? PAIRS_2 : PAIRS_3;
  const maxV = difficulty === 1 ? 255 : difficulty === 2 ? 4095 : 65535;
  const minV = difficulty === 1 ? 5 : difficulty === 2 ? 16 : 256;
  const used = new Set<number>();
  const fields: ExercisePart['fields'] = [];
  const items: { field: string; value: number }[] = [];
  const expected: Answers = {};
  const solution: Step[] = [];
  const lines: string[] = [];
  for (let i = 0; i < 3; i++) {
    const [from, to] = r.pick(pairs);
    let v = r.int(minV, maxV);
    while (used.has(v)) v = r.int(minV, maxV);
    used.add(v);
    const src = toBase(v, from);
    const id = `c${i + 1}`;
    const conv = convertBase(src, from, to);
    lines.push(`${i + 1}. \`${src}\`${SUB[from]} → base ${to} (${BASE_NAME[to]})`);
    fields.push({
      id,
      kind: 'integer',
      base: to as 2 | 8 | 10 | 16,
      label: `${i + 1}) in base ${to}`,
    });
    items.push({ field: id, value: v });
    expected[id] = conv.result;
    solution.push(header(`Conversione ${i + 1}: ${src}${SUB[from]} → base ${to}`, conv.result));
    solution.push(...conv.steps);
  }
  const part: ExercisePart = {
    id: 'a',
    rubricPart: 'conversione',
    prompt: lines.join('\n'),
    fields,
    grading: 'auto',
    check: { kind: 'convert', items },
    solution,
    expected,
    topics: ['num.base.convert'],
  };
  return {
    id: generatedId('conv-base', difficulty, seed),
    examType: null,
    rubricId: 'CONV',
    topics: ['num.base.convert'],
    difficulty,
    points: 2,
    title: 'Conversioni tra basi',
    statement: 'Esegui le seguenti conversioni di numeri naturali tra basi di numerazione.',
    parts: [part],
  };
}

// ------------------------------------------------------------------------ ca2

const YES_NO = [
  { value: 'yes', label: 'Sì' },
  { value: 'no', label: 'No' },
];

function genCa2(seed: number, difficulty: Difficulty): Exercise {
  const r = mkRng(seed, difficulty);
  const n = difficulty === 1 ? r.int(5, 6) : difficulty === 2 ? r.int(6, 7) : r.int(7, 8);
  const { min, max } = range(n, 'twosComplement');
  const bitsOf = (v: number) => {
    const t = toBits(v, n, 'twosComplement');
    if (!t.ok) throw new Error(t.error);
    return t.value;
  };
  let xv = r.int(min, max);
  if (xv === 0) xv = 1;
  const x = bitsOf(xv);
  const pOut = difficulty === 1 ? 0 : difficulty === 2 ? 0.15 : 0.4;
  const pOvf = difficulty === 1 ? 0.3 : difficulty === 2 ? 0.45 : 0.75;
  const yOut = r.chance(pOut);
  const wantOvf = r.chance(pOvf);
  const run = (op: 'add' | 'sub', b: string) =>
    op === 'add' ? addBits(x, b, 'twosComplement') : subBits(x, b, 'twosComplement');
  const anyOvf = (b: string) => run('add', b).overflow || run('sub', b).overflow;

  // Operand b of the operations: Y if representable, otherwise an extra operand Z.
  let bv = r.int(min, max);
  for (let i = 0; i < 300; i++) {
    if (bv !== 0 && anyOvf(bitsOf(bv)) === wantOvf) break;
    bv = r.int(min, max);
  }
  let yVal = bv;
  if (yOut) {
    const k = r.int(1, Math.max(1, 2 ** (n - 2)));
    yVal = r.chance(0.5) ? max + k : min - k;
  }
  const b = bitsOf(bv);
  const bName = yOut ? 'Z' : 'Y';
  const yText = String(yVal).replace('-', '−');
  const add = run('add', b);
  const sub = run('sub', b);

  const unsignedV = fromBits(x, 'unsigned');
  const signedV = fromBits(x, 'twosComplement');
  const partA: ExercisePart = {
    id: 'a',
    rubricPart: 'interpretazione',
    prompt: `Interpreta \`X = ${x}\` (${n} bit) come numero senza segno e come numero in complemento a 2.`,
    fields: [
      { id: 'U', kind: 'integer', base: 10, label: 'X senza segno' },
      { id: 'S', kind: 'integer', base: 10, label: 'X in Ca2' },
    ],
    grading: 'auto',
    check: { kind: 'ca2Interpret', bits: x, unsigned: 'U', signed: 'S' },
    stepsRequired: true,
    solution: [
      header('Senza segno', String(unsignedV)),
      header(`In Ca2 (il bit più significativo pesa −2^${n - 1})`, String(signedV)),
    ],
    expected: { U: String(unsignedV), S: String(signedV) },
    topics: ['num.ca2.range'],
  };

  const repSteps: Step[] = [header(`Intervallo su ${n} bit`, `da ${min} a ${max}`)];
  const repExpected: Answers = {};
  if (yOut) {
    repSteps.push(header(`${yText} è fuori intervallo`, 'non rappresentabile'));
    repExpected.Yo = 'yes';
  } else {
    if (yVal < 0 && -yVal !== 2 ** (n - 1)) {
      const pos = bitsOf(-yVal);
      repSteps.push(header(`Modulo ${-yVal} su ${n} bit`, pos));
      repSteps.push(...twosComplementNegate(pos).steps);
    }
    repSteps.push(header(`${yText} in Ca2 su ${n} bit`, b));
    repExpected.Yb = b;
    repExpected.Yo = 'no';
  }
  const partB: ExercisePart = {
    id: 'b',
    rubricPart: 'rappresentazione',
    prompt: `Rappresenta \`Y = ${yText}\` in complemento a 2 su ${n} bit. Se non è rappresentabile, indicalo.`,
    fields: [
      { id: 'Yb', kind: 'bits', bits: n, label: `Y su ${n} bit` },
      { id: 'Yo', kind: 'choice', label: 'Y non rappresentabile?', options: YES_NO },
    ],
    grading: 'auto',
    check: { kind: 'ca2Represent', value: yVal, n, field: 'Yb', outOfRange: 'Yo' },
    stepsRequired: true,
    solution: repSteps,
    expected: repExpected,
    topics: ['num.ca2.range', 'num.ca2.neg'],
  };

  const partC: ExercisePart = {
    id: 'c',
    rubricPart: 'operazioni',
    prompt: yOut
      ? `Poiché Y non è rappresentabile, usa \`Z = ${b}\` (${n} bit, Ca2). Calcola \`X + Z\` e \`X − Z\` su ${n} bit in complemento a 2.`
      : `Calcola \`X + Y\` e \`X − Y\` su ${n} bit in complemento a 2 (usa la rappresentazione di Y trovata sopra).`,
    fields: [
      { id: 'Rs', kind: 'bits', bits: n, label: `X + ${bName}` },
      { id: 'Rd', kind: 'bits', bits: n, label: `X − ${bName}` },
    ],
    grading: 'auto',
    check: {
      kind: 'ca2Operation',
      a: x,
      b,
      ...(yOut ? {} : { bFrom: 'Yb' }),
      items: [
        { op: 'add', field: 'Rs' },
        { op: 'sub', field: 'Rd' },
      ],
    },
    stepsRequired: true,
    solution: [
      header(`X + ${bName}`, add.bits),
      ...add.steps,
      header(`X − ${bName} (somma dell’opposto)`, sub.bits),
      ...sub.steps,
    ],
    expected: { Rs: add.bits, Rd: sub.bits },
    topics: ['num.ca2.add'],
  };

  const partD: ExercisePart = {
    id: 'd',
    rubricPart: 'overflow',
    prompt: `Nelle due operazioni \`X + ${bName}\` e \`X − ${bName}\` si verifica overflow?`,
    fields: [
      { id: 'Os', kind: 'choice', label: `Overflow in X + ${bName}?`, options: YES_NO },
      { id: 'Od', kind: 'choice', label: `Overflow in X − ${bName}?`, options: YES_NO },
    ],
    grading: 'auto',
    check: {
      kind: 'ca2Overflow',
      a: x,
      b,
      items: [
        { op: 'add', field: 'Os' },
        { op: 'sub', field: 'Od' },
      ],
    },
    solution: [
      header(
        'Overflow in Ca2: operandi concordi e risultato discorde (per la sottrazione si considera il segno del sottraendo cambiato)',
        `X + ${bName}: ${add.overflow ? 'overflow' : 'nessun overflow'}; X − ${bName}: ${sub.overflow ? 'overflow' : 'nessun overflow'}`,
      ),
    ],
    expected: { Os: add.overflow ? 'yes' : 'no', Od: sub.overflow ? 'yes' : 'no' },
    topics: ['num.ca2.overflow'],
  };

  return {
    id: generatedId('ca2', difficulty, seed),
    examType: 'E6',
    rubricId: 'E6-ca2',
    topics: ['num.ca2.range', 'num.ca2.neg', 'num.ca2.add', 'num.ca2.overflow'],
    difficulty,
    points: 4,
    title: 'Complemento a 2',
    statement: `Lavora con numeri interi in complemento a 2 su ${n} bit. Sia \`X = ${x}\` e sia Y = ${yText}.`,
    parts: [partA, partB, partC, partD],
  };
}

// ------------------------------------------------------------------------ ieee-half

const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));

/** Italian notation: decimal comma, true minus sign. */
const fmtDec = (v: number): string => String(v).replace('.', ',').replace('-', '−');

interface Val {
  v: number;
  text: string;
}

function genVal(r: Rng, difficulty: Difficulty): Val {
  if (difficulty === 1) {
    const v = r.int(4, 120) / 4;
    return { v, text: fmtDec(v) };
  }
  if (difficulty === 2) {
    if (r.chance(0.4)) {
      const den = r.pick([8, 16]);
      const n = r.int(1, den - 1);
      const g = gcd(n, den);
      return { v: n / den, text: `${n / g}/${den / g}` };
    }
    const v = r.int(16, 480) / 8;
    return { v, text: fmtDec(v) };
  }
  const v = r.int(100, 30000) / r.pick([10, 100]);
  return { v, text: fmtDec(v) };
}

function genIeeeHalf(seed: number, difficulty: Difficulty): Exercise {
  const r = mkRng(seed, difficulty);
  for (let attempt = 1; ; attempt++) {
    const a = genVal(r, difficulty);
    const b = genVal(r, difficulty);
    let sA = 1;
    let sB = 1;
    let op: 'add' | 'sub' = 'add';
    if (difficulty === 1) {
      sA = sB = r.chance(0.25) ? -1 : 1;
    } else if (difficulty === 2) {
      const kind = r.int(0, 2); // 0: add, opposite signs; 1: sub, same signs; 2: sub, opposite
      sA = r.chance(0.5) ? -1 : 1;
      sB = kind === 1 ? sA : -sA;
      op = kind === 0 ? 'add' : 'sub';
    } else {
      sA = r.chance(0.5) ? -1 : 1;
      sB = r.chance(0.5) ? -1 : 1;
      op = r.chance(0.5) ? 'add' : 'sub';
    }
    const A = sA * a.v;
    const B = sB * b.v;
    if (Math.abs(A) === Math.abs(B)) continue;
    const eA = encodeHalf(A);
    const eB = encodeHalf(B);
    const opr = (op === 'add' ? addHalf : subHalf)(eA.bits, eB.bits);
    const res = opr.result;
    if (res.class !== 'normal' || Math.abs(res.value) < 1 / 16) continue;
    const anyInexact = eA.inexact || eB.inexact || res.inexact;
    if (attempt < 500) {
      if (difficulty < 3 && anyInexact) continue;
      if (difficulty === 3 && !anyInexact) continue;
    }
    const tA = (sA < 0 ? '−' : '') + a.text;
    const tB = (sB < 0 ? '−' : '') + b.text;
    const sym = op === 'add' ? '+' : '−';

    const parts: ExercisePart[] = [
      {
        id: 'a',
        rubricPart: 'codifica',
        prompt:
          'Codifica A e B in IEEE 754 half precision (segno, esponente, mantissa, e in esadecimale).',
        fields: [
          { id: 'A', kind: 'ieee', label: 'A' },
          { id: 'B', kind: 'ieee', label: 'B' },
        ],
        grading: 'auto',
        check: {
          kind: 'halfEncode',
          items: [
            { value: A, field: 'A' },
            { value: B, field: 'B' },
          ],
        },
        stepsRequired: true,
        solution: [
          header('Codifica di A', eA.hex),
          ...eA.steps,
          header('Codifica di B', eB.hex),
          ...eB.steps,
        ],
        expected: { 'A.hex': eA.hex, 'B.hex': eB.hex },
        topics: ['num.ieee754.encode', 'num.ieee754.hex', 'num.fixed', 'num.ieee754.round'],
      },
    ];

    if (difficulty >= 2) {
      const k = difficulty === 2 ? 3 : 6;
      const bits = (r.int(0, 1) << 15) | (r.int(12, 19) << 10) | (r.int(1, 2 ** k - 1) << (10 - k));
      const dec = decodeHalf(bits);
      parts.push({
        id: 'b',
        rubricPart: 'decodifica',
        prompt: `Decodifica il numero IEEE 754 half precision \`${formatHex(bits)}\` e scrivi il valore decimale.`,
        fields: [{ id: 'V', kind: 'real', label: 'Valore' }],
        grading: 'auto',
        check: { kind: 'halfDecode', items: [{ bits, field: 'V' }] },
        stepsRequired: true,
        solution: dec.steps,
        expected: { V: fmtDec(dec.value) },
        topics: ['num.ieee754.decode', 'num.ieee754.hex'],
      });
    }

    parts.push({
      id: 'c',
      rubricPart: ['operazione', 'risultato'],
      prompt: `Calcola \`S = A ${sym} B\` in IEEE 754 half precision, partendo dalle codifiche di A e B. Scrivi S (arrotondata al più vicino, pari in caso di parità).`,
      fields: [{ id: 'S', kind: 'ieee', label: `S = A ${sym} B` }],
      grading: 'auto',
      check: {
        kind: 'halfOperation',
        items: [{ op, x: eA.bits, y: eB.bits, field: 'S', xFrom: 'A', yFrom: 'B' }],
      },
      stepsRequired: true,
      solution: opr.steps,
      expected: { 'S.hex': res.hex },
      topics: ['num.ieee754.add', 'num.ieee754.round'],
    });

    return {
      id: generatedId('ieee-half', difficulty, seed),
      examType: 'E5',
      rubricId: 'E5',
      topics: [
        'num.ieee754.format',
        'num.ieee754.encode',
        'num.ieee754.decode',
        'num.ieee754.add',
        'num.ieee754.round',
      ],
      difficulty,
      points: 4,
      title: 'IEEE 754 half precision',
      statement: `Si usa il formato IEEE 754 half precision (16 bit: 1 di segno, 5 di esponente con bias 15, 10 di mantissa). Siano A = ${tA} e B = ${tB}.`,
      parts,
    };
  }
}

export const NUMBER_GENERATORS: Generator[] = [
  {
    id: 'conv-base',
    label: 'Conversioni tra basi',
    examType: null,
    rubricId: 'CONV',
    topics: ['num.base.convert'],
    points: 2,
    generate: genConvBase,
  },
  {
    id: 'ca2',
    label: 'Complemento a 2: interpretazione, somma e overflow',
    examType: 'E6',
    rubricId: 'E6-ca2',
    topics: ['num.ca2.range', 'num.ca2.neg', 'num.ca2.add', 'num.ca2.overflow'],
    points: 4,
    generate: genCa2,
  },
  {
    id: 'ieee-half',
    label: 'Codifica e somma IEEE 754 half',
    examType: 'E5',
    rubricId: 'E5',
    topics: ['num.ieee754.encode', 'num.ieee754.decode', 'num.ieee754.add', 'num.ieee754.round'],
    points: 4,
    generate: genIeeeHalf,
  },
];
