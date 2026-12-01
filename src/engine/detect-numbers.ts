// Typical-error detectors for number exercises (E5 IEEE 754 half, E6 two's complement).
// Each detector compares the student's answer with the engine result and with "typical
// wrong" variants, and returns the rubric item ids (content/rubric.ts) that explain it.

import type { Detection, FoundError } from './grading';

export type { Detection };
import { addHalf, encodeHalf, encodeHalfWith, halfFromBits, subHalf } from './ieee754';
import { addBits, fromBits, onesComplement, range, subBits, toBits } from './numbers';
import type { BitString, RoundingMode } from './types';

const ok = (notes: string[] = [], errors: FoundError[] = []): Detection => ({
  correct: true,
  wrong: false,
  errors,
  notes,
});

// ---------------------------------------------------------------- IEEE 754 half

export interface FieldComparison {
  sign: boolean;
  exponent: boolean;
  mantissa: boolean;
  /** 1-based index (from the left) of the first wrong mantissa bit, if any. */
  firstWrongMantissaBit?: number;
}

/** Which fields of `answer` differ from `expected` (UAC-COR-5). */
export function compareHalfFields(expected: number, answer: number): FieldComparison {
  const sign = expected >> 15 === answer >> 15;
  const exponent = ((expected >> 10) & 0x1f) === ((answer >> 10) & 0x1f);
  const diff = (expected ^ answer) & 0x3ff;
  const result: FieldComparison = { sign, exponent, mantissa: diff === 0 };
  if (diff !== 0) result.firstWrongMantissaBit = 10 - Math.floor(Math.log2(diff));
  return result;
}

/** Italian sentence describing a field comparison. */
export function describeFields(c: FieldComparison): string {
  const part = (name: string, good: boolean) => `${name} ${good ? 'corretto' : 'errato'}`;
  const mantissa = c.mantissa
    ? 'mantissa corretta'
    : `mantissa errata dal bit ${c.firstWrongMantissaBit}`;
  return `${part('Segno', c.sign)}, ${part('esponente', c.exponent)}, ${mantissa}.`;
}

interface Variant {
  bits: number;
  errors: string[];
}

/** Picks the variant with the fewest errors whose bits match `answer`. */
function matchVariant(variants: Variant[], answer: number): Variant | undefined {
  return variants
    .filter((v) => v.bits === answer)
    .sort((a, b) => a.errors.length - b.errors.length)[0];
}

function encodeVariants(value: number): Variant[] {
  const out: Variant[] = [];
  for (const mode of ['nearestEven', 'truncate'] as RoundingMode[]) {
    for (const bias of [15, 14, 16, 127]) {
      for (const hidden of [false, true]) {
        const bits = encodeHalfWith(value, { mode, bias, hiddenBitInMantissa: hidden }).bits;
        const errors: string[] = [];
        if (mode === 'truncate') errors.push('e5.enc.round');
        if (bias !== 15) errors.push('e5.enc.bias');
        if (hidden) errors.push('e5.enc.hidden');
        out.push({ bits, errors });
        out.push({ bits: bits ^ 0x8000, errors: [...errors, 'e5.enc.sign'] });
      }
    }
  }
  return out;
}

export interface HalfAnswer {
  /** The 16 bits written as sign/exponent/mantissa fields. */
  bits?: number;
  /** The hexadecimal answer, as a 16-bit pattern. */
  hex?: number;
}

/**
 * Encoding decimal → IEEE half/hex (E5, part "codifica").
 * If both fields and hex are given, a hex inconsistent with the student's own fields costs
 * only 'e5.enc.hex'; a hex consistent with wrong fields is not penalised twice.
 */
export function detectHalfEncoding(value: number, answer: HalfAnswer): Detection {
  const expected = encodeHalf(value).bits;
  const fields = answer.bits ?? answer.hex;
  if (fields === undefined)
    return { correct: false, wrong: true, errors: [], notes: ['Nessuna risposta.'] };
  const errors: FoundError[] = [];
  const notes: string[] = [];
  if (answer.bits !== undefined && answer.hex !== undefined && answer.hex !== answer.bits) {
    errors.push({ itemId: 'e5.enc.hex', detail: 'L’esadecimale non corrisponde ai bit scritti.' });
  }
  if (fields === expected)
    return errors.length ? { correct: false, wrong: false, errors, notes } : ok();
  notes.push(describeFields(compareHalfFields(expected, fields)));
  const v = matchVariant(encodeVariants(value), fields);
  if (v) {
    for (const id of v.errors) errors.push({ itemId: id });
    return { correct: false, wrong: false, errors, notes };
  }
  const c = compareHalfFields(expected, fields);
  if (c.sign && c.exponent) {
    errors.push({
      itemId: 'e5.enc.fraction',
      detail: `Mantissa errata dal bit ${c.firstWrongMantissaBit}.`,
    });
    return { correct: false, wrong: false, errors, notes };
  }
  return { correct: false, wrong: true, errors, notes };
}

function decodeVariants(bits: number): { value: number; errors: string[] }[] {
  const s = bits >> 15 ? -1 : 1;
  const e = (bits >> 10) & 0x1f;
  const m = (bits & 0x3ff) / 1024;
  const out: { value: number; errors: string[] }[] = [];
  if (e === 0 || e === 31) return out;
  for (const bias of [15, 14, 16, 127]) {
    for (const hidden of [true, false]) {
      const errors: string[] = [];
      if (bias !== 15) errors.push('e5.dec.bias');
      if (!hidden) errors.push('e5.dec.hidden');
      out.push({ value: s * ((hidden ? 1 : 0) + m) * 2 ** (e - bias), errors });
    }
  }
  // Wrong grouping: exponent read on 4 or 6 bits, bias 15.
  const e4 = (bits >> 11) & 0xf;
  const m4 = (bits & 0x7ff) / 2048;
  out.push({ value: s * (1 + m4) * 2 ** (e4 - 15), errors: ['e5.dec.grouping'] });
  const e6 = (bits >> 9) & 0x3f;
  const m6 = (bits & 0x1ff) / 512;
  out.push({ value: s * (1 + m6) * 2 ** (e6 - 15), errors: ['e5.dec.grouping'] });
  return out;
}

const sameValue = (a: number, b: number) =>
  a === b || (Number.isFinite(a) && Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a)));

/** Decoding hex → decimal (E5, part "decodifica"). */
export function detectHalfDecoding(bits: number, answerValue: number): Detection {
  const expected = halfFromBits(bits).value;
  if (sameValue(expected, answerValue) || (Number.isNaN(expected) && Number.isNaN(answerValue))) {
    return ok();
  }
  const v = decodeVariants(bits)
    .filter((x) => sameValue(x.value, answerValue))
    .sort((a, b) => a.errors.length - b.errors.length)[0];
  if (v)
    return {
      correct: false,
      wrong: false,
      errors: v.errors.map((itemId) => ({ itemId })),
      notes: [],
    };
  return { correct: false, wrong: true, errors: [], notes: [`Il valore corretto è ${expected}.`] };
}

function opVariants(op: 'add' | 'sub', x: number, y: number): Variant[] {
  const run = op === 'add' ? addHalf : subHalf;
  const out: Variant[] = [{ bits: run(x, y, 'truncate').result.bits, errors: ['e5.res.round'] }];
  const hx = halfFromBits(x);
  const hy = halfFromBits(y);
  if (hx.class !== 'normal' || hy.class !== 'normal') return out;
  const ex = ((x >> 10) & 0x1f) - 15;
  const ey = ((y >> 10) & 0x1f) - 15;
  const mx = 1 + (x & 0x3ff) / 1024;
  const my = 1 + (y & 0x3ff) / 1024;
  const sx = x >> 15 ? -1 : 1;
  const sy = (y >> 15 ? -1 : 1) * (op === 'sub' ? -1 : 1);
  const enc = (v: number, errors: string[]) => out.push({ bits: encodeHalf(v).bits, errors });
  const E = Math.max(ex, ey);
  if (ex !== ey) {
    // Exponents not aligned: mantissas added as if both had the larger exponent.
    enc((sx * mx + sy * my) * 2 ** E, ['e5.op.align']);
    // Hidden bit of the shifted operand ignored during alignment.
    if (ex > ey) enc(sx * mx * 2 ** ex + sy * (my - 1) * 2 ** ey, ['e5.op.hidden']);
    else enc(sx * (mx - 1) * 2 ** ex + sy * my * 2 ** ey, ['e5.op.hidden']);
  }
  if (sx !== sy) {
    // Magnitudes added instead of subtracted; sign of the larger operand.
    const big = Math.abs(hx.value) >= Math.abs(hy.value) ? sx : sy;
    enc(big * (Math.abs(hx.value) + Math.abs(hy.value)), ['e5.op.sign']);
  }
  return out;
}

export interface HalfOpInput {
  op: 'add' | 'sub';
  /** Correct operand patterns. */
  x: number;
  y: number;
  /** Operands as the student encoded them in earlier parts (for propagated errors). */
  studentX?: number;
  studentY?: number;
}

/** Sum/difference of two half values (E5, parts "operazione" + "risultato"). */
export function detectHalfOperation(input: HalfOpInput, answer: number): Detection {
  const run = input.op === 'add' ? addHalf : subHalf;
  const expected = run(input.x, input.y).result;
  if (answer === expected.bits) return ok();
  const notes = [describeFields(compareHalfFields(expected.bits, answer))];
  const sx = input.studentX ?? input.x;
  const sy = input.studentY ?? input.y;
  const usesStudent = sx !== input.x || sy !== input.y;
  if (usesStudent && answer === run(sx, sy).result.bits) {
    return ok(['Risultato coerente con gli operandi scritti in precedenza (errore già contato).']);
  }
  if (expected.class === 'infinity' && halfFromBits(answer).class !== 'infinity') {
    return { correct: false, wrong: false, errors: [{ itemId: 'e5.op.overflow' }], notes };
  }
  for (const [ox, oy, propagated] of [
    [input.x, input.y, false],
    ...(usesStudent ? [[sx, sy, true] as const] : []),
  ] as const) {
    const v = matchVariant(opVariants(input.op, ox, oy), answer);
    if (v) {
      if (propagated) notes.push('Calcolato a partire dagli operandi scritti in precedenza.');
      return {
        correct: false,
        wrong: false,
        errors: v.errors.map((itemId) => ({ itemId })),
        notes,
      };
    }
  }
  return { correct: false, wrong: true, errors: [], notes };
}

// ---------------------------------------------------------------- two's complement (E6-ca2)

/** Interpretation of a bit string as unsigned and two's complement. */
export function detectTwosInterpretation(
  bits: BitString,
  answer: { unsigned?: number; signed?: number },
): Detection {
  const errors: FoundError[] = [];
  let wrong = false;
  if (answer.unsigned !== undefined && answer.unsigned !== fromBits(bits, 'unsigned')) wrong = true;
  if (answer.signed !== undefined) {
    const expected = fromBits(bits, 'twosComplement');
    if (answer.signed !== expected) {
      const n = bits.length;
      const rest = bits.length > 1 ? parseInt(bits.slice(1), 2) : 0;
      const msbVariants = [
        fromBits(bits, 'signMagnitude'),
        fromBits(bits, 'onesComplement'),
        bits[0] === '1' ? -(2 ** n) + rest : rest,
        bits[0] === '1' ? -(2 ** (n - 2)) + rest : rest,
      ];
      if (answer.signed === fromBits(bits, 'unsigned')) errors.push({ itemId: 'ca2.int.sign' });
      else if (msbVariants.includes(answer.signed)) errors.push({ itemId: 'ca2.int.msb' });
      else wrong = true;
    }
  }
  return { correct: !wrong && errors.length === 0, wrong, errors, notes: [] };
}

/**
 * Two's complement representation of `value` on `n` bits. `answer` is the bit string, or
 * 'outOfRange' if the student declared it not representable.
 */
export function detectTwosRepresentation(
  value: number,
  n: number,
  answer: BitString | 'outOfRange',
): Detection {
  const r = toBits(value, n, 'twosComplement');
  if (!r.ok) {
    if (answer === 'outOfRange') return ok();
    const { min, max } = range(n, 'twosComplement');
    return {
      correct: false,
      wrong: false,
      errors: [{ itemId: 'ca2.rep.range' }],
      notes: [`${value} non è rappresentabile su ${n} bit (intervallo ${min}…${max}).`],
    };
  }
  if (answer === r.value) return ok();
  if (answer === 'outOfRange' || answer.length !== n) {
    return { correct: false, wrong: false, errors: [{ itemId: 'ca2.rep.range' }], notes: [] };
  }
  if (value < 0) {
    const pos = toBits(-value, n, 'unsigned');
    if (pos.ok && answer === onesComplement(pos.value)) {
      return { correct: false, wrong: false, errors: [{ itemId: 'ca2.rep.noplus1' }], notes: [] };
    }
  }
  return {
    correct: false,
    wrong: true,
    errors: [],
    notes: [`La rappresentazione corretta è ${r.value}.`],
  };
}

/**
 * Sum or difference on n bits in two's complement. `studentB` = the student's own
 * representation of the second operand (propagated error).
 */
export function detectTwosOperation(
  op: 'add' | 'sub',
  a: BitString,
  b: BitString,
  answer: BitString,
  studentB?: BitString,
): Detection {
  const run = (bb: BitString) =>
    (op === 'add' ? addBits(a, bb, 'twosComplement') : subBits(a, bb, 'twosComplement')).bits;
  const expected = run(b);
  if (answer === expected) return ok();
  if (studentB && studentB !== b && studentB.length === b.length && answer === run(studentB)) {
    return ok(['Risultato coerente con l’operando scritto in precedenza (errore già contato).']);
  }
  if (answer.length !== expected.length)
    return { correct: false, wrong: true, errors: [], notes: [] };
  if (op === 'sub' && answer === addBits(a, onesComplement(b), 'twosComplement').bits) {
    return {
      correct: false,
      wrong: false,
      errors: [{ itemId: 'ca2.op.sub' }],
      notes: ['Opposto del sottraendo calcolato senza il +1.'],
    };
  }
  let diff = 0;
  for (let i = 0; i < answer.length; i++) if (answer[i] !== expected[i]) diff++;
  if (diff <= 2) {
    return {
      correct: false,
      wrong: false,
      errors: [{ itemId: 'ca2.op.carry', count: diff }],
      notes: [],
    };
  }
  return {
    correct: false,
    wrong: true,
    errors: [],
    notes: [`Il risultato corretto è ${expected}.`],
  };
}

/** Overflow flag of a two's complement sum/difference. */
export function detectTwosOverflow(
  op: 'add' | 'sub',
  a: BitString,
  b: BitString,
  answer: boolean,
): Detection {
  const r = op === 'add' ? addBits(a, b, 'twosComplement') : subBits(a, b, 'twosComplement');
  if (answer === r.overflow) return ok();
  const byCarry = answer === (r.carryOut === 1);
  return {
    correct: false,
    wrong: false,
    errors: [{ itemId: 'ca2.ovf.missed' }],
    notes: [
      byCarry
        ? 'L’overflow in Ca2 si rileva dai segni (operandi concordi, risultato discorde), non dal riporto uscente.'
        : `Overflow: ${r.overflow ? 'sì' : 'no'}.`,
    ],
  };
}
