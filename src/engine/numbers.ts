// Number-system engine: base conversion, fixed-width integer encodings, fixed point.
// Pure TypeScript, deterministic, no UI/DOM dependencies.
import type { BitString, FixedAddResult, IntEncoding, ParseResult, Step } from './types';

const DIGITS = '0123456789ABCDEF';

type AddEncoding = 'unsigned' | 'onesComplement' | 'twosComplement';

function validBase(base: number): boolean {
  return Number.isInteger(base) && base >= 2 && base <= 16;
}

/** Parse an unsigned digit string in the given base (2..16, case-insensitive). */
export function parseInBase(digits: string, base: number): ParseResult<number> {
  if (!validBase(base)) return { ok: false, error: 'La base deve essere un intero tra 2 e 16.' };
  const s = digits.trim();
  if (s === '') return { ok: false, error: 'Inserisci almeno una cifra.' };
  let value = 0;
  for (let i = 0; i < s.length; i++) {
    const d = DIGITS.indexOf((s[i] ?? '').toUpperCase());
    if (d < 0 || d >= base) {
      return { ok: false, error: `La cifra "${s[i]}" non è valida in base ${base}.`, position: i };
    }
    value = value * base + d;
    if (!Number.isSafeInteger(value)) return { ok: false, error: 'Il numero è troppo grande.' };
  }
  return { ok: true, value };
}

/** Convert an integer to its digit string in the given base (uppercase digits). */
export function toBase(n: number, base: number): string {
  if (!validBase(base)) throw new RangeError('base must be in 2..16');
  if (!Number.isSafeInteger(n)) throw new RangeError('n must be a safe integer');
  if (n < 0) return '-' + toBase(-n, base);
  if (n === 0) return '0';
  let out = '';
  let q = n;
  while (q > 0) {
    out = DIGITS[q % base] + out;
    q = Math.floor(q / base);
  }
  return out;
}

/** Base conversion through base 10, with weighted expansion and successive divisions. */
export function convertBase(
  digits: string,
  from: number,
  to: number,
): { result: string; decimal: number; steps: Step[] } {
  const p = parseInBase(digits, from);
  if (!p.ok) throw new Error(p.error);
  if (!validBase(to)) throw new Error('La base di arrivo deve essere un intero tra 2 e 16.');
  const s = digits.trim().toUpperCase();
  const steps: Step[] = [];
  const n = s.length;
  const terms = [...s].map((c, i) => `${DIGITS.indexOf(c)}×${from}^${n - 1 - i}`);
  const decimal = p.value;
  steps.push({
    label: `Sviluppo per pesi (base ${from} → base 10)`,
    value: `${terms.join(' + ')} = ${decimal}`,
  });
  let q = decimal;
  const rem: string[] = [];
  if (q === 0) rem.push('0');
  while (q > 0) {
    const r = q % to;
    const nq = Math.floor(q / to);
    steps.push({ label: `Divisione ${q} ÷ ${to}`, value: `quoziente ${nq}, resto ${DIGITS[r]}` });
    rem.push(DIGITS.charAt(r));
    q = nq;
  }
  const result = rem.reverse().join('');
  steps.push({ label: `Resti letti dal basso (base ${to})`, value: result });
  return { result, decimal, steps };
}

/** Representable range of an integer encoding on `bits` bits. */
export function range(bits: number, enc: IntEncoding): { min: number; max: number } {
  if (!Number.isInteger(bits) || bits < 1 || bits > 52) {
    throw new RangeError('bits must be an integer in 1..52');
  }
  const full = 2 ** bits;
  const half = 2 ** (bits - 1);
  switch (enc) {
    case 'unsigned':
      return { min: 0, max: full - 1 };
    case 'twosComplement':
      return { min: -half, max: half - 1 };
    default:
      return { min: -(half - 1), max: half - 1 };
  }
}

function pad(s: string, bits: number): string {
  return s.padStart(bits, '0');
}

function invert(bits: BitString): BitString {
  return [...bits].map((c) => (c === '1' ? '0' : '1')).join('');
}

/** Encode an integer on a fixed number of bits. */
export function toBits(value: number, bits: number, enc: IntEncoding): ParseResult<BitString> {
  if (!Number.isInteger(value)) return { ok: false, error: 'Il valore deve essere un intero.' };
  if (!Number.isInteger(bits) || bits < 1 || bits > 52) {
    return { ok: false, error: 'Il numero di bit deve essere tra 1 e 52.' };
  }
  const { min, max } = range(bits, enc);
  if (value < min || value > max) {
    return {
      ok: false,
      error: `Valore fuori intervallo: con ${bits} bit si rappresentano i valori da ${min} a ${max}.`,
    };
  }
  const mag = toBase(Math.abs(value), 2);
  let out: string;
  switch (enc) {
    case 'unsigned':
      out = pad(mag, bits);
      break;
    case 'signMagnitude':
      out = (value < 0 ? '1' : '0') + pad(mag, bits - 1);
      break;
    case 'onesComplement':
      out = value < 0 ? invert(pad(mag, bits)) : pad(mag, bits);
      break;
    default:
      out = pad(toBase(value < 0 ? 2 ** bits + value : value, 2), bits);
  }
  return { ok: true, value: out };
}

/** Decode a bit string in the given encoding. */
export function fromBits(bits: BitString, enc: IntEncoding): number {
  if (!/^[01]+$/.test(bits)) throw new Error('bits must be a non-empty 0/1 string');
  const n = bits.length;
  const raw = parseInt(bits, 2);
  switch (enc) {
    case 'unsigned':
      return raw;
    case 'twosComplement':
      return bits[0] === '1' ? raw - 2 ** n : raw;
    case 'onesComplement':
      return bits[0] === '1' ? 0 - parseInt(invert(bits), 2) : raw;
    default:
      return bits[0] === '1' ? 0 - parseInt(bits.slice(1) || '0', 2) : raw;
  }
}

/** Bitwise inversion (one's complement). */
export function onesComplement(bits: BitString): BitString {
  return invert(bits);
}

interface RawAdd {
  bits: BitString;
  carryOut: 0 | 1;
  /** Carry INTO each column, MSB first. */
  carries: string;
}

function rawAdd(a: BitString, b: BitString, cin: 0 | 1): RawAdd {
  const n = a.length;
  const res: string[] = new Array<string>(n);
  const car: string[] = new Array<string>(n);
  let c: number = cin;
  for (let i = n - 1; i >= 0; i--) {
    car[i] = String(c);
    const s = Number(a[i]) + Number(b[i]) + c;
    res[i] = String(s & 1);
    c = s >> 1;
  }
  return { bits: res.join(''), carryOut: c as 0 | 1, carries: car.join('') };
}

export interface RippleAdd {
  sum: BitString;
  /** Carry OUT of each full adder, MSB first: c_n … c_1. */
  carriesOut: string;
  /** Carry INTO each full adder, MSB first: c_(n-1) … c_0 (c_0 = cin). */
  carriesIn: string;
  carryOut: 0 | 1;
  /** Two's complement overflow: c_n XOR c_(n-1). */
  overflow: boolean;
}

/**
 * Ripple-carry adder of n full adders: a + b + cin, with the carry of every stage. For
 * a − b pass `invert(b)` and cin = 1 (see `invertBits`).
 */
export function rippleCarryAdd(a: BitString, b: BitString, cin: 0 | 1): RippleAdd {
  checkOperands(a, b);
  const r = rawAdd(a, b, cin);
  const carriesOut = String(r.carryOut) + r.carries.slice(0, -1);
  return {
    sum: r.bits,
    carriesOut,
    carriesIn: r.carries,
    carryOut: r.carryOut,
    overflow: carriesOut.length > 1 && carriesOut[0] !== carriesOut[1],
  };
}

/** Bitwise NOT. */
export function invertBits(bits: BitString): BitString {
  return invert(bits);
}

/** Two's complement negation: invert then add 1 (modulo 2^n). */
export function twosComplementNegate(bits: BitString): { bits: BitString; steps: Step[] } {
  const inv = invert(bits);
  const sum = rawAdd(inv, pad('1', bits.length), 0);
  return {
    bits: sum.bits,
    steps: [
      { label: 'Inversione dei bit', value: inv },
      { label: 'Somma di 1', value: sum.bits },
    ],
  };
}

function checkOperands(a: BitString, b: BitString): void {
  if (!/^[01]+$/.test(a) || !/^[01]+$/.test(b) || a.length !== b.length) {
    throw new Error('operands must be 0/1 strings of the same length');
  }
}

/** Fixed-width addition in unsigned, one's or two's complement. */
export function addBits(a: BitString, b: BitString, enc: AddEncoding): FixedAddResult {
  checkOperands(a, b);
  const r = rawAdd(a, b, 0);
  const steps: Step[] = [
    { label: 'Primo operando', value: a },
    { label: 'Secondo operando', value: b },
    { label: 'Riporti (entranti in ogni colonna)', value: r.carries },
    { label: 'Somma', value: r.bits, note: `Riporto uscente: ${r.carryOut}` },
  ];
  let bits = r.bits;
  if (enc === 'onesComplement' && r.carryOut === 1) {
    const e = rawAdd(bits, pad('1', bits.length), 0);
    steps.push({
      label: 'Riporto di ritorno (end-around carry)',
      value: e.bits,
      note: `${bits} + 1`,
    });
    bits = e.bits;
  }
  const overflow = enc === 'unsigned' ? r.carryOut === 1 : a[0] === b[0] && bits[0] !== a[0];
  steps.push({
    label: 'Verifica overflow',
    value: overflow ? 'overflow' : 'nessun overflow',
    note:
      enc === 'unsigned'
        ? "Senza segno: overflow se c'è riporto uscente."
        : 'Overflow se i due operandi hanno lo stesso segno e il risultato ha segno opposto.',
  });
  return { bits, carryOut: r.carryOut, overflow, value: fromBits(bits, enc), steps };
}

/** Fixed-width subtraction a − b. */
export function subBits(a: BitString, b: BitString, enc: AddEncoding): FixedAddResult {
  checkOperands(a, b);
  if (enc === 'unsigned') {
    // a + ~b + 1; carry out 0 means a borrow occurred.
    const inv = invert(b);
    const r = rawAdd(a, inv, 1);
    const borrow = r.carryOut === 0;
    return {
      bits: r.bits,
      carryOut: r.carryOut,
      overflow: borrow,
      value: fromBits(r.bits, 'unsigned'),
      steps: [
        { label: 'Primo operando', value: a },
        { label: 'Sottraendo invertito', value: inv, note: 'Si calcola a + ~b + 1' },
        {
          label: 'Riporti (entranti in ogni colonna)',
          value: r.carries,
          note: 'Riporto iniziale 1',
        },
        { label: 'Differenza', value: r.bits, note: `Riporto uscente: ${r.carryOut}` },
        {
          label: 'Verifica prestito',
          value: borrow ? 'overflow (prestito)' : 'nessun overflow',
          note: 'Senza segno: se a < b si genera un prestito, cioè riporto uscente 0.',
        },
      ],
    };
  }
  const isTwos = enc === 'twosComplement';
  const neg = isTwos ? twosComplementNegate(b) : { bits: invert(b), steps: [] as Step[] };
  const r = addBits(a, neg.bits, enc);
  // Overflow of a − b: operands of different sign and result sign differs from a.
  const overflow = a[0] !== b[0] && r.bits[0] !== a[0];
  return {
    ...r,
    overflow,
    steps: [
      {
        label: isTwos ? 'Sottraendo negato (Ca2)' : 'Sottraendo negato (Ca1)',
        value: neg.bits,
        note: isTwos ? `${b}: inversione dei bit + 1` : `${b}: inversione dei bit`,
      },
      ...r.steps.filter((s) => s.label !== 'Verifica overflow'),
      {
        label: 'Verifica overflow',
        value: overflow ? 'overflow' : 'nessun overflow',
        note: 'Nella sottrazione: overflow se a e b hanno segni diversi e il risultato ha segno diverso da a.',
      },
    ],
  };
}

/** Binary expansion of a fraction in [0,1) by successive multiplication by 2. */
export function fractionToBinary(
  frac: number,
  maxBits: number,
): { bits: string; exact: boolean; steps: Step[] } {
  if (!(frac >= 0 && frac < 1)) throw new RangeError('frac must be in [0, 1)');
  const steps: Step[] = [];
  let bits = '';
  let f = frac;
  while (f > 0 && bits.length < maxBits) {
    const m = f * 2;
    const bit = m >= 1 ? 1 : 0;
    steps.push({ label: `${f} × 2`, value: `${m}`, note: `bit ${bit}` });
    bits += bit;
    f = m - bit;
  }
  return { bits: bits === '' ? '0' : bits, exact: f === 0, steps };
}

/** Unsigned fixed-point "int.frac" form with truncation of the fraction. */
export function toFixedPoint(
  value: number,
  intBits: number,
  fracBits: number,
): ParseResult<string> {
  if (!Number.isFinite(value) || value < 0) {
    return { ok: false, error: 'Il valore deve essere un numero non negativo.' };
  }
  const ip = Math.floor(value);
  if (ip >= 2 ** intBits) {
    return {
      ok: false,
      error: `Valore fuori intervallo: con ${intBits} bit per la parte intera il massimo intero è ${2 ** intBits - 1}.`,
    };
  }
  const intStr = intBits > 0 ? pad(toBase(ip, 2), intBits) : '';
  if (fracBits <= 0) return { ok: true, value: intStr };
  const fb = fractionToBinary(value - ip, fracBits).bits;
  return { ok: true, value: `${intStr}.${fb.padEnd(fracBits, '0')}` };
}

/** Value of a fixed-point string such as "101.011". */
export function fromFixedPoint(s: string): number {
  const m = /^([01]*)(?:\.([01]*))?$/.exec(s.trim());
  if (!m || ((m[1] ?? '') === '' && (m[2] ?? '') === ''))
    throw new Error('invalid fixed-point string');
  let v = (m[1] ?? '') === '' ? 0 : parseInt(m[1] ?? '', 2);
  const f = m[2] ?? '';
  for (let i = 0; i < f.length; i++) if (f[i] === '1') v += 2 ** -(i + 1);
  return v;
}
