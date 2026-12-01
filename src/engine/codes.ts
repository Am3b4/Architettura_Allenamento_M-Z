// Codes engine: ASCII, parity (single bit, longitudinal/transversal matrix), Hamming, distance.
// Pure TypeScript, deterministic, no UI/DOM dependencies.
// Course conventions (Lez. 7): parity bit appended at the END of the message; matrix parity
// words are message + row bits + column bits (n + r + c bits, no corner bit); Hamming positions
// are numbered from 1 on the LEFT, check bits in power-of-two positions, even parity.
// NOTE: BCD and 2-out-of-5 are NOT treated in the course texts, so they are deliberately absent.
import type { BitString, Step } from './types';

export type ParityKind = 'even' | 'odd';

function assertBits(bits: string, what = 'bits'): void {
  if (!/^[01]*$/.test(bits)) throw new Error(`${what} deve contenere solo 0 e 1.`);
}

function countOnes(bits: string): number {
  let n = 0;
  for (const c of bits) if (c === '1') n++;
  return n;
}

function flip(bits: string, index: number): string {
  return bits.slice(0, index) + (bits[index] === '1' ? '0' : '1') + bits.slice(index + 1);
}

// ---------------------------------------------------------------- parity

/** Parity bit that makes the total number of ones even (or odd). */
export function parityBit(bits: BitString, kind: ParityKind = 'even'): '0' | '1' {
  assertBits(bits);
  const odd = countOnes(bits) % 2 === 1;
  if (kind === 'even') return odd ? '1' : '0';
  return odd ? '0' : '1';
}

/** True if the whole word (parity bit included) has the requested parity. */
export function hasParity(word: BitString, kind: ParityKind = 'even'): boolean {
  assertBits(word);
  return countOnes(word) % 2 === (kind === 'even' ? 0 : 1);
}

/** Message followed by its parity bit (course convention: parity bit in coda). */
export function withParity(bits: BitString, kind: ParityKind = 'even'): BitString {
  return bits + parityBit(bits, kind);
}

export interface ParityDetail {
  word: BitString;
  ones: number;
  bit: '0' | '1';
  steps: Step[];
}

/** Parity encoding with intermediate values. */
export function parityDetail(bits: BitString, kind: ParityKind = 'even'): ParityDetail {
  const ones = countOnes(bits);
  const bit = parityBit(bits, kind);
  const name = kind === 'even' ? 'pari' : 'dispari';
  return {
    word: bits + bit,
    ones,
    bit,
    steps: [
      { label: 'Numero di 1 nel messaggio', value: String(ones) },
      {
        label: `Bit di parità ${name}`,
        value: bit,
        note: `Il totale di 1 deve essere ${kind === 'even' ? 'pari' : 'dispari'}.`,
      },
      { label: 'Parola di codice', value: bits + bit },
    ],
  };
}

// ---------------------------------------------------------------- ASCII

/** 7-bit ASCII code of a single character (0..127). */
export function asciiCode(ch: string): BitString {
  if ([...ch].length !== 1) throw new Error('Serve un solo carattere.');
  const code = ch.codePointAt(0) ?? 0;
  if (code > 127) throw new Error('Il carattere non è ASCII a 7 bit.');
  return code.toString(2).padStart(7, '0');
}

/** Character for a 7-bit ASCII code, or null if the input is not 7 bits. */
export function asciiChar(bits: BitString): string | null {
  if (!/^[01]{7}$/.test(bits)) return null;
  return String.fromCharCode(parseInt(bits, 2));
}

/** 7-bit ASCII code followed by the parity bit (8 bits total). */
export function asciiWithParity(ch: string, kind: ParityKind = 'even'): BitString {
  return withParity(asciiCode(ch), kind);
}

// ---------------------------------------------------------------- parity matrix

export interface ParityMatrix {
  rows: number;
  cols: number;
  /** Message rows, each of `cols` bits. */
  matrix: BitString[];
  /** One parity bit per row (written to the right of the matrix). */
  rowBits: BitString;
  /** One parity bit per column (written below the matrix). */
  colBits: BitString;
  /** message + rowBits + colBits (n + r + c bits). */
  word: BitString;
  steps: Step[];
}

/** Longitudinal (rows) and transversal (columns) parity of a message read row by row. */
export function parityMatrix(
  bits: BitString,
  rows: number,
  cols: number,
  kind: ParityKind = 'even',
): ParityMatrix {
  assertBits(bits);
  if (rows < 1 || cols < 1 || rows * cols !== bits.length) {
    throw new Error('Il messaggio deve avere esattamente righe × colonne bit.');
  }
  const matrix: string[] = [];
  for (let r = 0; r < rows; r++) matrix.push(bits.slice(r * cols, (r + 1) * cols));
  const rowBits = matrix.map((row) => parityBit(row, kind)).join('');
  let colBits = '';
  for (let c = 0; c < cols; c++) colBits += parityBit(matrix.map((row) => row[c]).join(''), kind);
  return {
    rows,
    cols,
    matrix,
    rowBits,
    colBits,
    word: bits + rowBits + colBits,
    steps: [
      { label: `Matrice ${rows}×${cols}`, value: matrix.join(' / ') },
      { label: 'Bit di parità di riga', value: rowBits },
      { label: 'Bit di parità di colonna', value: colBits },
      { label: 'Parola di codice', value: bits + rowBits + colBits },
    ],
  };
}

export type MatrixErrorKind = 'none' | 'message' | 'rowParity' | 'colParity' | 'multiple';

export interface MatrixCheck {
  kind: MatrixErrorKind;
  /** Indices (0-based) of rows / columns whose parity check fails. */
  badRows: number[];
  badCols: number[];
  /** 0-based index in the word of the single wrong bit, when correctable. */
  errorIndex: number | null;
  corrected: BitString;
  steps: Step[];
}

/** Check a received matrix-parity word (n + r + c bits) and fix a single error if possible. */
export function checkParityMatrix(
  word: BitString,
  rows: number,
  cols: number,
  kind: ParityKind = 'even',
): MatrixCheck {
  assertBits(word);
  const n = rows * cols;
  if (rows < 1 || cols < 1 || word.length !== n + rows + cols) {
    throw new Error('La parola deve avere righe × colonne + righe + colonne bit.');
  }
  const msg = word.slice(0, n);
  const rb = word.slice(n, n + rows);
  const cb = word.slice(n + rows);
  const badRows: number[] = [];
  const badCols: number[] = [];
  for (let r = 0; r < rows; r++) {
    if (!hasParity(msg.slice(r * cols, (r + 1) * cols) + rb[r], kind)) badRows.push(r);
  }
  for (let c = 0; c < cols; c++) {
    let col = '';
    for (let r = 0; r < rows; r++) col += msg[r * cols + c];
    if (!hasParity(col + cb[c], kind)) badCols.push(c);
  }
  let k: MatrixErrorKind = 'multiple';
  let errorIndex: number | null = null;
  const r0 = badRows[0] ?? 0;
  const c0 = badCols[0] ?? 0;
  if (badRows.length === 0 && badCols.length === 0) k = 'none';
  else if (badRows.length === 1 && badCols.length === 1) {
    k = 'message';
    errorIndex = r0 * cols + c0;
  } else if (badRows.length === 1 && badCols.length === 0) {
    k = 'rowParity';
    errorIndex = n + r0;
  } else if (badRows.length === 0 && badCols.length === 1) {
    k = 'colParity';
    errorIndex = n + rows + c0;
  }
  const desc: Record<MatrixErrorKind, string> = {
    none: 'Nessun errore rilevato.',
    message: 'Errore singolo nel messaggio, all’incrocio tra riga e colonna errate.',
    rowParity: 'Errore singolo in un bit di parità di riga.',
    colParity: 'Errore singolo in un bit di parità di colonna.',
    multiple: 'Più errori: rilevati ma non correggibili.',
  };
  return {
    kind: k,
    badRows,
    badCols,
    errorIndex,
    corrected: errorIndex === null ? word : flip(word, errorIndex),
    steps: [
      { label: 'Righe con parità errata', value: badRows.map((r) => r + 1).join(', ') || '-' },
      { label: 'Colonne con parità errata', value: badCols.map((c) => c + 1).join(', ') || '-' },
      { label: 'Diagnosi', value: desc[k] },
    ],
  };
}

// ---------------------------------------------------------------- Hamming

/** Number of check bits r for k data bits: smallest r with 2^r >= k + r + 1 (k = 4 gives 3). */
export function hammingCheckBitCount(k: number): number {
  if (!Number.isInteger(k) || k < 1) throw new RangeError('k must be a positive integer');
  let r = 2;
  while (2 ** r < k + r + 1) r++;
  return r;
}

/** Check-bit positions (1-based, from the left) in a word of the given length: 1, 2, 4, 8... */
export function hammingParityPositions(wordLength: number): number[] {
  const out: number[] = [];
  for (let p = 1; p <= wordLength; p *= 2) out.push(p);
  return out;
}

/** Data-bit positions (1-based) in a word of the given length. */
export function hammingDataPositions(wordLength: number): number[] {
  const out: number[] = [];
  for (let p = 1; p <= wordLength; p++) if ((p & (p - 1)) !== 0) out.push(p);
  return out;
}

/** Course trick: pad a message on the left with zeros up to the next power of two (min 4). */
export function hammingPadData(data: BitString): BitString {
  let n = 4;
  while (n < data.length) n *= 2;
  return data.padStart(n, '0');
}

/** 1-based positions covered by the check bit at `parityPosition` in a word of length n. */
export function hammingCoverage(parityPosition: number, wordLength: number): number[] {
  const out: number[] = [];
  for (let p = 1; p <= wordLength; p++) if ((p & parityPosition) !== 0) out.push(p);
  return out;
}

export interface HammingCheck {
  parityPosition: number;
  /** Positions covered by this check, check bit included. */
  covered: number[];
  /** The covered bits, in position order. */
  bits: BitString;
  ones: number;
  /** True when the covered bits have an even number of ones. */
  ok: boolean;
}

/** Evaluate every parity check of a received word (even parity). */
export function hammingChecks(word: BitString): HammingCheck[] {
  assertBits(word);
  return hammingParityPositions(word.length).map((pp) => {
    const covered = hammingCoverage(pp, word.length);
    const bits = covered.map((p) => word[p - 1]).join('');
    const ones = countOnes(bits);
    return { parityPosition: pp, covered, bits, ones, ok: ones % 2 === 0 };
  });
}

export interface HammingEncoding {
  data: BitString;
  word: BitString;
  length: number;
  parityPositions: number[];
  dataPositions: number[];
  /** Word with the data placed and check bits still unknown ('X'). */
  template: string;
  /** Per check bit: covered positions, the bits involved ('X' = the check bit) and its value. */
  checks: { parityPosition: number; covered: number[]; bits: BitString; value: '0' | '1' }[];
  steps: Step[];
}

/** Hamming encoding with all intermediate values (even parity, any data length). */
export function hammingEncodeDetail(data: BitString): HammingEncoding {
  assertBits(data, 'Il messaggio');
  if (data.length === 0) throw new Error('Il messaggio non può essere vuoto.');
  const k = data.length;
  const n = k + hammingCheckBitCount(k);
  const parityPositions = hammingParityPositions(n);
  const dataPositions = hammingDataPositions(n);
  const arr: string[] = new Array<string>(n).fill('0');
  dataPositions.forEach((p, i) => {
    arr[p - 1] = data[i] ?? '0';
  });
  const template = arr.map((b, i) => (parityPositions.includes(i + 1) ? 'X' : b)).join('');
  const checks = parityPositions.map((pp) => {
    const covered = hammingCoverage(pp, n);
    const bits = covered.map((p) => (p === pp ? 'X' : arr[p - 1])).join('');
    const sum = covered.reduce((s, p) => (p === pp ? s : s + Number(arr[p - 1])), 0);
    const value: '0' | '1' = sum % 2 === 0 ? '0' : '1';
    arr[pp - 1] = value;
    return { parityPosition: pp, covered, bits, value };
  });
  const word = arr.join('');
  const steps: Step[] = [
    { label: 'Posizioni di controllo', value: parityPositions.join(', ') },
    { label: 'Messaggio nelle posizioni dei dati', value: template },
    ...checks.map((c) => ({
      label: `c${c.parityPosition} controlla le posizioni ${c.covered.join('-')}`,
      value: c.value,
      note: `Bit coinvolti: ${c.bits}; parità pari.`,
    })),
    { label: 'Parola di codice', value: word },
  ];
  return { data, word, length: n, parityPositions, dataPositions, template, checks, steps };
}

/** Hamming codeword (even parity) for a data string of any length. */
export function hammingEncode(data: BitString): BitString {
  return hammingEncodeDetail(data).word;
}

/** Data bits extracted from a Hamming word (positions that are not powers of two). */
export function hammingExtractData(word: BitString): BitString {
  assertBits(word);
  return hammingDataPositions(word.length)
    .map((p) => word[p - 1])
    .join('');
}

/** Syndrome = sum of the positions of the failing checks (0 = all checks pass). */
export function hammingSyndrome(word: BitString): number {
  return hammingChecks(word).reduce((s, c) => (c.ok ? s : s + c.parityPosition), 0);
}

/** True if the word is a valid Hamming codeword (syndrome 0). */
export function isHammingCodeword(word: BitString): boolean {
  return word.length >= 3 && hammingSyndrome(word) === 0;
}

export interface HammingCorrection {
  word: BitString;
  checks: HammingCheck[];
  syndrome: number;
  /** 1-based position of the assumed single error, null if none or not locatable. */
  errorPosition: number | null;
  /** True when the syndrome points outside the word: not a single-error pattern. */
  uncorrectable: boolean;
  corrected: BitString;
  data: BitString;
  steps: Step[];
}

/** Check a received word, locate and fix a single error, extract the data. */
export function hammingCorrect(word: BitString): HammingCorrection {
  if (word.length < 3) throw new Error('La parola è troppo corta per un codice di Hamming.');
  const checks = hammingChecks(word);
  const syndrome = checks.reduce((s, c) => (c.ok ? s : s + c.parityPosition), 0);
  const uncorrectable = syndrome > word.length;
  const errorPosition = syndrome === 0 || uncorrectable ? null : syndrome;
  const corrected = errorPosition === null ? word : flip(word, errorPosition - 1);
  const failing = checks.filter((c) => !c.ok).map((c) => c.parityPosition);
  const steps: Step[] = [
    ...checks.map((c) => ({
      label: `Controllo c${c.parityPosition} (posizioni ${c.covered.join('-')})`,
      value: c.ok ? 'pari: corretto' : 'dispari: errato',
      note: `Bit: ${c.bits}`,
    })),
    {
      label: 'Sindrome',
      value: String(syndrome),
      note:
        failing.length > 0 ? `${failing.join(' + ')} = ${syndrome}` : 'Nessun controllo fallito.',
    },
  ];
  if (uncorrectable) {
    steps.push({ label: 'Esito', value: 'Errore non correggibile (sindrome fuori dalla parola).' });
  } else if (errorPosition === null) {
    steps.push({ label: 'Esito', value: 'Parola di codice corretta.' });
  } else {
    steps.push({ label: 'Bit errato in posizione', value: String(errorPosition) });
    steps.push({ label: 'Parola corretta', value: corrected });
  }
  steps.push({ label: 'Messaggio', value: hammingExtractData(corrected) });
  return {
    word,
    checks,
    syndrome,
    errorPosition,
    uncorrectable,
    corrected,
    data: hammingExtractData(corrected),
    steps,
  };
}

// ---------------------------------------------------------------- distance

/** Number of positions in which two equal-length words differ. */
export function hammingDistance(a: BitString, b: BitString): number {
  if (a.length !== b.length) throw new Error('Le parole devono avere la stessa lunghezza.');
  let d = 0;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) d++;
  return d;
}

/** Minimum pairwise distance of a code (at least two words, same length). */
export function minDistance(words: BitString[]): number {
  if (words.length < 2) throw new Error('Servono almeno due parole.');
  let best = Infinity;
  for (let i = 0; i < words.length; i++) {
    for (let j = i + 1; j < words.length; j++) {
      best = Math.min(best, hammingDistance(words[i] ?? '', words[j] ?? ''));
    }
  }
  return best;
}

/** Errors always detected by a code of minimum distance d: d - 1. */
export function detectableErrors(d: number): number {
  return Math.max(0, d - 1);
}

/** Errors always corrected by a code of minimum distance d: floor((d - 1) / 2). */
export function correctableErrors(d: number): number {
  return Math.max(0, Math.floor((d - 1) / 2));
}

// ---------------------------------------------------------------- typical mistakes

/** Wrong answer: odd parity used instead of even (or vice versa). */
export function typicalWrongParity(bits: BitString, kind: ParityKind = 'even'): BitString {
  return withParity(bits, kind === 'even' ? 'odd' : 'even');
}

/** Wrong answer: Hamming with ODD parity checks. */
export function typicalHammingOddParity(data: BitString): BitString {
  const base = hammingEncodeDetail(data);
  const arr = base.word.split('');
  const n = base.length;
  for (const pp of base.parityPositions) {
    const sum = hammingCoverage(pp, n).reduce((s, p) => (p === pp ? s : s + Number(arr[p - 1])), 0);
    arr[pp - 1] = sum % 2 === 0 ? '1' : '0';
  }
  return arr.join('');
}

/** Wrong answer: positions counted from the RIGHT (the word comes out mirrored). */
export function typicalHammingFromRight(data: BitString): BitString {
  return [...hammingEncode(data)].reverse().join('');
}

/** Wrong answer: data first, check bits all at the end (correct values, wrong layout). */
export function typicalHammingChecksAtEnd(data: BitString): BitString {
  const d = hammingEncodeDetail(data);
  return data + d.checks.map((c) => c.value).join('');
}

/** Wrong answer: syndrome computed on the mirrored word (positions counted from the right). */
export function typicalHammingSyndromeFromRight(word: BitString): number {
  return hammingSyndrome([...word].reverse().join(''));
}
