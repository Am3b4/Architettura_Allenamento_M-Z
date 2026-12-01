// Generators "codici" (rubric COD, training only, P2): parity and ASCII, Hamming encoding,
// error correction and distance of a code. All values come from src/engine/codes.ts.

import {
  asciiCode,
  checkParityMatrix,
  correctableErrors,
  detectableErrors,
  hammingCorrect,
  hammingDistance,
  hammingEncode,
  hammingEncodeDetail,
  minDistance,
  parityBit,
  parityDetail,
  parityMatrix,
  typicalHammingChecksAtEnd,
  typicalHammingFromRight,
  typicalHammingOddParity,
  typicalHammingSyndromeFromRight,
  typicalWrongParity,
  withParity,
  type ParityKind,
} from '../engine/codes';
import type { Difficulty, Exercise, ExercisePart, ValueItem } from '../engine/exercise';
import type { Step } from '../engine/types';
import { rng, type Rng } from './random';
import { generatedId, type Generator } from './types';

type Typical = { value: string; itemId: string; note: string };

/** Typical answers different from the expected value and from each other. */
function typicals(value: string, list: Typical[]): Typical[] {
  const seen = new Set([value]);
  return list.filter((t) => !seen.has(t.value) && seen.add(t.value));
}

/** Data used by the course examples and exercises (Lez. 7): never drawn, for originality. */
const COURSE_DATA = new Set(['0100', '0110', '1011', '1001', '100110', '110010', '1001101']);

function randBits(r: Rng, n: number): string {
  for (;;) {
    const s = Array.from({ length: n }, () => (r.chance(0.5) ? '1' : '0')).join('');
    if (!COURSE_DATA.has(s)) return s;
  }
}

function flipBit(bits: string, i: number): string {
  return bits.slice(0, i) + (bits[i] === '1' ? '0' : '1') + bits.slice(i + 1);
}

const invert = (bits: string) => [...bits].map((b) => (b === '1' ? '0' : '1')).join('');
const kindName = (k: ParityKind) => (k === 'even' ? 'pari' : 'dispari');
const seedOf = (seed: number, d: Difficulty) => ((seed >>> 0) + d * 7919 + 104729) >>> 0;

// ------------------------------------------------------------------------ parity / ASCII

const WRONG_KIND_NOTE =
  'Hai usato la parità opposta a quella richiesta (pari al posto di dispari o viceversa).';

function genParityAscii(seed: number, difficulty: Difficulty): Exercise {
  const r = seedRng(seed, difficulty);
  const kind: ParityKind = r.chance(0.5) ? 'even' : 'odd';
  const other: ParityKind = kind === 'even' ? 'odd' : 'even';
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  const ch = r.pick([...alphabet]);
  const strLen = 5 + difficulty;
  const str = randBits(r, strLen);

  const items: ValueItem[] = [];
  const fields: ExercisePart['fields'] = [];
  const expected: Record<string, string> = {};
  const solution: Step[] = [];
  const lines: string[] = [];
  const topics: ExercisePart['topics'] = ['cod.parity', 'cod.ascii'];
  const name = kindName(kind);

  // 1. ASCII + parity
  const code = asciiCode(ch);
  const ascii = withParity(code, kind);
  items.push({
    field: 'A',
    value: ascii,
    typical: typicals(ascii, [
      { value: typicalWrongParity(code, kind), itemId: 'cod.par.kind', note: WRONG_KIND_NOTE },
    ]),
    errorId: 'cod.par.bit',
    perDiff: true,
  });
  fields.push({ id: 'A', kind: 'bits', bits: 8, label: 'ASCII + parità' });
  expected.A = ascii;
  lines.push(
    `- Scrivi il codice ASCII a 7 bit del carattere \`${ch}\` seguito (in coda) dal bit di parità ${name} (8 bit in tutto).`,
  );
  solution.push(
    { label: `Codice ASCII a 7 bit di "${ch}"`, value: code },
    ...parityDetail(code, kind)
      .steps.slice(0, 2)
      .map((s) => s),
    { label: 'Parola da 8 bit', value: ascii },
  );

  // 2. parity bit of a string
  const pb = parityBit(str, kind);
  items.push({
    field: 'P',
    value: pb,
    typical: typicals(pb, [
      { value: parityBit(str, other), itemId: 'cod.par.kind', note: WRONG_KIND_NOTE },
    ]),
    errorId: 'cod.par.bit',
  });
  fields.push({ id: 'P', kind: 'bits', bits: 1, label: 'Bit di parità' });
  expected.P = pb;
  lines.push(`- Qual è il bit di parità ${name} da aggiungere in coda a \`${str}\`?`);
  solution.push({ label: `Numero di 1 in ${str}`, value: String(parityDetail(str, kind).ones) });
  solution.push({ label: `Bit di parità ${name}`, value: pb });

  // 3. matrix parity
  if (difficulty >= 2) {
    const [rows, cols] = r.pick(
      difficulty === 2
        ? [
            [2, 3],
            [3, 3],
            [2, 4],
          ]
        : [
            [3, 4],
            [4, 4],
            [3, 3],
          ],
    ) as [number, number];
    const msg = randBits(r, rows * cols);
    const pm = parityMatrix(msg, rows, cols, kind);
    const rowTyp = typicals(pm.rowBits, [
      { value: invert(pm.rowBits), itemId: 'cod.par.kind', note: WRONG_KIND_NOTE },
    ]);
    const colTyp = typicals(pm.colBits, [
      { value: invert(pm.colBits), itemId: 'cod.par.kind', note: WRONG_KIND_NOTE },
    ]);
    items.push({
      field: 'R',
      value: pm.rowBits,
      typical: rowTyp,
      errorId: 'cod.par.bit',
      perDiff: true,
    });
    items.push({
      field: 'C',
      value: pm.colBits,
      typical: colTyp,
      errorId: 'cod.par.bit',
      perDiff: true,
    });
    fields.push({ id: 'R', kind: 'bits', bits: rows, label: `Bit di riga (${rows})` });
    fields.push({ id: 'C', kind: 'bits', bits: cols, label: `Bit di colonna (${cols})` });
    expected.R = pm.rowBits;
    expected.C = pm.colBits;
    lines.push(
      `- Il messaggio \`${msg}\` è scritto riga per riga in una matrice ${rows}×${cols}. Calcola i bit di parità ${name} di ogni riga (dalla prima all'ultima) e di ogni colonna (dalla prima all'ultima).`,
    );
    solution.push(...pm.steps.slice(0, 3));
  }

  // 4. locate a single error in a matrix
  if (difficulty >= 3) {
    const [rows, cols] = r.pick([
      [3, 4],
      [4, 3],
      [4, 4],
    ]) as [number, number];
    const msg = randBits(r, rows * cols);
    const pm = parityMatrix(msg, rows, cols, kind);
    const at = r.int(0, rows * cols - 1);
    const received = flipBit(pm.word, at);
    const chk = checkParityMatrix(received, rows, cols, kind);
    const n = rows * cols;
    const view = Array.from(
      { length: rows },
      (_, i) => `${received.slice(i * cols, (i + 1) * cols)} | ${received[n + i]}`,
    );
    view.push(`${received.slice(n + rows)}`);
    items.push({ field: 'Er', value: String((chk.badRows[0] ?? 0) + 1), errorId: 'cod.par.bit' });
    items.push({ field: 'Ec', value: String((chk.badCols[0] ?? 0) + 1), errorId: 'cod.par.bit' });
    fields.push({ id: 'Er', kind: 'integer', base: 10, label: 'Riga errata' });
    fields.push({ id: 'Ec', kind: 'integer', base: 10, label: 'Colonna errata' });
    expected.Er = String((chk.badRows[0] ?? 0) + 1);
    expected.Ec = String((chk.badCols[0] ?? 0) + 1);
    lines.push(
      `- Una matrice ${rows}×${cols} con parità ${name} è stata ricevuta così (dopo "|" il bit di riga; l'ultima riga contiene i bit di colonna):\n\n  \`\`\`\n  ${view.join('\n  ')}\n  \`\`\`\n\n  Se c'è stato un solo errore in un bit del messaggio, in quale riga e colonna (numerate da 1) si trova?`,
    );
    solution.push(...chk.steps);
  }

  return {
    id: generatedId('parity-ascii', difficulty, seed),
    examType: null,
    rubricId: 'COD',
    topics,
    difficulty,
    points: 3,
    title: difficulty === 1 ? 'ASCII e bit di parità' : 'Parità su stringa e su matrice',
    statement: `In questo esercizio la parità richiesta è **${name}**: il bit di parità si sceglie in modo che il numero totale di 1 (bit di parità compreso) sia ${name}. Il bit di parità si scrive **in coda**.`,
    parts: [
      {
        id: 'a',
        rubricPart: 'parita',
        prompt: lines.join('\n'),
        fields,
        grading: 'auto',
        check: { kind: 'values', items },
        solution,
        expected,
        topics,
      },
    ],
  };
}

function seedRng(seed: number, d: Difficulty): Rng {
  return rng(seedOf(seed, d));
}

// ------------------------------------------------------------------------ Hamming

function genHamming(seed: number, difficulty: Difficulty): Exercise {
  const r = seedRng(seed, difficulty);
  const k = difficulty === 1 ? 4 : difficulty === 2 ? r.int(5, 8) : r.int(8, 11);
  const parts: ExercisePart[] = [];

  // a) encoding
  const data = randBits(r, k);
  const enc = hammingEncodeDetail(data);
  const word = enc.word;
  const n = enc.length;
  const encItem: ValueItem = {
    field: 'W',
    value: word,
    typical: typicals(word, [
      {
        value: typicalHammingFromRight(data),
        itemId: 'cod.ham.order',
        note: 'Hai numerato le posizioni da destra: nel codice di Hamming si numera da 1 a sinistra.',
      },
      {
        value: typicalHammingChecksAtEnd(data),
        itemId: 'cod.ham.place',
        note: 'I bit di controllo stanno nelle posizioni potenze di 2 (1, 2, 4, 8…), non in coda.',
      },
      {
        value: typicalHammingOddParity(data),
        itemId: 'cod.ham.oddpar',
        note: 'Ogni gruppo controllato deve avere un numero pari di 1, bit di controllo compreso.',
      },
    ]),
    errorId: 'cod.ham.bit',
    perDiff: true,
  };
  parts.push({
    id: 'a',
    rubricPart: 'hamming',
    prompt: `Scrivi la parola del codice di Hamming (${n} bit, parità pari) che codifica il messaggio \`${data}\` di ${k} bit. Le posizioni sono numerate da 1, a partire da sinistra.`,
    fields: [{ id: 'W', kind: 'bits', bits: n, label: `Parola (${n} bit)` }],
    grading: 'auto',
    check: { kind: 'values', items: [encItem] },
    solution: enc.steps,
    expected: { W: word },
    topics: ['cod.hamming'],
  });

  // b) correction
  const data2 = randBits(r, k);
  const word2 = hammingEncode(data2);
  const errPos = r.chance(0.25) ? 0 : r.int(1, n);
  const received = errPos === 0 ? word2 : flipBit(word2, errPos - 1);
  const cor = hammingCorrect(received);
  const synItem: ValueItem = {
    field: 'E',
    value: String(cor.errorPosition ?? 0),
    typical: typicals(String(cor.errorPosition ?? 0), [
      {
        value: String(typicalHammingSyndromeFromRight(received)),
        itemId: 'cod.ham.synright',
        note: 'Hai letto la sindrome contando le posizioni da destra.',
      },
    ]),
    errorId: 'cod.ham.syn',
  };
  const fixItem: ValueItem = {
    field: 'F',
    value: cor.corrected,
    errorId: 'cod.ham.fix',
    perDiff: true,
  };
  parts.push({
    id: 'b',
    rubricPart: 'correzione',
    prompt: `È stata ricevuta la parola \`${received}\` di un codice di Hamming a parità pari (posizioni numerate da 1 a sinistra). Supponendo che ci sia **al più un errore**, scrivi la posizione del bit errato (0 se non c'è alcun errore) e la parola corretta.`,
    fields: [
      { id: 'E', kind: 'integer', base: 10, label: 'Posizione errore' },
      { id: 'F', kind: 'bits', bits: n, label: 'Parola corretta' },
    ],
    grading: 'auto',
    check: { kind: 'values', items: [synItem, fixItem] },
    solution: cor.steps,
    expected: { E: synItem.value, F: cor.corrected },
    topics: ['cod.hamming'],
  });

  // c) distance (hardest level)
  if (difficulty >= 3) {
    const len = r.int(5, 7);
    const count = r.int(3, 5);
    const set = new Set<string>();
    while (set.size < count) set.add(randBits(r, len));
    const words = [...set];
    const d = minDistance(words);
    const det = detectableErrors(d);
    const cor2 = correctableErrors(d);
    const pairs: Step[] = [];
    for (let i = 0; i < words.length; i++)
      for (let j = i + 1; j < words.length; j++)
        pairs.push({
          label: `d(${words[i]}, ${words[j]})`,
          value: String(hammingDistance(words[i]!, words[j]!)),
        });
    parts.push({
      id: 'c',
      rubricPart: 'distanza',
      prompt: `Un codice è formato dalle parole ${words.map((w) => `\`${w}\``).join(', ')}. Calcola la distanza minima d e il numero di errori che il codice rileva sempre e corregge sempre.`,
      fields: [
        { id: 'D', kind: 'integer', base: 10, label: 'Distanza minima' },
        { id: 'V', kind: 'integer', base: 10, label: 'Errori rilevabili' },
        { id: 'T', kind: 'integer', base: 10, label: 'Errori correggibili' },
      ],
      grading: 'auto',
      check: {
        kind: 'values',
        items: [
          { field: 'D', value: String(d), errorId: 'cod.dist.min' },
          {
            field: 'V',
            value: String(det),
            typical: typicals(String(det), [
              {
                value: String(d),
                itemId: 'cod.dist.cap',
                note: 'Un codice di distanza d rileva d − 1 errori, non d.',
              },
            ]),
            errorId: 'cod.dist.cap',
          },
          {
            field: 'T',
            value: String(cor2),
            typical: typicals(String(cor2), [
              {
                value: String(det),
                itemId: 'cod.dist.cap',
                note: 'Si correggono ⌊(d − 1)/2⌋ errori: la correzione richiede più distanza della rilevazione.',
              },
            ]),
            errorId: 'cod.dist.cap',
          },
        ],
      },
      solution: [
        ...pairs,
        { label: 'Distanza minima d', value: String(d) },
        { label: 'Errori rilevabili d − 1', value: String(det) },
        { label: 'Errori correggibili ⌊(d − 1)/2⌋', value: String(cor2) },
      ],
      expected: { D: String(d), V: String(det), T: String(cor2) },
      topics: ['cod.distance'],
    });
  }

  return {
    id: generatedId('hamming', difficulty, seed),
    examType: null,
    rubricId: 'COD',
    topics: difficulty >= 3 ? ['cod.hamming', 'cod.distance'] : ['cod.hamming'],
    difficulty,
    points: 3,
    title: `Codice di Hamming con ${k} bit di dati`,
    statement:
      'Nel codice di Hamming le posizioni sono numerate da 1 a **sinistra**; i bit di controllo occupano le posizioni potenze di 2 (1, 2, 4, 8…) e ognuno controlla le posizioni il cui numero contiene quella potenza di 2; la parità è pari.',
    parts,
  };
}

export const CODE_GENERATORS: Generator[] = [
  {
    id: 'parity-ascii',
    label: 'ASCII e parità (stringa e matrice)',
    examType: null,
    rubricId: 'COD',
    topics: ['cod.parity', 'cod.ascii'],
    points: 3,
    generate: genParityAscii,
  },
  {
    id: 'hamming',
    label: 'Codice di Hamming: codifica, correzione, distanza',
    examType: null,
    rubricId: 'COD',
    topics: ['cod.hamming', 'cod.distance'],
    points: 3,
    generate: genHamming,
  },
];
