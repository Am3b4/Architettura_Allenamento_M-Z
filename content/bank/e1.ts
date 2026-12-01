// Banca curata: sintesi sequenziale da specifica testuale (tipologia E1, 7 punti).
// Qui si progettano specifica, automa e codifica; tabelle, eccitazioni, equazioni minime e
// circuito li calcola `buildSeqSynthesis` (che verifica anche che il circuito realizzi l'automa).
// Ogni esercizio ha un riferimento indipendente (`ref`) usato dai test per controllare l'automa.

import type { Difficulty } from '../../src/engine/exercise';
import type { TopicId } from '../../src/engine/grading';
import type { FlipFlopType, Fsm, MealyFsm, MooreFsm } from '../../src/engine/types';
import { buildSeqSynthesis, type SeqSynthesisSpec } from '../../src/generators/seq-synthesis';
import { lazyBank, type BankEntry } from './types';

const INSPIRED = 'tipologia E1 (esami Massini 2025–2026)';

/** Specifica + riferimento: `ref(storia)` = uscita attesa dopo la storia degli ingressi. */
export interface E1Spec {
  spec: SeqSynthesisSpec;
  /** Mealy: uscita prodotta dall'ultimo ingresso della storia (storia non vuota).
   *  Moore: uscita dello stato raggiunto dopo la storia (anche vuota). */
  ref: (history: string[]) => string;
}

const bits = (v: number, w: number) => v.toString(2).padStart(w, '0');

// ---------------------------------------------------------------- riconoscitori

interface RecognizerOpts {
  /** lettera → codici di ingresso che la rappresentano (es. R: ['10','11'] per "1-"). */
  codes: Record<string, string[]>;
  width: number;
  patterns: { seq: string; out: string }[];
  kind: 'mealy' | 'moore';
}

function recognizer(o: RecognizerOpts) {
  const alphabet = Object.keys(o.codes);
  const letterOf = (code: string) => alphabet.find((l) => o.codes[l]!.includes(code))!;
  const symbols = Array.from({ length: 1 << o.width }, (_, i) => bits(i, o.width));
  const prefixes = new Set<string>(['']);
  for (const p of o.patterns) {
    const top = o.kind === 'mealy' ? p.seq.length - 1 : p.seq.length;
    for (let k = 1; k <= top; k++) prefixes.add(p.seq.slice(0, k));
  }
  const longest = (s: string) => {
    for (let k = 0; k <= s.length; k++) if (prefixes.has(s.slice(k))) return s.slice(k);
    return '';
  };
  const order: string[] = [''];
  for (let i = 0; i < order.length; i++)
    for (const l of alphabet) {
      const t = longest(order[i]! + l);
      if (!order.includes(t)) order.push(t);
    }
  const name = (s: string) => String.fromCharCode(65 + order.indexOf(s));
  const states = order.map(name);
  const next: Record<string, Record<string, string>> = {};
  const notes: Record<string, string> = {};
  const mealyOut: Record<string, Record<string, string>> = {};
  const mooreOut: Record<string, string> = {};
  const outZero = '0'.repeat(o.patterns[0]!.out.length);
  const orOut = (hist: string) => {
    let r = outZero.split('').map(Number);
    for (const p of o.patterns) if (hist.endsWith(p.seq)) r = r.map((v, k) => v | Number(p.out[k]));
    return r.join('');
  };
  for (const s of order) {
    next[name(s)] = {};
    mealyOut[name(s)] = {};
    notes[name(s)] =
      s === '' ? 'nessun simbolo utile ricevuto' : `ultimi simboli utili: ${s.split('').join(' ')}`;
    for (const c of symbols) {
      const l = letterOf(c);
      next[name(s)]![c] = name(longest(s + l));
      mealyOut[name(s)]![c] = orOut(s + l);
    }
    mooreOut[name(s)] = s === o.patterns[0]!.seq ? o.patterns[0]!.out : outZero;
  }
  const base = { states, inputs: symbols, initial: 'A', next };
  const fsm: Fsm =
    o.kind === 'mealy'
      ? ({ kind: 'mealy', ...base, output: mealyOut } satisfies MealyFsm)
      : ({ kind: 'moore', ...base, output: mooreOut } satisfies MooreFsm);
  const ref = (hist: string[]) => orOut(hist.map(letterOf).join(''));
  return { fsm, notes, ref };
}

// ---------------------------------------------------------------- automi a finestra di 2 bit (x, y)

type Pair = [number, number];

/** Automa su due ingressi seriali: lo stato ricorda (classe di) la coppia precedente (x, y). */
function windowAutomaton(o: {
  /** stato → coppia rappresentativa (null = nessun dato precedente). */
  reps: Record<string, Pair | null>;
  cls: (a: number, b: number) => string;
  initial: string;
  /** uscita data coppia precedente (a, b) e coppia corrente (x, y). */
  out: (a: number, b: number, x: number, y: number) => string;
  width: number;
  notes: Record<string, string>;
  kind?: 'mealy';
}) {
  const symbols = ['00', '01', '10', '11'];
  const next: Record<string, Record<string, string>> = {};
  const output: Record<string, Record<string, string>> = {};
  for (const [s, rep] of Object.entries(o.reps)) {
    next[s] = {};
    output[s] = {};
    for (const c of symbols) {
      const x = Number(c[0]);
      const y = Number(c[1]);
      next[s]![c] = o.cls(x, y);
      output[s]![c] = rep === null ? '0'.repeat(o.width) : o.out(rep[0], rep[1], x, y);
    }
  }
  const fsm: MealyFsm = {
    kind: 'mealy',
    states: Object.keys(o.reps),
    inputs: symbols,
    initial: o.initial,
    next,
    output,
  };
  return { fsm, notes: o.notes };
}

const ca2 = (a: number, b: number) => -2 * a + b;
const ms = (a: number, b: number) => (a ? -1 : 1) * b;
const pairs = (h: string[], k: number) => h.map((c) => Number(c[k]));

/** Riferimento per due ingressi seriali: serve almeno una coppia precedente. */
function windowRef(width: number, f: (xp: number, x: number, yp: number, y: number) => number[]) {
  return (h: string[]) => {
    if (h.length < 2) return '0'.repeat(width);
    const xs = pairs(h, 0);
    const ys = pairs(h, 1);
    const n = h.length;
    return f(xs[n - 2]!, xs[n - 1]!, ys[n - 2]!, ys[n - 1]!).join('');
  };
}

// ---------------------------------------------------------------- costruzione degli esercizi

type Base = {
  n: number;
  title: string;
  difficulty: Difficulty;
  statement: string;
  inputs: string[];
  outputs: string[];
  encoding: Record<string, string>;
  ffTypes: FlipFlopType[];
  combinational: 'gates' | 'rom';
};

function entry(
  b: Base,
  a: { fsm: Fsm; notes: Record<string, string> },
  ref: E1Spec['ref'],
): E1Spec {
  const { n, ...rest } = b;
  return {
    spec: {
      ...rest,
      id: `bank:e1-${String(n).padStart(2, '0')}`,
      points: 7,
      fsm: a.fsm,
      stateNotes: a.notes,
    },
    ref,
  };
}

const ALPHA3 = (l: [string, string, string]) => ({
  [l[0]]: ['00'],
  [l[1]]: ['01'],
  [l[2]]: ['10', '11'],
});
const alphaText = (l: [string, string, string]) =>
  `un alfabeto di tre simboli ${'{'}${l.join(', ')}${'}'} codificati su due bit \`x1 x0\`: ${l[0]} = 00, ${l[1]} = 01, ${l[2]} = 1- (cioè sia 10 sia 11 rappresentano ${l[2]})`;

const e01 = (() => {
  const L: [string, string, string] = ['P', 'Q', 'R'];
  const r = recognizer({
    codes: ALPHA3(L),
    width: 2,
    kind: 'mealy',
    patterns: [{ seq: 'QR', out: '1' }],
  });
  return entry(
    {
      n: 1,
      title: 'Segnalatore della coppia Q–R',
      difficulty: 1,
      inputs: ['x1', 'x0'],
      outputs: ['z'],
      encoding: { A: '0', B: '1' },
      ffTypes: ['D'],
      combinational: 'gates',
      statement: `Una rete sequenziale sincrona riceve a ogni ciclo di clock un simbolo di ${alphaText(L)}.

L'uscita \`z\` vale 1 nel ciclo in cui arriva un R **immediatamente preceduto** da un Q, e 0 altrimenti.

Esempio: ingressi Q R R Q R P → uscite 0 1 0 0 1 0.

Progetta la rete come **automa di Mealy**, con **flip-flop D** e parte combinatoria a **porte logiche**.`,
    },
    r,
    r.ref,
  );
})();

const e02 = (() => {
  const r = recognizer({
    codes: { '0': ['0'], '1': ['1'] },
    width: 1,
    kind: 'mealy',
    patterns: [{ seq: '011', out: '1' }],
  });
  return entry(
    {
      n: 2,
      title: 'Rivelatore della sequenza 011',
      difficulty: 1,
      inputs: ['x'],
      outputs: ['z'],
      encoding: { A: '00', B: '01', C: '10' },
      ffTypes: ['JK', 'JK'],
      combinational: 'gates',
      statement: `Una rete sequenziale sincrona riceve un bit \`x\` per ciclo di clock. L'uscita \`z\` vale 1 nel ciclo in cui l'ultimo bit completa la sequenza **011**; le sovrapposizioni sono ammesse.

Esempio: x = 0 1 1 0 1 1 1 → z = 0 0 1 0 0 1 0.

Progetta la rete come **automa di Mealy**, con **due flip-flop JK** e parte combinatoria a **porte logiche**.`,
    },
    r,
    r.ref,
  );
})();

const e03 = (() => {
  const a = {
    fsm: {
      kind: 'moore',
      states: ['E', 'O'],
      inputs: ['00', '01', '10', '11'],
      initial: 'E',
      next: {
        E: { '00': 'E', '01': 'O', '10': 'O', '11': 'E' },
        O: { '00': 'O', '01': 'E', '10': 'E', '11': 'O' },
      },
      output: { E: '0', O: '1' },
    } satisfies MooreFsm as Fsm,
    notes: {
      E: 'numero di discordanze finora pari (compreso zero)',
      O: 'numero di discordanze finora dispari',
    },
  };
  const ref = (h: string[]) => String(h.filter((c) => c[0] !== c[1]).length % 2);
  return entry(
    {
      n: 3,
      title: 'Controllo di parità delle discordanze',
      difficulty: 1,
      inputs: ['x', 'y'],
      outputs: ['z'],
      encoding: { E: '0', O: '1' },
      ffTypes: ['T'],
      combinational: 'gates',
      statement: `Due linee seriali portano a ogni ciclo di clock un bit ciascuna, \`x\` e \`y\`. Si dice che in un ciclo c'è una *discordanza* se \`x\` e \`y\` sono diversi.

L'uscita \`z\` vale 1 se, dall'inizio della trasmissione, le discordanze viste finora (compreso il ciclo corrente) sono in numero **dispari**, e 0 altrimenti. All'inizio, prima di qualsiasi ciclo, \`z\` = 0.

Progetta la rete come **automa di Moore**, con **flip-flop T** e parte combinatoria a **porte logiche**.`,
    },
    a,
    ref,
  );
})();

const e04 = (() => {
  const L: [string, string, string] = ['U', 'V', 'W'];
  const r = recognizer({
    codes: ALPHA3(L),
    width: 2,
    kind: 'mealy',
    patterns: [{ seq: 'VUV', out: '1' }],
  });
  return entry(
    {
      n: 4,
      title: 'Sequenza V U V su tre simboli',
      difficulty: 2,
      inputs: ['x1', 'x0'],
      outputs: ['z'],
      encoding: { A: '00', B: '01', C: '10' },
      ffTypes: ['SR', 'JK'],
      combinational: 'gates',
      statement: `Una rete sequenziale sincrona riceve a ogni ciclo un simbolo di ${alphaText(L)}.

L'uscita \`z\` vale 1 nel ciclo in cui gli ultimi tre simboli ricevuti sono, nell'ordine, **V U V**; le sovrapposizioni sono ammesse (V U V U V dà due segnalazioni).

Progetta la rete come **automa di Mealy**. Flip-flop richiesti: **SR** per il bit di stato più significativo e **JK** per l'altro; parte combinatoria a **porte logiche**.`,
    },
    r,
    r.ref,
  );
})();

const e05 = (() => {
  const L: [string, string, string] = ['F', 'G', 'H'];
  const r = recognizer({
    codes: ALPHA3(L),
    width: 2,
    kind: 'mealy',
    patterns: [
      { seq: 'FH', out: '10' },
      { seq: 'HFH', out: '01' },
    ],
  });
  return entry(
    {
      n: 5,
      title: 'Due allarmi su sequenze sovrapposte',
      difficulty: 2,
      inputs: ['x1', 'x0'],
      outputs: ['z1', 'z0'],
      encoding: { A: '00', B: '01', C: '10', D: '11' },
      ffTypes: ['T', 'JK'],
      combinational: 'rom',
      statement: `Una rete sequenziale sincrona riceve a ogni ciclo un simbolo di ${alphaText(L)}.

Ha due uscite:
- \`z1\` vale 1 nel ciclo in cui gli ultimi due simboli ricevuti sono **F H**;
- \`z0\` vale 1 nel ciclo in cui gli ultimi tre simboli ricevuti sono **H F H**.

Le due uscite possono valere 1 nello stesso ciclo; le sovrapposizioni sono ammesse.

Progetta la rete come **automa di Mealy**. Flip-flop richiesti: **T** per il bit di stato più significativo e **JK** per l'altro; la parte combinatoria è una **ROM**.`,
    },
    r,
    r.ref,
  );
})();

const e06 = (() => {
  const r = recognizer({
    codes: { '0': ['0'], '1': ['1'] },
    width: 1,
    kind: 'mealy',
    patterns: [
      { seq: '010', out: '10' },
      { seq: '00', out: '01' },
    ],
  });
  return entry(
    {
      n: 6,
      title: 'Due sequenze sul bit x: 010 e 00',
      difficulty: 2,
      inputs: ['x'],
      outputs: ['z1', 'z0'],
      encoding: { A: '00', B: '01', C: '11' },
      ffTypes: ['T', 'D'],
      combinational: 'gates',
      statement: `Una rete sequenziale sincrona riceve un bit \`x\` per ciclo di clock e ha due uscite:
- \`z1\` = 1 nel ciclo in cui l'ultimo bit completa la sequenza **010**;
- \`z0\` = 1 nel ciclo in cui l'ultimo bit completa la sequenza **00**.

Le sovrapposizioni sono ammesse, anche tra le due sequenze (per esempio 0 0 0 dà \`z0\` = 1 due volte).

Progetta la rete come **automa di Mealy**. Flip-flop richiesti: **T** per il bit di stato più significativo e **D** per l'altro; parte combinatoria a **porte logiche**.`,
    },
    r,
    r.ref,
  );
})();

const e07 = (() => {
  const r = recognizer({
    codes: { '0': ['0'], '1': ['1'] },
    width: 1,
    kind: 'moore',
    patterns: [{ seq: '101', out: '1' }],
  });
  return entry(
    {
      n: 7,
      title: 'Uscita ritardata dopo 101',
      difficulty: 2,
      inputs: ['x'],
      outputs: ['z'],
      encoding: { A: '00', B: '01', C: '11', D: '10' },
      ffTypes: ['JK', 'T'],
      combinational: 'rom',
      statement: `Una rete sequenziale sincrona riceve un bit \`x\` per ciclo di clock. L'uscita \`z\` dipende solo dallo stato: vale 1 quando gli ultimi tre bit ricevuti sono **101** (le sovrapposizioni sono ammesse) e vale 0 negli altri casi, compreso lo stato iniziale.

Progetta la rete come **automa di Moore**. Flip-flop richiesti: **JK** per il bit di stato più significativo e **T** per l'altro; la parte combinatoria è una **ROM**.`,
    },
    r,
    r.ref,
  );
})();

const e08 = (() => {
  const a = windowAutomaton({
    reps: { A: [1, 1], B: [0, 1], C: [1, 0], D: [0, 0] },
    cls: (x, y) =>
      (({ '11': 'A', '01': 'B', '10': 'C', '00': 'D' }) as Record<string, string>)[`${x}${y}`]!,
    initial: 'A',
    width: 1,
    out: (a, b, x, y) => (ca2(a, x) * ca2(b, y) === 0 ? '1' : '0'),
    notes: {
      A: 'ultimi bit di x e y entrambi 1 (anche stato iniziale: nessun dato, uscita sempre 0)',
      B: 'ultimo bit di x = 0, di y = 1',
      C: 'ultimo bit di x = 1, di y = 0',
      D: 'ultimi bit di x e y entrambi 0',
    },
  });
  const ref = windowRef(1, (xp, x, yp, y) => [ca2(xp, x) * ca2(yp, y) === 0 ? 1 : 0]);
  return entry(
    {
      n: 8,
      title: 'Prodotto nullo su due flussi seriali',
      difficulty: 2,
      inputs: ['x', 'y'],
      outputs: ['z'],
      encoding: { A: '00', B: '01', C: '10', D: '11' },
      ffTypes: ['T', 'JK'],
      combinational: 'gates',
      statement: `Due linee seriali portano a ogni ciclo di clock un bit ciascuna, \`x\` e \`y\`. Gli **ultimi due bit** ricevuti su ciascuna linea (il penultimo è il più significativo) formano un numero di 2 bit in **complemento a 2**: sia X il numero formato dagli ultimi due bit di \`x\`, e Y quello di \`y\`.

L'uscita \`z\` vale 1 se il prodotto X · Y è **uguale a zero**, e 0 altrimenti. Nel primo ciclo, quando c'è un solo bit per linea, \`z\` = 0.

Progetta la rete come **automa di Mealy**. Flip-flop richiesti: **T** per il bit di stato più significativo e **JK** per l'altro; parte combinatoria a **porte logiche**.`,
    },
    a,
    ref,
  );
})();

const e09 = (() => {
  const a = windowAutomaton({
    reps: { A: [1, 0], B: [0, 0], C: [0, 1], D: [1, 1] },
    cls: (x, y) =>
      (({ '10': 'A', '00': 'B', '01': 'C', '11': 'D' }) as Record<string, string>)[`${x}${y}`]!,
    initial: 'A',
    width: 1,
    out: (a, b, x, y) => (ms(a, x) > ms(b, y) ? '1' : '0'),
    notes: {
      A: 'inizio, oppure ultimi bit x = 1 e y = 0 (uscita sempre 0)',
      B: 'ultimi bit di x e y entrambi 0',
      C: 'ultimo bit di x = 0, di y = 1',
      D: 'ultimi bit di x e y entrambi 1',
    },
  });
  const ref = windowRef(1, (xp, x, yp, y) => [ms(xp, x) > ms(yp, y) ? 1 : 0]);
  return entry(
    {
      n: 9,
      title: 'Confronto tra due valori in modulo e segno',
      difficulty: 2,
      inputs: ['x', 'y'],
      outputs: ['z'],
      encoding: { A: '00', B: '01', C: '10', D: '11' },
      ffTypes: ['SR', 'T'],
      combinational: 'gates',
      statement: `Due linee seriali portano a ogni ciclo di clock un bit ciascuna, \`x\` e \`y\`. Gli **ultimi due bit** ricevuti su ciascuna linea (il penultimo è il bit di segno, l'ultimo il modulo) formano un numero in **modulo e segno** su 2 bit: sia X il valore formato dagli ultimi due bit di \`x\`, e Y quello di \`y\` (ricorda che 10 e 00 valgono entrambi zero).

L'uscita \`z\` vale 1 se X è **strettamente maggiore** di Y, e 0 altrimenti. Nel primo ciclo, con un solo bit per linea, \`z\` = 0.

Progetta la rete come **automa di Mealy**. Flip-flop richiesti: **SR** per il bit di stato più significativo e **T** per l'altro; parte combinatoria a **porte logiche**.`,
    },
    a,
    ref,
  );
})();

const e10 = (() => {
  const L: [string, string, string] = ['K', 'L', 'M'];
  const r = recognizer({
    codes: ALPHA3(L),
    width: 2,
    kind: 'mealy',
    patterns: [
      { seq: 'LKL', out: '10' },
      { seq: 'KMK', out: '01' },
    ],
  });
  return entry(
    {
      n: 10,
      title: 'Due sequenze di tre simboli',
      difficulty: 3,
      inputs: ['x1', 'x0'],
      outputs: ['z1', 'z0'],
      encoding: { A: '000', B: '001', C: '010', D: '011', E: '100' },
      ffTypes: ['T', 'JK', 'SR'],
      combinational: 'gates',
      statement: `Una rete sequenziale sincrona riceve a ogni ciclo un simbolo di ${alphaText(L)}.

Ha due uscite:
- \`z1\` = 1 nel ciclo in cui gli ultimi tre simboli sono **L K L**;
- \`z0\` = 1 nel ciclo in cui gli ultimi tre simboli sono **K M K**.

Le sovrapposizioni sono ammesse (anche tra le due sequenze). Tra i codici di M, 10 e 11 devono comportarsi allo stesso modo.

Progetta la rete come **automa di Mealy**. Flip-flop richiesti, dal bit di stato più significativo al meno significativo: **T**, **JK**, **SR**; parte combinatoria a **porte logiche**. Scegli tu la codifica degli stati e giustificala in modo che i codici non usati diventino *don't care*.`,
    },
    r,
    r.ref,
  );
})();

const e11 = (() => {
  const r = recognizer({
    codes: { '0': ['0'], '1': ['1'] },
    width: 1,
    kind: 'moore',
    patterns: [{ seq: '1001', out: '1' }],
  });
  return entry(
    {
      n: 11,
      title: 'Segnalazione di stato per la sequenza 1001',
      difficulty: 3,
      inputs: ['x'],
      outputs: ['z'],
      encoding: { A: '000', B: '001', C: '011', D: '010', E: '110' },
      ffTypes: ['D', 'JK', 'T'],
      combinational: 'rom',
      statement: `Una rete sequenziale sincrona riceve un bit \`x\` per ciclo di clock. L'uscita \`z\` è associata allo stato: vale 1 quando gli ultimi quattro bit ricevuti sono **1001** (le sovrapposizioni sono ammesse, per esempio 1 0 0 1 0 0 1) e 0 altrimenti, compreso lo stato iniziale.

Progetta la rete come **automa di Moore**. Flip-flop richiesti, dal bit di stato più significativo al meno significativo: **D**, **JK**, **T**; la parte combinatoria è una **ROM**.`,
    },
    r,
    r.ref,
  );
})();

const e12 = (() => {
  const a = windowAutomaton({
    reps: { I: null, E: [0, 0], P: [1, 0], Q: [0, 1] },
    cls: (x, y) => (x === y ? 'E' : x === 1 ? 'P' : 'Q'),
    initial: 'I',
    width: 2,
    out: (a, b, x, y) => {
      const d = ca2(a, x) - ca2(b, y);
      return `${d < 0 ? 1 : 0}${Math.abs(d) === 1 ? 1 : 0}`;
    },
    notes: {
      I: 'stato iniziale: nessun bit precedente (uscite 00)',
      E: 'ultimi bit di x e y uguali tra loro',
      P: 'ultimo bit di x = 1, di y = 0',
      Q: 'ultimo bit di x = 0, di y = 1',
    },
  });
  const ref = windowRef(2, (xp, x, yp, y) => {
    const d = ca2(xp, x) - ca2(yp, y);
    return [d < 0 ? 1 : 0, Math.abs(d) === 1 ? 1 : 0];
  });
  return entry(
    {
      n: 12,
      title: 'Confronto in complemento a 2 con due uscite',
      difficulty: 3,
      inputs: ['x', 'y'],
      outputs: ['z1', 'z0'],
      encoding: { I: '00', E: '01', P: '10', Q: '11' },
      ffTypes: ['JK', 'T'],
      combinational: 'gates',
      statement: `Due linee seriali portano a ogni ciclo di clock un bit ciascuna, \`x\` e \`y\`. Gli **ultimi due bit** ricevuti su ciascuna linea (il penultimo è il più significativo) formano un numero di 2 bit in **complemento a 2**: X per \`x\`, Y per \`y\`.

Uscite:
- \`z1\` = 1 se X < Y;
- \`z0\` = 1 se la differenza tra i due numeri vale esattamente 1 in valore assoluto, cioè |X − Y| = 1.

Nel primo ciclo, con un solo bit per linea, entrambe le uscite valgono 0.

Progetta la rete come **automa di Mealy**. Flip-flop richiesti: **JK** per il bit di stato più significativo e **T** per l'altro; parte combinatoria a **porte logiche**. Nota: la differenza non va calcolata con un sottrattore, ma ragionando sui casi dello stato.`,
    },
    a,
    ref,
  );
})();

export const E1_SPECS: E1Spec[] = [e01, e02, e03, e04, e05, e06, e07, e08, e09, e10, e11, e12];

export const E1_ENTRIES: BankEntry[] = E1_SPECS.map(({ spec }) =>
  lazyBank(
    {
      id: spec.id,
      title: spec.title,
      examType: 'E1',
      rubricId: 'E1',
      difficulty: spec.difficulty,
      points: spec.points ?? 7,
      topics: [
        ...new Set<TopicId>([
          'seq.synth',
          spec.fsm.kind === 'moore' ? 'fsm.moore' : 'fsm.mealy',
          'ff.excit',
          'min.kmap',
          'min.dc',
          ...(spec.combinational === 'rom' ? (['msi.rom'] as TopicId[]) : []),
          ...(spec.topics ?? []),
        ]),
      ],
    },
    () => ({
      ...buildSeqSynthesis(spec),
      originality: 'ok',
      inspiredBy: INSPIRED,
    }),
  ),
);
