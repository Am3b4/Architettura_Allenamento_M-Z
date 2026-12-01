// Pure TypeScript generator of worked solutions containing exactly one authentic exam error.
// Zero UI, DOM, storage, or generator dependencies.

import {
  canonical,
  formatBool,
  fromPatterns,
  functionFromTable,
  parseBool,
  toNand,
  truthTable,
} from './bool';
import type { TopicId } from './grading';
import { encodeHalf, encodeHalfWith, formatHex, halfRoundingDetail } from './ieee754';
import { minimizeSop } from './minimize';
import { invertBits, rippleCarryAdd, toBits } from './numbers';

export type SpotCategory = 'ieee' | 'ca2' | 'bool' | 'kmap' | 'seq' | 'reg';

export const SPOT_CATEGORIES: { id: SpotCategory; label: string; exam: string }[] = [
  { id: 'ieee', label: 'IEEE 754', exam: 'E5' },
  { id: 'ca2', label: 'Complemento a 2', exam: 'E6-bis' },
  { id: 'bool', label: 'Algebra di Boole', exam: 'E6' },
  { id: 'kmap', label: 'Mappe K e sintesi', exam: 'E2/E4' },
  { id: 'seq', label: 'Flip-flop e automi', exam: 'E1/E3' },
  { id: 'reg', label: 'Registri e contatori', exam: 'P2' },
];

export interface SpotStep {
  label: string;
  content: string;
}

export interface SpotCase {
  id: string;
  seed: number;
  category: SpotCategory;
  examBadge: string;
  title: string;
  statement: string;
  steps: SpotStep[];
  buggyStepIndex: number;
  errorTitle: string;
  explanation: string;
  correction: string;
  theoryTopic: TopicId;
}

interface MiniRng {
  int(min: number, max: number): number;
  pick<T>(xs: readonly T[]): T;
}

function makeRng(seed: number): MiniRng {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const int = (min: number, max: number) => min + Math.floor(next() * (max - min + 1));
  return {
    int,
    pick: (xs) => xs[int(0, xs.length - 1)]!,
  };
}

function binFixed(n: number, bits: number): string {
  return n.toString(2).padStart(bits, '0');
}

function mustBits(value: number, bits: number, enc: 'unsigned' | 'twosComplement'): string {
  const res = toBits(value, bits, enc);
  if (!res.ok) throw new Error(res.error);
  return res.value;
}

function genIeee(r: MiniRng, seed: number): SpotCase {
  const variant = r.int(0, 2);
  if (variant === 0) {
    const val = r.pick([19, 27, -21, 35, -42, 13, 100, -12]);
    const ok = encodeHalf(val);
    const bad = encodeHalfWith(val, { bias: 16 });
    const norm = ok.steps.find((s) => s.label === 'Forma normalizzata')?.value ?? '';
    return {
      id: `spot:ieee:0:${seed}`,
      seed,
      category: 'ieee',
      examBadge: 'E5',
      title: 'Codifica IEEE 754 half-precision',
      statement: `Codifica il numero decimale **${val}** in IEEE 754 half-precision (16 bit).`,
      steps: [
        { label: 'Segno', content: `${val < 0 ? 'Negativo' : 'Positivo'} → s = ${ok.fields.sign}` },
        { label: 'Forma binaria normalizzata', content: norm },
        {
          label: 'Esponente con bias',
          content: `e + 16 = ${parseInt(bad.fields.exponent, 2)} → E = ${bad.fields.exponent}`,
        },
        { label: 'Mantissa e risultato', content: `M = ${ok.fields.mantissa} → ${bad.hex}` },
      ],
      buggyStepIndex: 2,
      errorTitle: 'Bias errato (16 invece di 15)',
      explanation:
        'Nel formato IEEE 754 half-precision (5 bit per l’esponente), il bias è 2^(5−1) − 1 = 15, non 16.',
      correction: `Bisogna sommare +15 all’esponente: E corretto = ${ok.fields.exponent}, risultato ${ok.hex}.`,
      theoryTopic: 'num.ieee754.encode',
    };
  }

  if (variant === 1) {
    const val = r.pick([27, 19, -22, 13, 45, -14]);
    const ok = encodeHalf(val);
    const bad = encodeHalfWith(val, { hiddenBitInMantissa: true });
    const norm = ok.steps.find((s) => s.label === 'Forma normalizzata')?.value ?? '';
    return {
      id: `spot:ieee:1:${seed}`,
      seed,
      category: 'ieee',
      examBadge: 'E5',
      title: 'Campo mantissa in IEEE 754 half-precision',
      statement: `Rappresenta **${val}** in IEEE 754 half-precision (16 bit, esadecimale).`,
      steps: [
        { label: 'Segno', content: `s = ${ok.fields.sign}` },
        { label: 'Forma binaria normalizzata', content: norm },
        { label: 'Esponente (bias 15)', content: `E = ${ok.fields.exponent}` },
        {
          label: 'Mantissa (10 bit) e hex',
          content: `M = ${bad.fields.mantissa} → ${bad.hex}`,
        },
      ],
      buggyStepIndex: 3,
      errorTitle: 'Bit nascosto copiato dentro la mantissa',
      explanation:
        'Nei numeri normalizzati la cifra 1 prima della virgola (1.xxx) è implicita: nel campo mantissa vanno scritti solo i bit dopo la virgola.',
      correction: `Scartando l’1 iniziale si ottiene M = ${ok.fields.mantissa} e hex ${ok.hex}.`,
      theoryTopic: 'num.ieee754.format',
    };
  }

  const candidates = [-21.76, 13.7, -7.3, 19.8, 25.4].filter((v) => halfRoundingDetail(v).differs);
  const val = r.pick(candidates);
  const ok = encodeHalf(val);
  const d = halfRoundingDetail(val);
  const expStep =
    ok.steps.find((s) => s.label === 'Esponente con bias')?.value ?? ok.fields.exponent;
  return {
    id: `spot:ieee:2:${seed}`,
    seed,
    category: 'ieee',
    examBadge: 'E5',
    title: 'Arrotondamento IEEE 754 half-precision',
    statement: `Codifica **${String(val).replace('.', ',')}** in IEEE 754 half-precision con arrotondamento standard.`,
    steps: [
      { label: 'Segno', content: `s = ${ok.fields.sign}` },
      { label: 'Esponente con bias 15', content: expStep },
      {
        label: 'Bit di guardia',
        content: `Guard = ${d.guard}, Round = ${d.round}, Sticky = ${d.sticky}`,
      },
      {
        label: 'Arrotondamento finale',
        content: `Si troncano i bit oltre il 10° → ${formatHex(d.truncBits)}`,
      },
    ],
    buggyStepIndex: 3,
    errorTitle: 'Troncamento al posto di Round-to-Nearest-Even',
    explanation:
      'Lo standard IEEE 754 usa per default l’arrotondamento al più vicino pari (RNE), non il semplice troncamento dei bit eccedenti.',
    correction: `Con G=${d.guard}, R=${d.round}, S=${d.sticky} si arrotonda per eccesso al più vicino: ${formatHex(d.rneBits)}.`,
    theoryTopic: 'num.ieee754.round',
  };
}

function genCa2(r: MiniRng, seed: number): SpotCase {
  const variant = r.int(0, 2);
  if (variant === 0) {
    const n = -r.int(5, 27);
    const mag = mustBits(-n, 6, 'unsigned');
    const ca1 = invertBits(mag);
    const ca2 = mustBits(n, 6, 'twosComplement');
    return {
      id: `spot:ca2:0:${seed}`,
      seed,
      category: 'ca2',
      examBadge: 'E6-bis',
      title: 'Codifica di un intero negativo in Ca2',
      statement: `Rappresenta **${n}** in **Complemento a 2** su **6 bit**.`,
      steps: [
        { label: 'Modulo su 6 bit', content: `|${n}| = ${-n} → ${mag}` },
        { label: 'Complemento bit a bit', content: `~(${mag}) = ${ca1}` },
        { label: 'Risultato finale in Ca2', content: `${ca1} (MSB = 1)` },
        { label: 'Intervallo 6 bit', content: '−32 ≤ n ≤ +31: rappresentabile' },
      ],
      buggyStepIndex: 2,
      errorTitle: 'Complemento a 1 al posto del Complemento a 2',
      explanation:
        'Invertire tutti i bit calcola il Complemento a 1. Per ottenere il Complemento a 2 manca sempre il passo finale (+1).',
      correction: `Sommando 1 a ${ca1} si ottiene il Ca2 corretto: ${ca2}.`,
      theoryTopic: 'num.ca2.neg',
    };
  }

  if (variant === 1) {
    const pairs: [number, number][] = [
      [15, -6],
      [20, -11],
      [-5, 18],
      [-10, 25],
      [12, -12],
    ];
    const [a, b] = r.pick(pairs);
    const ba = mustBits(a, 6, 'twosComplement');
    const bb = mustBits(b, 6, 'twosComplement');
    const rc = rippleCarryAdd(ba, bb, 0);
    return {
      id: `spot:ca2:1:${seed}`,
      seed,
      category: 'ca2',
      examBadge: 'E6-bis',
      title: 'Verifica di overflow in Ca2',
      statement: `Esegui **(${a}) + (${b})** in Complemento a 2 su **6 bit** e verifica l’overflow.`,
      steps: [
        { label: 'Operandi su 6 bit Ca2', content: `A = ${ba} (${a}), B = ${bb} (${b})` },
        { label: 'Somma su 6 bit', content: `S = ${rc.sum} (decimale ${a + b})` },
        {
          label: 'Riporti sul bit più significativo',
          content: `c_in(MSB) = ${rc.carriesIn[0]}, c_out(MSB) = ${rc.carryOut}`,
        },
        {
          label: 'Verdetto overflow',
          content: 'Poiché c_out = 1, l’operazione va in overflow.',
        },
      ],
      buggyStepIndex: 3,
      errorTitle: 'c_out = 1 scambiato per overflow in Ca2',
      explanation:
        'Il riporto uscente c_out = 1 indica overflow nei numeri naturali senza segno, NON in Ca2. In Ca2 si ha overflow solo quando c_in(MSB) ≠ c_out(MSB).',
      correction: `Qui c_in = ${rc.carriesIn[0]} e c_out = ${rc.carryOut} (uguali) e gli operandi hanno segni opposti: nessun overflow.`,
      theoryTopic: 'num.ca2.overflow',
    };
  }

  const n = -r.int(3, 15);
  const b5 = mustBits(n, 5, 'twosComplement');
  const b8 = mustBits(n, 8, 'twosComplement');
  return {
    id: `spot:ca2:2:${seed}`,
    seed,
    category: 'ca2',
    examBadge: 'E6-bis',
    title: 'Estensione del bit di segno in Ca2',
    statement: `Estendi il numero in Ca2 **${b5}** (5 bit, vale **${n}**) a **8 bit**.`,
    steps: [
      { label: 'Parola di partenza (5 bit)', content: b5 },
      { label: 'Bit di segno (MSB)', content: `MSB = ${b5[0]} (numero negativo)` },
      { label: 'Estensione a 8 bit', content: `Si antepongono 3 zeri: 000${b5}` },
      { label: 'Controllo rapida parità', content: 'Il LSB resta invariato (0/1 coerente)' },
    ],
    buggyStepIndex: 2,
    errorTitle: 'Estensione con zeri su un numero negativo in Ca2',
    explanation:
      'Anteponendo zeri (zero-extension) un numero negativo cambia segno e diventa positivo (+' +
      parseInt(b5, 2) +
      ').',
    correction: `In Ca2 si estende replicando il bit di segno (MSB = 1): ${b8}.`,
    theoryTopic: 'num.ca2.ext',
  };
}

function genBool(r: MiniRng, seed: number): SpotCase {
  const variant = r.int(0, 2);
  if (variant === 0) {
    const templates = [
      {
        expr: "(a + b')'",
        step1: "Negazione esterna sull'espressione (a + b')",
        wrong: "a' + b",
        right: "a' · b",
        why: 'Nel teorema di De Morgan, oltre a negare i singoli termini, l’operatore + (OR) deve diventare · (AND).',
      },
      {
        expr: "(a' · b)'",
        step1: "Negazione esterna sul prodotto (a' · b)",
        wrong: "a · b'",
        right: "a + b'",
        why: 'Applicando De Morgan a un prodotto negato, l’operatore · (AND) diventa + (OR).',
      },
      {
        expr: "(a' + b + c')'",
        step1: 'Complemento della somma a tre termini',
        wrong: "a + b' + c",
        right: "a · b' · c",
        why: 'De Morgan trasforma l’OR tra i tre letterali in un AND dei tre letterali complementati.',
      },
    ];
    const t = r.pick(templates);
    return {
      id: `spot:bool:0:${seed}`,
      seed,
      category: 'bool',
      examBadge: 'E6',
      title: 'Applicazione di De Morgan',
      statement: `Semplifica l’espressione booleana **${t.expr}**.`,
      steps: [
        { label: 'Espressione di partenza', content: t.expr },
        { label: 'Analisi della negazione', content: t.step1 },
        { label: 'Teorema di De Morgan', content: `${t.expr} = ${t.wrong}` },
        { label: 'Verifica involuzione', content: "(x')' = x sui letterali doppiamente negati" },
      ],
      buggyStepIndex: 2,
      errorTitle: 'De Morgan senza invertire l’operatore',
      explanation: t.why,
      correction: `Il risultato corretto è ${t.right}.`,
      theoryTopic: 'bool.alg',
    };
  }

  if (variant === 1) {
    const raw = r.pick(["ab' + cd", "a'b + bc'", "ac' + bd"]);
    const parsed = parseBool(raw);
    if (!parsed.ok) throw new Error('invalid bool template');
    const nandOk = formatBool(toNand(parsed.value));
    const terms = raw.split(' + ');
    const wrongNand =
      raw === "ab' + cd"
        ? "NAND(NAND(a, b'), NAND(c, d))"
        : raw === "a'b + bc'"
          ? "NAND(NAND(a', b), NAND(b, c'))"
          : "NAND(NAND(a, c'), NAND(b, d))";
    return {
      id: `spot:bool:1:${seed}`,
      seed,
      category: 'bool',
      examBadge: 'E6',
      title: 'Conversione in forma all-NAND',
      statement: `Converti la SOP **f = ${raw}** usando solo porte **NAND**.`,
      steps: [
        { label: 'Forma SOP iniziale', content: `f = ${raw}` },
        {
          label: 'Doppia negazione + De Morgan',
          content: `f = ((${terms[0]})' · (${terms[1]})')'`,
        },
        { label: 'Rete all-NAND', content: wrongNand },
        { label: 'Verifica uscite', content: 'Ogni livello è composto da NAND a 2 ingressi' },
      ],
      buggyStepIndex: 2,
      errorTitle: 'Inverter nudo lasciato in una rete all-NAND',
      explanation:
        'Una rete all-NAND non può usare direttamente ingressi negati come b’ se si richiedono sole porte NAND (gli inverter mancanti vanno realizzati come NAND(x, x)).',
      correction: `Sostituendo ogni negazione di ingresso con NAND(x, x): ${nandOk}.`,
      theoryTopic: 'bool.nand',
    };
  }

  const raw = r.pick(["a'b + bc'", "ab + a'c", "a'c' + bc"]);
  const vars = ['a', 'b', 'c'];
  const parsed = parseBool(raw);
  if (!parsed.ok) throw new Error('invalid bool canon template');
  const fn = functionFromTable(truthTable(parsed.value, vars));
  const canon = canonical(fn);
  return {
    id: `spot:bool:2:${seed}`,
    seed,
    category: 'bool',
    examBadge: 'E6',
    title: 'Forme canoniche (mintermini e maxtermini)',
    statement: `Ricava **Σm** e **ΠM** per **f(a,b,c) = ${raw}**.`,
    steps: [
      {
        label: 'Tavola di verità (f = 1)',
        content: `f = 1 sulle righe ${canon.minterms.join(', ')}`,
      },
      { label: 'Prima forma canonica', content: `Σm(${canon.minterms.join(', ')})` },
      { label: 'Seconda forma canonica', content: `ΠM(${canon.minterms.join(', ')})` },
      { label: 'Controllo partizione', content: '|Σm| + |ΠM| = 8 righe totali' },
    ],
    buggyStepIndex: 2,
    errorTitle: 'Scambio tra mintermini (Σm) e maxtermini (ΠM)',
    explanation:
      'I maxtermini ΠM raccolgono gli indici in cui la funzione vale 0 (il complemento dei mintermini), non gli indici in cui vale 1.',
    correction: `La forma canonica POS corretta è ΠM(${canon.maxterms.join(', ')}).`,
    theoryTopic: 'bool.canon',
  };
}

function genKmap(r: MiniRng, seed: number): SpotCase {
  const variant = r.int(0, 2);
  if (variant === 0) {
    return {
      id: `spot:kmap:0:${seed}`,
      seed,
      category: 'kmap',
      examBadge: 'E2/E4',
      title: 'Lettura della forma POS da mappa di Karnaugh',
      statement:
        'Su una mappa K per **f(a,b,c)**, un gruppo di **0** copre le due celle con **a = 1** e **b = 1** (`c` varia). Scrivi il fattore POS corrispondente.',
      steps: [
        { label: 'Scelta della forma', content: 'POS minima → si raggruppano gli zeri (0)' },
        { label: 'Variabili costanti nel gruppo', content: 'a resta fisso a 1, b resta fisso a 1' },
        { label: 'Scrittura della somma (maxtermine)', content: 'Fattore POS = (a + b)' },
        {
          label: 'Verifica su m6 (110)',
          content: 'In POS la funzione vale 0 quando il fattore si annulla',
        },
      ],
      buggyStepIndex: 2,
      errorTitle: 'Segno delle variabili invertito in POS',
      explanation:
        'Nei fattori di una POS (somma di letterali) un fattore deve valere 0 sulla cella coperta: quindi variable = 1 si scrive negata (a’), e variable = 0 si scrive diretta (a).',
      correction: "Quando a = 1 e b = 1 il fattore corretto è (a' + b'), perché 1' + 1' = 0.",
      theoryTopic: 'min.pos',
    };
  }

  if (variant === 1) {
    return {
      id: `spot:kmap:1:${seed}`,
      seed,
      category: 'kmap',
      examBadge: 'E2/E4',
      title: 'Raggruppamenti ammissibili nella K-map',
      statement:
        'Una funzione **f(a,b,c)** ha gli `1` solo nei mintermini **m(0, 1, 3)**. Ricava la SOP minima dalla mappa di Karnaugh.',
      steps: [
        {
          label: 'Mappa di Karnaugh (3 variabili)',
          content: 'Celle a 1: 000 (m0), 001 (m1), 011 (m3)',
        },
        {
          label: 'Raggruppamento scelto',
          content: 'Un unico gruppo adiacente a L di 3 celle {m0, m1, m3}',
        },
        { label: 'Verifica adiacenza Gray', content: '00, 01, 11 sono colonne consecutive' },
        { label: 'Numero letterali', content: 'Gruppo unico → 1 solo termine' },
      ],
      buggyStepIndex: 1,
      errorTitle: 'Gruppo di 3 celle (non è una potenza di 2)',
      explanation:
        'I rettangoli di una mappa di Karnaugh devono sempre avere area 2^k (1, 2, 4, 8, 16 celle): un blocco a L di 3 celle non corrisponde a nessun prodotto booleano singolo.',
      correction: "Servono due coppie da 2 celle: {m0, m1} = a'b' e {m1, m3} = a'c → a'b' + a'c.",
      theoryTopic: 'min.kmap',
    };
  }

  const fn = { vars: ['a', 'b', 'c'], on: [0, 1, 4], dc: [5] };
  const minSop = minimizeSop(fn);
  const minExpr = formatBool(fromPatterns(minSop.solutions[0]!, ['a', 'b', 'c'], 'sop'));
  return {
    id: `spot:kmap:2:${seed}`,
    seed,
    category: 'kmap',
    examBadge: 'E2',
    title: "Uso delle condizioni d’indifferenza (don't care)",
    statement:
      "Ricava la **SOP minima** di **f(a,b,c) = Σm(0, 1, 4) + d(5)** sfruttando il don't care.",
    steps: [
      { label: 'Celle a 1 e don’t care', content: '1 su m0, m1, m4; X su m5' },
      {
        label: 'Scelta copertura',
        content: "Si ignorano le X (don't care = 0): coppie {m0,m1} e {m0,m4}",
      },
      { label: 'Espressione risultante', content: "f = a'b' + b'c'" },
      { label: 'Verifica equivalenza', content: 'Corretta sui mintermini 0, 1 e 4' },
    ],
    buggyStepIndex: 1,
    errorTitle: "Don't care non sfruttato per allargare l'implicante",
    explanation:
      "Le celle '-' (don't care) possono essere incluse nei gruppi di 1 ogni volta che permettono di formare un rettangolo più grande (da 2^k a 2^(k+1)).",
    correction: `Includendo m5 nel quartetto {m0, m1, m4, m5} si elimina a e c: SOP minima = ${minExpr} (1 solo letterale).`,
    theoryTopic: 'min.dc',
  };
}

function genSeq(r: MiniRng, seed: number): SpotCase {
  const variant = r.int(0, 2);
  if (variant === 0) {
    const input = r.pick(['x ⊕ y', "x · y'", "x' + y"]);
    return {
      id: `spot:seq:0:${seed}`,
      seed,
      category: 'seq',
      examBadge: 'E3',
      title: 'Equazione di stato futuro di un flip-flop T',
      statement: `In una rete sequenziale (E3) un flip-flop di tipo **T** è alimentato da **T = ${input}**. Ricava l’equazione di stato futuro **y+**.`,
      steps: [
        { label: 'Espressione dell’ingresso', content: `T = ${input}` },
        { label: 'Equazione caratteristica del FF', content: 'FF T → y+ = T' },
        { label: 'Sostituzione', content: `y+ = ${input}` },
        { label: 'Valutazione di y', content: 'Si compila la colonna y+ per y=0 e y=1' },
      ],
      buggyStepIndex: 1,
      errorTitle: 'Flip-flop T confuso con flip-flop D',
      explanation:
        'y+ = D vale per il flip-flop D (Delay). Un flip-flop T (Toggle) mantiene lo stato quando T=0 e lo inverte quando T=1.',
      correction: `L’equazione caratteristica corretta del FF T è y+ = T ⊕ y = (${input}) ⊕ y.`,
      theoryTopic: 'ff.char',
    };
  }

  if (variant === 1) {
    return {
      id: `spot:seq:1:${seed}`,
      seed,
      category: 'seq',
      examBadge: 'E1',
      title: 'Tabella di eccitazione del flip-flop JK',
      statement:
        'Compila gli ingressi **J, K** necessari per realizzare la transizione di stato **y = 0 → y+ = 1** in una sintesi E1.',
      steps: [
        { label: 'Transizione richiesta', content: 'Stato attuale y = 0, stato futuro y+ = 1' },
        {
          label: 'Comportamenti JK che portano a 1 da 0',
          content: 'Set (JK = 10) oppure Toggle (JK = 11)',
        },
        { label: 'Sintesi nella tabella di eccitazione', content: 'J = –, K = 1' },
        { label: 'Uso dei don’t care', content: 'I – aiutano a minimizzare le K-map di J e K' },
      ],
      buggyStepIndex: 2,
      errorTitle: 'Ingressi J e K scambiati (J=–, K=1 invece di J=1, K=–)',
      explanation:
        'Da Set (10) e Toggle (11), è J a dover essere sempre 1 mentre K può essere 0 oppure 1 (indifferente). Con J=–, K=1 si otterrebbe Reset (01) quando J=0!',
      correction: 'Per la transizione 0 → 1 gli ingressi corretti sono J = 1, K = –.',
      theoryTopic: 'ff.excit',
    };
  }

  return {
    id: `spot:seq:2:${seed}`,
    seed,
    category: 'seq',
    examBadge: 'E1/E3',
    title: 'Classificazione automa di Mealy vs Moore',
    statement:
      'Dall’analisi di una rete si ottiene: dallo stato **A**, con `x = 0` si va in `A` con uscita `z = 0`, mentre con `x = 1` si va in `B` con uscita `z = 1`. Classifica l’automa.',
    steps: [
      { label: 'Transizioni dallo stato A', content: 'x=0 → A/0 · x=1 → B/1' },
      {
        label: 'Funzione dell’uscita z',
        content: 'In A l’uscita z cambia al variare dell’ingresso x',
      },
      { label: 'Tipo di automa', content: 'Automa di Moore (ogni stato ha una sola uscita fissa)' },
      { label: 'Numero di bit di stato', content: 'Con 2 stati basta 1 flip-flop' },
    ],
    buggyStepIndex: 2,
    errorTitle: 'Automa di Mealy classificato come Moore',
    explanation:
      'In un automa di Moore l’uscita z dipende esclusivamente dallo stato attuale, quindi nello stato A dovrebbe avere sempre lo stesso valore indipendentemente da x.',
    correction: 'Poiché z dipende da stato e ingresso x, si tratta di un automa di Mealy.',
    theoryTopic: 'fsm.mealy',
  };
}

function genReg(r: MiniRng, seed: number): SpotCase {
  const variant = r.int(0, 2);
  if (variant === 0) {
    const init = r.pick(['1010', '0110', '1100']);
    const si = r.pick(['1', '0']);
    const rightShift = `${si}${init.slice(0, 3)}`;
    const leftShift = `${init.slice(1)}${si}`;
    return {
      id: `spot:reg:0:${seed}`,
      seed,
      category: 'reg',
      examBadge: 'P2',
      title: 'Registro a scorrimento verso destra',
      statement: `Un registro a scorrimento **a destra** (MSB = Q3 a sinistra, LSB = Q0 a destra) contiene **${init}** con ingresso seriale **SI = ${si}**. Calcola il valore dopo 1 fronte di clock.`,
      steps: [
        { label: 'Stato iniziale Q3 Q2 Q1 Q0', content: init },
        { label: 'Ingresso seriale SI (entra da MSB)', content: `SI = ${si}` },
        { label: 'Nuovo contenuto dopo 1 clock', content: leftShift },
        {
          label: 'Bit uscente (Q0 precedente)',
          content: `Esce il bit meno significativo Q0 = ${init[3]}`,
        },
      ],
      buggyStepIndex: 2,
      errorTitle: 'Direzione di scorrimento invertita (sinistra invece di destra)',
      explanation:
        'Uno shift a destra sposta Q3→Q2→Q1→Q0 e inserisce SI in Q3 (a sinistra), scartando il bit più a destra Q0.',
      correction: `Spostando a destra e inserendo SI=${si} in testa si ottiene ${rightShift}.`,
      theoryTopic: 'reg.shift',
    };
  }

  if (variant === 1) {
    const mod = r.pick([5, 6]);
    const resetState = binFixed(mod, 3);
    const seqWrong = Array.from({ length: mod + 1 }, (_, i) => binFixed(i, 3)).join(' → ');
    const seqRight = Array.from({ length: mod }, (_, i) => binFixed(i, 3)).join(' → ');
    return {
      id: `spot:reg:1:${seed}`,
      seed,
      category: 'reg',
      examBadge: 'P2',
      title: 'Conteggio di un contatore asincrono con reset',
      statement: `Un contatore asincrono up a 3 bit (Q2 Q1 Q0) attiva il segnale asincrono **CLEAR** quando **${resetState}** (= ${mod}). Determina il modulo e la sequenza stabile.`,
      steps: [
        { label: 'Stati iniziali da 000', content: '000 → 001 → 010 → …' },
        {
          label: 'Rilevamento reset asincrono',
          content: `Una NAND rileva ${resetState} e azzera i FF`,
        },
        {
          label: 'Sequenza e modulo del contatore',
          content: `Sequenza: ${seqWrong} → 000 (modulo ${mod + 1})`,
        },
        { label: 'Azzeramento immediato', content: 'CLEAR non attende il clock successivo' },
      ],
      buggyStepIndex: 2,
      errorTitle: 'Stato transitorio di reset contato come stato stabile',
      explanation: `Lo stato ${resetState} attiva istantaneamente il CLEAR asincrono: permane solo per il breve ritardo di propagazione delle porte ed è quindi uno stato transitorio, non un valore stabile del conteggio.`,
      correction: `La sequenza stabile ha ${mod} stati (modulo ${mod}): ${seqRight} → 000.`,
      theoryTopic: 'reg.counter.async',
    };
  }

  return {
    id: `spot:reg:2:${seed}`,
    seed,
    category: 'reg',
    examBadge: 'P2',
    title: 'Clock nei contatori asincroni (ripple)',
    statement:
      "Analizza un contatore binario up **asincrono** a 3 bit: **Q0** riceve il clock principale `CLK` (fronte di salita), mentre il clock di **Q1** è collegato a `Q0'`. Stato iniziale `000`.",
    steps: [
      { label: 'Ingressi FF in modalità Toggle', content: 'T0 = T1 = T2 = 1' },
      {
        label: 'Evoluzione al 1° fronte di CLK',
        content: 'Q0 commuta (0→1) e contemporaneamente Q1 commuta (0→1) nello stesso istante',
      },
      { label: "Effetto di Q0'", content: "Quando Q0 passa da 0 a 1, Q0' scende da 1 a 0" },
      {
        label: 'Ritardo di propagazione',
        content: 'I flip-flop a valle commutano a cascata (ripple)',
      },
    ],
    buggyStepIndex: 1,
    errorTitle: 'Contatore asincrono analizzato come sincrono',
    explanation:
      "In un contatore asincrono solo Q0 vede CLK. Q1 riceve il fronte di salita su Q0' (cioè la discesa di Q0 da 1 a 0): al passaggio 0→1 di Q0, Q0' ha un fronte di discesa e Q1 NON commuta.",
    correction: 'Al 1° fronte di CLK Q0 passa a 1 mentre Q1 resta a 0 → stato 001.',
    theoryTopic: 'reg.counter',
  };
}

export function generateSpotError(seed: number, category?: SpotCategory): SpotCase {
  const r = makeRng(seed);
  const chosen: SpotCategory = category ?? r.pick(SPOT_CATEGORIES).id;
  switch (chosen) {
    case 'ieee':
      return genIeee(r, seed);
    case 'ca2':
      return genCa2(r, seed);
    case 'bool':
      return genBool(r, seed);
    case 'kmap':
      return genKmap(r, seed);
    case 'seq':
      return genSeq(r, seed);
    case 'reg':
      return genReg(r, seed);
  }
}
