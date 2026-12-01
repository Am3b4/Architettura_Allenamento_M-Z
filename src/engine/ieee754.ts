// IEEE 754 half precision (1 sign + 5 exponent + 10 mantissa bits, bias 15).
// Pure TypeScript, deterministic, no UI/DOM dependencies.
import { fractionToBinary, toBase } from './numbers';
import type {
  HalfClass,
  HalfEncoding,
  HalfFields,
  HalfOperation,
  HalfValue,
  ParseResult,
  RoundingMode,
  Step,
} from './types';

const BIAS = 15;
const NAN_BITS = 0x7e00;
const INF_BITS = 0x7c00;

/** Options for `encodeHalfWith`: rounding plus simulated typical student errors. */
export interface EncodeHalfOptions {
  mode?: RoundingMode;
  /** Exponent bias to use instead of 15 (simulated error). */
  bias?: number;
  /** Write the hidden bit into the mantissa, shifting the other bits right (simulated error). */
  hiddenBitInMantissa?: boolean;
}

function bin(n: number, len: number): string {
  return n.toString(2).padStart(len, '0');
}

/** Format a 16-bit pattern as '0x4EC0'. */
export function formatHex(bits: number): string {
  return '0x' + (bits & 0xffff).toString(16).toUpperCase().padStart(4, '0');
}

export interface HalfRoundingDetail {
  rneBits: number;
  truncBits: number;
  guard: 0 | 1;
  round: 0 | 1;
  sticky: 0 | 1;
  exact: boolean;
  differs: boolean;
}

/** Compares RNE vs truncation and exposes Guard/Round/Sticky bits for `x`. */
export function halfRoundingDetail(x: number): HalfRoundingDetail {
  if (Number.isNaN(x) || x === 0 || !Number.isFinite(x)) {
    const bits = encodeHalf(x, 'nearestEven').bits;
    return {
      rneBits: bits,
      truncBits: bits,
      guard: 0,
      round: 0,
      sticky: 0,
      exact: true,
      differs: false,
    };
  }
  const signBit = x < 0 ? 0x8000 : 0;
  const ax = Math.abs(x);
  let e = Math.floor(Math.log2(ax));
  while (2 ** e > ax) e--;
  while (2 ** (e + 1) <= ax) e++;
  const subnormal = e < -14;
  const qe = subnormal ? -24 : e - 10;
  const m = ax * 2 ** -qe;
  const r = m - Math.floor(m);
  const guard: 0 | 1 = r >= 0.5 ? 1 : 0;
  const rem1 = r - (guard ? 0.5 : 0);
  const round: 0 | 1 = rem1 >= 0.25 ? 1 : 0;
  const sticky: 0 | 1 = rem1 - (round ? 0.25 : 0) > 0 ? 1 : 0;
  const rne = roundMagnitude(ax, 'nearestEven');
  const tr = roundMagnitude(ax, 'truncate');
  const rneBits = signBit | rne.pattern;
  const truncBits = signBit | tr.pattern;
  return {
    rneBits,
    truncBits,
    guard,
    round,
    sticky,
    exact: r === 0 && !rne.overflow && !tr.overflow,
    differs: rneBits !== truncBits,
  };
}

function fieldsOf(bits: number): HalfFields {
  return {
    sign: ((bits >> 15) & 1) as 0 | 1,
    exponent: bin((bits >> 10) & 0x1f, 5),
    mantissa: bin(bits & 0x3ff, 10),
  };
}

/** Interpret a 16-bit pattern (no steps). */
export function halfFromBits(bits: number): HalfValue {
  if (!Number.isInteger(bits) || bits < 0 || bits > 0xffff) {
    throw new RangeError('bits must be an integer in 0..0xFFFF');
  }
  const sign = (bits >> 15) & 1;
  const ef = (bits >> 10) & 0x1f;
  const man = bits & 0x3ff;
  const sg = sign ? -1 : 1;
  let cls: HalfClass;
  let value: number;
  if (ef === 31) {
    cls = man === 0 ? 'infinity' : 'nan';
    value = man === 0 ? sg * Infinity : NaN;
  } else if (ef === 0) {
    cls = man === 0 ? 'zero' : 'subnormal';
    value = sg * man * 2 ** -24;
  } else {
    cls = 'normal';
    value = sg * (1024 + man) * 2 ** (ef - BIAS - 10);
  }
  return { bits, hex: formatHex(bits), fields: fieldsOf(bits), value, class: cls };
}

/** Decode a 16-bit pattern with the explanation steps. */
export function decodeHalf(bits: number): HalfValue & { steps: Step[] } {
  const v = halfFromBits(bits);
  const { sign, exponent, mantissa } = v.fields;
  const ef = parseInt(exponent, 2);
  const steps: Step[] = [
    { label: 'Bit in binario', value: bin(bits, 16), note: formatHex(bits) },
    {
      label: 'Raggruppamento segno | esponente | mantissa',
      value: `${sign} ${exponent} ${mantissa}`,
    },
    { label: 'Segno', value: sign ? '1 (negativo)' : '0 (positivo)' },
  ];
  switch (v.class) {
    case 'zero':
      steps.push({
        label: 'Caso speciale',
        value: sign ? '−0' : '+0',
        note: 'Esponente e mantissa tutti 0.',
      });
      break;
    case 'infinity':
      steps.push({
        label: 'Caso speciale',
        value: sign ? '−∞' : '+∞',
        note: 'Esponente tutto 1 e mantissa tutta 0.',
      });
      break;
    case 'nan':
      steps.push({
        label: 'Caso speciale',
        value: 'NaN',
        note: 'Esponente tutto 1 e mantissa diversa da 0.',
      });
      break;
    case 'subnormal':
      steps.push(
        {
          label: 'Esponente',
          value: `${exponent} → denormalizzato, esponente effettivo −14`,
          note: 'Esponente 00000: il bit nascosto vale 0.',
        },
        { label: 'Mantissa con bit nascosto', value: `0.${mantissa}` },
        { label: 'Valore', value: `${fmt(v.value)}`, note: `${parseInt(mantissa, 2)} × 2^−24` },
      );
      break;
    default:
      steps.push(
        {
          label: 'Esponente',
          value: `${exponent} = ${ef}`,
          note: `${ef} − ${BIAS} = ${ef - BIAS}`,
        },
        { label: 'Mantissa con bit nascosto', value: `1.${mantissa}` },
        {
          label: 'Valore',
          value: fmt(v.value),
          note: `${sign ? '−' : '+'}1.${mantissa} × 2^${ef - BIAS}`,
        },
      );
  }
  return { ...v, steps };
}

function fmt(x: number): string {
  if (Number.isNaN(x)) return 'NaN';
  if (!Number.isFinite(x)) return x < 0 ? '−∞' : '+∞';
  return String(x).replace('-', '−');
}

/** Parse a half pattern: 0xC300, C300, c300h or 16 binary digits (spaces allowed). */
export function parseHalf(input: string): ParseResult<number> {
  const raw = input.trim();
  if (raw === '') return { ok: false, error: 'Inserisci un valore (esadecimale o 16 bit binari).' };
  const s = raw.replace(/[\s_]+/g, '');
  let m = /^0x([0-9a-f]+)$/i.exec(s) ?? /^([0-9a-f]+)h$/i.exec(s);
  if (m) {
    const h = m[1] ?? '';
    if (h.length > 4) return { ok: false, error: 'Servono al massimo 4 cifre esadecimali.' };
    return { ok: true, value: parseInt(h, 16) };
  }
  m = /^(?:0b)?([01]{16})$/i.exec(s);
  if (m) return { ok: true, value: parseInt(m[1] ?? '', 2) };
  if (/^[0-9a-f]{4}$/i.test(s)) return { ok: true, value: parseInt(s, 16) };
  if (/^[01]+$/.test(s)) {
    return { ok: false, error: `Servono esattamente 16 bit binari (ne hai scritti ${s.length}).` };
  }
  return {
    ok: false,
    error: 'Formato non riconosciuto: usa 0xC300, C300, c300h oppure 16 bit binari.',
  };
}

// ---------------------------------------------------------------- encoding

interface Rounded {
  /** Magnitude pattern (without sign), 0..0x7C00. */
  pattern: number;
  e: number;
  /** Unbiased exponent of |x| before rounding. */
  e0: number;
  subnormal: boolean;
  overflow: boolean;
  inexact: boolean;
  guard: 0 | 1;
  sticky: 0 | 1;
  /** Significand in units of the last place, after rounding (11 bits, 10 bits when subnormal). */
  sig: number;
  /** Truncated significand before rounding. */
  floorSig: number;
  roundedUp: boolean;
}

/** Round a finite positive double to the half grid (exact arithmetic on powers of two). */
function roundMagnitude(ax: number, mode: RoundingMode): Rounded {
  let e = Math.floor(Math.log2(ax));
  while (2 ** e > ax) e--;
  while (2 ** (e + 1) <= ax) e++;
  const subnormal = e < -14;
  const qe = subnormal ? -24 : e - 10;
  const m = ax * 2 ** -qe;
  const fl = Math.floor(m);
  const r = m - fl;
  const guard = r >= 0.5 ? 1 : 0;
  const sticky = r - (guard ? 0.5 : 0) > 0 ? 1 : 0;
  const up = mode === 'nearestEven' && (r > 0.5 || (r === 0.5 && fl % 2 === 1));
  let n = fl + (up ? 1 : 0);
  let ee = e;
  let pattern: number;
  let overflow = false;
  if (subnormal) {
    pattern = n;
  } else {
    if (n === 2048) {
      n = 1024;
      ee = e + 1;
    }
    if (ee + BIAS > 30) {
      overflow = true;
      pattern = INF_BITS;
    } else {
      pattern = ((ee + BIAS) << 10) | (n - 1024);
    }
  }
  return {
    pattern,
    e: ee,
    e0: e,
    subnormal,
    overflow,
    inexact: r > 0 || overflow,
    guard,
    sticky,
    sig: n,
    floorSig: fl,
    roundedUp: up,
  };
}

function special(bits: number, label: string, note: string): HalfEncoding {
  return {
    ...halfFromBits(bits),
    inexact: false,
    steps: [
      { label, value: bin(bits, 16), note },
      { label: 'Esadecimale', value: formatHex(bits) },
    ],
  };
}

/** Encode a number as half precision (round to nearest even by default). */
export function encodeHalf(value: number, mode: RoundingMode = 'nearestEven'): HalfEncoding {
  return encodeHalfWith(value, { mode });
}

/** Encode with optional simulated typical errors (wrong bias, hidden bit in the mantissa). */
export function encodeHalfWith(value: number, opts: EncodeHalfOptions = {}): HalfEncoding {
  const mode = opts.mode ?? 'nearestEven';
  const bias = opts.bias ?? BIAS;
  const hidden = opts.hiddenBitInMantissa ?? false;
  if (Number.isNaN(value))
    return special(NAN_BITS, 'Caso speciale: NaN', 'Esponente tutto 1, mantissa ≠ 0.');
  const neg = value < 0 || Object.is(value, -0);
  const signBit = neg ? 0x8000 : 0;
  const sign = neg ? 1 : 0;
  if (value === 0) {
    return special(
      signBit,
      neg ? 'Caso speciale: −0' : 'Caso speciale: +0',
      'Esponente e mantissa tutti 0.',
    );
  }
  if (!Number.isFinite(value)) {
    return special(
      signBit | INF_BITS,
      neg ? 'Caso speciale: −∞' : 'Caso speciale: +∞',
      'Esponente tutto 1, mantissa 0.',
    );
  }
  const ax = Math.abs(value);
  const R = roundMagnitude(ax, mode);
  const steps: Step[] = [
    { label: 'Segno', value: String(sign), note: neg ? 'Numero negativo.' : 'Numero positivo.' },
  ];

  // Binary expansion of |x|.
  const ip = Math.floor(ax);
  const fb = fractionToBinary(ax - ip, 30);
  const binAbs = `${toBase(ip, 2)}${fb.bits === '0' && fb.exact ? '' : '.' + fb.bits}${fb.exact ? '' : '…'}`;
  steps.push({
    label: '|x| in binario',
    value: binAbs,
    note: `Parte intera ${toBase(ip, 2)}, parte frazionaria ${fb.exact ? fb.bits : fb.bits + '…'}`,
  });

  let bits: number;
  if (R.subnormal) {
    steps.push({
      label: 'Numero denormalizzato',
      value: `|x| < 2^−14: esponente 00000, bit nascosto 0`,
      note: `Mantissa = |x| × 2^24 = ${R.floorSig} + resto`,
    });
  } else {
    const mant = ax / 2 ** R.e0;
    const mf = fractionToBinary(mant - 1, 30);
    steps.push({
      label: 'Forma normalizzata',
      value: `1.${mf.bits === '0' && mf.exact ? '0' : mf.bits}${mf.exact ? '' : '…'} × 2^${R.e0}`,
    });
    steps.push({
      label: 'Esponente con bias',
      value: bin((R.e + bias) & 0x1f, 5),
      note:
        R.e !== R.e0
          ? `${R.e0} + 1 (riporto dall'arrotondamento) + ${bias} = ${R.e + bias}`
          : `${R.e} + ${bias} = ${R.e + bias}`,
    });
    const first10 = R.floorSig - 1024;
    steps.push({
      label: 'Mantissa (10 bit) e bit di arrotondamento',
      value: `${bin(first10, 10)} | guardia ${R.guard} | sticky ${R.sticky}`,
    });
  }
  if (R.inexact) {
    const promoted = R.subnormal && R.pattern === 0x0400;
    steps.push({
      label: 'Arrotondamento',
      value: R.overflow
        ? 'overflow → ∞'
        : promoted
          ? 'arrotondato per eccesso al minimo normalizzato (2^−14)'
          : R.roundedUp
            ? "si arrotonda per eccesso (+1 sull'ultimo bit)"
            : 'si tronca',
      note:
        mode === 'nearestEven'
          ? 'Al più vicino, a metà strada al pari (ultimo bit 0).'
          : 'Troncamento: si scartano i bit in eccesso.',
    });
  } else {
    steps.push({
      label: 'Arrotondamento',
      value: 'non necessario',
      note: 'Il numero è esattamente rappresentabile.',
    });
  }

  bits = signBit | R.pattern;
  let simulated = false;
  if (!R.subnormal && !R.overflow && (bias !== BIAS || hidden)) {
    simulated = true;
    const ef = (R.e + bias) & 0x1f;
    const man = hidden ? (R.sig >> 1) & 0x3ff : R.sig - 1024;
    bits = signBit | (ef << 10) | man;
    steps.push({
      label: 'Errore simulato',
      value: [
        bias !== BIAS ? `bias ${bias} invece di 15` : '',
        hidden ? 'bit nascosto scritto nella mantissa' : '',
      ]
        .filter(Boolean)
        .join('; '),
    });
  }
  const f = fieldsOf(bits);
  steps.push({ label: 'Campi finali', value: `${f.sign} ${f.exponent} ${f.mantissa}` });
  steps.push({ label: 'Esadecimale', value: formatHex(bits) });
  const hv = halfFromBits(bits);
  return { ...hv, inexact: simulated ? true : R.inexact, steps };
}

// ---------------------------------------------------------------- addition / subtraction

interface Unpacked {
  sign: 0 | 1;
  /** Effective exponent field (subnormals use 1). */
  ef: number;
  /** Significand with hidden bit, 0..2047. */
  m: number;
}

function unpack(bits: number): Unpacked {
  const ef = (bits >> 10) & 0x1f;
  const man = bits & 0x3ff;
  return {
    sign: ((bits >> 15) & 1) as 0 | 1,
    ef: ef === 0 ? 1 : ef,
    m: ef === 0 ? man : 1024 + man,
  };
}

function checkPattern(b: number): void {
  if (!Number.isInteger(b) || b < 0 || b > 0xffff)
    throw new RangeError('operands must be 16-bit patterns');
}

function operation(op: 'add' | 'sub', x: number, y: number, mode: RoundingMode): HalfOperation {
  checkPattern(x);
  checkPattern(y);
  const hx = halfFromBits(x);
  const hy = halfFromBits(y);
  const yEff = op === 'sub' ? (hy.class === 'nan' ? y : y ^ 0x8000) : y;
  const steps: Step[] = [
    {
      label: 'Primo operando',
      value: `${hx.fields.sign} ${hx.fields.exponent} ${hx.fields.mantissa}`,
      note: `${hx.hex} = ${fmt(hx.value)}`,
    },
    {
      label: 'Secondo operando',
      value: `${hy.fields.sign} ${hy.fields.exponent} ${hy.fields.mantissa}`,
      note: `${hy.hex} = ${fmt(hy.value)}`,
    },
  ];
  if (op === 'sub') {
    steps.push({
      label: 'Sottrazione',
      value: 'x − y = x + (−y)',
      note: 'Si inverte il segno del secondo operando.',
    });
  }
  const hye = halfFromBits(yEff);

  // Special operands.
  if (
    hx.class === 'nan' ||
    hye.class === 'nan' ||
    (hx.class === 'infinity' && hye.class === 'infinity' && hx.fields.sign !== hye.fields.sign)
  ) {
    steps.push({ label: 'Caso speciale', value: 'NaN', note: 'Operando NaN oppure ∞ − ∞.' });
    return {
      op,
      x: hx,
      y: hy,
      result: finish(special(NAN_BITS, 'Risultato NaN', ''), steps),
      steps,
    };
  }
  if (hx.class === 'infinity' || hye.class === 'infinity') {
    const inf = hx.class === 'infinity' ? hx.bits : hye.bits;
    steps.push({ label: 'Caso speciale', value: 'risultato infinito', note: 'Un operando è ∞.' });
    return {
      op,
      x: hx,
      y: hy,
      result: finish(special(inf, 'Risultato infinito', ''), steps),
      steps,
    };
  }

  const a = unpack(x);
  const b = unpack(yEff);
  const [big, small] = a.ef >= b.ef ? [a, b] : [b, a];
  const d = big.ef - small.ef;
  steps.push({
    label: 'Confronto degli esponenti',
    value: `${big.ef - BIAS} e ${small.ef - BIAS}`,
    note: `Differenza d = ${d}: si sposta a destra di ${d} la mantissa dell'operando con esponente minore.`,
  });
  const bigStr = bin(big.m, 11) + '0'.repeat(d);
  const smallStr = '0'.repeat(d) + bin(small.m, 11);
  const tail = smallStr.slice(11);
  const gBit = tail[0] ?? '0';
  const rBit = tail[1] ?? '0';
  const sBit = tail.slice(2).includes('1') ? '1' : '0';
  steps.push({
    label: 'Mantissa con bit nascosto (esponente maggiore)',
    value: bin(big.m, 11),
  });
  steps.push({
    label: 'Mantissa con bit nascosto, dopo lo shift',
    value: smallStr.slice(0, 11),
    note:
      d > 0 ? `Bit usciti a destra: ${tail} (G=${gBit}, R=${rBit}, S=${sBit}).` : 'Nessuno shift.',
  });
  const tBig = (big.sign ? -1 : 1) * big.m * 2 ** d;
  const tSmall = (small.sign ? -1 : 1) * small.m;
  const total = tBig + tSmall;
  const same = big.sign === small.sign;
  const width = 12 + d;
  const mag = Math.abs(total);
  const magStr = bin(mag, width);
  const fmtAligned = (s: string) => {
    const rest = s.slice(12);
    return rest
      ? `${s.slice(0, 2)}.${s.slice(2, 12)} | ${rest}`
      : `${s.slice(0, 2)}.${s.slice(2, 12)}`;
  };
  steps.push({
    label: 'Allineamento mantisse',
    value: `${fmtAligned('0' + bigStr)} ${same ? '+' : '−'} ${fmtAligned('0' + smallStr)}`,
    note:
      d > 0
        ? `Colonne di guardia: G=${gBit}, R=${rBit}, S=${sBit}.`
        : 'Larghezza uniforme (12 bit).',
  });
  steps.push({
    label: same ? 'Somma delle mantisse' : 'Differenza delle mantisse (maggiore − minore)',
    value: magStr,
    note: same
      ? `${'0' + bigStr} + ${'0' + smallStr} = ${magStr} (segni uguali)`
      : `${'0' + bigStr} − ${'0' + smallStr} = ${magStr} (segni opposti: modulo maggiore − modulo minore)`,
  });
  let value: number;
  if (total === 0) {
    const sgn = a.sign === b.sign ? a.sign : 0;
    value = sgn ? -0 : 0;
    steps.push({
      label: 'Risultato nullo',
      value: sgn ? '−0' : '+0',
      note: 'La somma esatta è zero.',
    });
  } else {
    value = total * 2 ** (small.ef - 25);
    if (Math.abs(value) < 2 ** -14) {
      steps.push({
        label: 'Normalizzazione',
        value: 'risultato denormalizzato (esponente < −14)',
        note: 'Il modulo è minore di 2^−14: si usa esponente 00000 e bit nascosto 0.',
      });
    } else {
      const k = magStr.indexOf('1');
      const exp = big.ef - BIAS + 1 - k;
      steps.push({
        label: 'Normalizzazione',
        value: `1.${magStr.slice(k + 1).replace(/0+$/, '') || '0'} × 2^${exp}`,
        note:
          k === 0
            ? "Riporto in testa: si sposta a destra di 1 e si incrementa l'esponente."
            : k === 1
              ? 'Già normalizzato.'
              : `Si sposta a sinistra di ${k - 1} e si decrementa l'esponente di ${k - 1}.`,
      });
    }
  }
  return { op, x: hx, y: hy, result: finish(encodeHalf(value, mode), steps), steps };
}

/** Append the encoding steps (rounding, fields, hex) to the operation steps. */
function finish(res: HalfEncoding, steps: Step[]): HalfEncoding {
  const tail = res.steps.filter((s) => !['Segno', '|x| in binario'].includes(s.label));
  steps.push(...tail);
  steps.push({ label: 'Risultato', value: res.hex, note: fmt(res.value) });
  return res;
}

/** x + y on half patterns, exactly rounded. */
export function addHalf(x: number, y: number, mode: RoundingMode = 'nearestEven'): HalfOperation {
  return operation('add', x, y, mode);
}

/** x − y on half patterns, exactly rounded. */
export function subHalf(x: number, y: number, mode: RoundingMode = 'nearestEven'): HalfOperation {
  return operation('sub', x, y, mode);
}
