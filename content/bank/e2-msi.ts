// Banca curata: sintesi combinatoria con realizzazione MUX / ROM / PLA (tipologia E2).
// Tavole e forme minime sono calcolate dal motore (`buildSynthesis`), che verifica anche
// che lo schema realizzi la funzione su tutte le righe non don't care. I valori citati negli
// `steps` (residui, numero di MUX, parole ROM, prodotti PLA) sono riverificati in `e2-msi.test.ts`.
// Ingressi: il primo della lista è il bit più significativo dell'indice di riga.

import type { Difficulty } from '../../src/engine/exercise';
import type { TopicId } from '../../src/engine/grading';
import type { Netlist, Step, Tri } from '../../src/engine/types';
import { buildSynthesis } from '../../src/generators/synthesis';
import { lazyBank, type BankEntry } from './types';

const INSPIRED = 'tipologia E2 (esami Massini 2025–2026)';
const E2_TOPICS: TopicId[] = ['comb.synth', 'min.kmap', 'min.sop', 'min.pos'];

function make(spec: {
  n: number;
  title: string;
  statement: string;
  difficulty: Difficulty;
  inputs: string[];
  outputs: string[];
  fn: (row: number) => Tri[];
  realization: {
    prompt: string;
    netlist: Netlist;
    steps: Step[];
    topics: string[];
    fixedSelect?: boolean;
  };
}): BankEntry {
  const { n, ...rest } = spec;
  const id = `bank:e2-${String(n).padStart(2, '0')}`;
  return lazyBank(
    {
      id,
      title: spec.title,
      examType: 'E2',
      rubricId: 'E2',
      difficulty: spec.difficulty,
      points: 5,
      topics: E2_TOPICS,
    },
    () => ({
      ...buildSynthesis({ id, points: 5, ...rest }),
      originality: 'ok',
      inspiredBy: INSPIRED,
    }),
  );
}

const b = (v: boolean): Tri => (v ? 1 : 0);

// 11 – Pressa con chiave e modo (facile): MUX 4-a-1, selettori K, M; residui 0, 0, S, S'
const e11 = make({
  n: 11,
  title: 'Pressa con chiave e modo di lavoro',
  difficulty: 1,
  inputs: ['K', 'M', 'S'],
  outputs: ['A'],
  statement: `Una pressa industriale è comandata da una piccola logica combinatoria.

**Ingressi** (un bit ciascuno)
- \`K\`: 1 se la chiave di abilitazione è inserita.
- \`M\`: modo di lavoro (0 = normale, 1 = svuotamento).
- \`S\`: 1 se il sensore di presenza vede un pezzo sotto la pressa.

**Uscita**
- \`A\`: 1 se la pressa va azionata.

**Regole**
- Senza chiave la pressa non si aziona mai.
- Con la chiave e in modo normale la pressa si aziona quando il sensore vede un pezzo.
- Con la chiave e in modo svuotamento si aziona quando il sensore non vede alcun pezzo.

Scrivi la tavola di verità (righe nell'ordine \`K M S\`, con \`K\` bit più significativo), ricava le forme SOP e POS minime di \`A\` e realizza \`A\` con **un solo MUX 4-a-1** (più eventuali NOT), scegliendo i selettori.`,
  fn: (row) => {
    const K = (row >> 2) & 1;
    const M = (row >> 1) & 1;
    const S = row & 1;
    return [b(K === 1 && (M === 0 ? S === 1 : S === 0))];
  },
  realization: {
    prompt:
      'Realizza `A` con un solo MUX 4-a-1 (puoi usare NOT sui dati). Indica i selettori, i dati d0…d3 e disegna lo schema.',
    topics: ['msi.mux'],
    steps: [
      {
        label: 'Selettori scelti',
        value: 'K, M',
        note: 'Con K e M come selettori resta libera S. Due combinazioni danno la costante 0 e nessun dato richiede più di una NOT.',
      },
      {
        label: 'Residui rispetto a S',
        value: "d0=0, d1=0, d2=S, d3=S'",
        note: "Per ogni combinazione dei selettori si confrontano i valori di A con S = 0 e S = 1: (0,0) dà 0, (0,1) dà S, (1,0) dà S'.",
      },
      { label: 'Componenti', value: '1 MUX 4-a-1 + 1 NOT' },
    ],
    netlist: {
      inputs: ['K', 'M', 'S'],
      outputs: ['A'],
      components: [
        { kind: 'gate', id: 'N1', type: 'not', inputs: ['S'], output: 'nS' },
        { kind: 'mux', id: 'MUX', select: ['K', 'M'], data: ['0', '0', 'S', 'nS'], output: 'A' },
      ],
    },
  },
});

// 12 – Pompa di un serbatoio (difficile): MUX 8-a-1, selettori L2 L1 L0; residui 1,1,E',E',E',E,E,0
const e12 = make({
  n: 12,
  title: 'Pompa di un serbatoio con controlavaggio',
  difficulty: 3,
  inputs: ['L2', 'L1', 'L0', 'E'],
  outputs: ['P'],
  statement: `Una pompa riempie un serbatoio la cui altezza dell'acqua è misurata da un sensore con 8 livelli.

**Ingressi**
- \`L2 L1 L0\`: livello misurato in binario senza segno (\`L2\` bit più significativo), da 0 (vuoto) a 7 (pieno).
- \`E\`: 1 se il filtro è in fase di controlavaggio.

**Uscita**
- \`P\`: 1 se la pompa è accesa.

**Regole**
- Ai livelli 0 e 1 la pompa è sempre accesa.
- Ai livelli da 2 a 4 la pompa è accesa solo se il filtro non è in controlavaggio.
- Ai livelli 5 e 6 la pompa è accesa solo se il filtro è in controlavaggio.
- Al livello 7 la pompa è spenta.

Scrivi la tavola di verità (righe nell'ordine \`L2 L1 L0 E\`), ricava le forme SOP e POS minime di \`P\` e realizza \`P\` con **un solo MUX 8-a-1**.`,
  fn: (row) => {
    const L = row >> 1;
    const E = row & 1;
    if (L <= 1) return [1];
    if (L <= 4) return [b(E === 0)];
    if (L <= 6) return [b(E === 1)];
    return [0];
  },
  realization: {
    prompt:
      'Realizza `P` con un solo MUX 8-a-1 usando `L2, L1, L0` come selettori. Scrivi i residui d0…d7 e disegna lo schema.',
    fixedSelect: true,
    topics: ['msi.mux'],
    steps: [
      {
        label: 'Selettori scelti',
        value: 'L2, L1, L0',
        note: 'Un MUX 8-a-1 ha 3 selettori, quindi resta libera una sola variabile; scegliere i tre bit del livello rende ogni coppia di righe (E = 0, E = 1) un unico residuo.',
      },
      {
        label: 'Residui rispetto a E',
        value: "d0=1, d1=1, d2=E', d3=E', d4=E', d5=E, d6=E, d7=0",
        note: "I livelli 0–1 danno (1,1) → 1; 2–4 danno (1,0) → E'; 5–6 danno (0,1) → E; 7 dà (0,0) → 0. Il complemento E' compare più volte ma basta una sola NOT.",
      },
      { label: 'Componenti', value: '1 MUX 8-a-1 + 1 NOT' },
    ],
    netlist: {
      inputs: ['L2', 'L1', 'L0', 'E'],
      outputs: ['P'],
      components: [
        { kind: 'gate', id: 'N1', type: 'not', inputs: ['E'], output: 'nE' },
        {
          kind: 'mux',
          id: 'MUX',
          select: ['L2', 'L1', 'L0'],
          data: ['1', '1', 'nE', 'nE', 'nE', 'E', 'E', '0'],
          output: 'P',
        },
      ],
    },
  },
});

// 13 – Resistenza di un forno (facile): numero minimo di MUX 2-a-1 = 2
const e13 = make({
  n: 13,
  title: 'Resistenza di un forno',
  difficulty: 1,
  inputs: ['T', 'M', 'U'],
  outputs: ['R'],
  statement: `La resistenza di un forno viene accesa da una logica combinatoria.

**Ingressi**
- \`T\`: 1 se l'interruttore generale è chiuso.
- \`M\`: 1 se l'operatore ha richiesto il riscaldamento manuale.
- \`U\`: 1 se il termostato misura una temperatura sotto la soglia.

**Uscita**
- \`R\`: 1 se la resistenza è accesa.

**Regole**
- Se l'interruttore generale è aperto la resistenza è spenta.
- Altrimenti la resistenza è accesa se c'è la richiesta manuale oppure se la temperatura è sotto soglia.

Scrivi la tavola di verità (righe nell'ordine \`T M U\`), ricava le forme SOP e POS minime di \`R\` e realizza \`R\` con il **numero minimo di MUX 2-a-1** (le NOT non si contano).`,
  fn: (row) => {
    const T = (row >> 2) & 1;
    const M = (row >> 1) & 1;
    const U = row & 1;
    return [b(T === 1 && (M === 1 || U === 1))];
  },
  realization: {
    prompt:
      'Realizza `R` con il numero minimo di MUX 2-a-1 (selettori, dati costanti o variabili; le NOT sono libere). Disegna lo schema e dichiara quanti MUX usi.',
    topics: ['msi.mux'],
    steps: [
      {
        label: 'Espansione di Shannon rispetto a T',
        value: 'R = T ? (M + U) : 0',
        note: 'Con T = 0 la funzione vale 0; con T = 1 resta M + U, che è una funzione di due variabili e richiede a sua volta un MUX: M ? 1 : U.',
      },
      {
        label: 'Numero minimo di MUX 2-a-1',
        value: '2',
        note: "Un solo MUX ha dati costanti o letterali e un solo selettore: non può esprimere una funzione che dipende da tre variabili in modo essenziale. Due MUX sono sufficienti (uno annidato come dato dell'altro), quindi 2 è il minimo.",
      },
    ],
    netlist: {
      inputs: ['T', 'M', 'U'],
      outputs: ['R'],
      components: [
        { kind: 'mux', id: 'M1', select: ['M'], data: ['U', '1'], output: 'w' },
        { kind: 'mux', id: 'M2', select: ['T'], data: ['0', 'w'], output: 'R' },
      ],
    },
  },
});

// 14 – Selettore di sorgente audio (media): numero minimo di MUX 2-a-1 = 3
const e14 = make({
  n: 14,
  title: 'Selettore di sorgente audio',
  difficulty: 2,
  inputs: ['S1', 'S0', 'A', 'B'],
  outputs: ['Y'],
  statement: `Un mixer invia in uscita un segnale a 1 bit scelto da un selettore a due bit.

**Ingressi**
- \`S1 S0\`: selettore (\`S1\` bit più significativo).
- \`A\`, \`B\`: due segnali di ingresso a 1 bit.

**Uscita**
- \`Y\`: segnale inviato in uscita.

**Regole**
- \`S1 S0\` = 00: \`Y\` è uguale ad \`A\`.
- \`S1 S0\` = 01: \`Y\` è uguale a \`B\`.
- \`S1 S0\` = 10: \`Y\` è l'inverso di \`A\` (inversione di fase).
- \`S1 S0\` = 11: \`Y\` vale sempre 1 (tono fisso).

Scrivi la tavola di verità (righe nell'ordine \`S1 S0 A B\`), ricava le forme SOP e POS minime di \`Y\` e realizza \`Y\` con il **numero minimo di MUX 2-a-1** (le NOT non si contano).`,
  fn: (row) => {
    const s = row >> 2;
    const A = (row >> 1) & 1;
    const B = row & 1;
    if (s === 0) return [b(A === 1)];
    if (s === 1) return [b(B === 1)];
    if (s === 2) return [b(A === 0)];
    return [1];
  },
  realization: {
    prompt:
      'Realizza `Y` con il numero minimo di MUX 2-a-1 (le NOT sono libere). Disegna lo schema e giustifica il numero di MUX.',
    topics: ['msi.mux'],
    steps: [
      {
        label: 'Espansione di Shannon rispetto a S1',
        value: "Y = S1 ? (S0 ? 1 : A') : (S0 ? B : A)",
        note: 'I due cofattori rispetto a S1 sono funzioni di S0, A, B: ciascuno è realizzabile con un solo MUX che ha S0 come selettore e dati letterali o costanti.',
      },
      {
        label: 'Numero minimo di MUX 2-a-1',
        value: '3',
        note: "Con due soli MUX il secondo riceverebbe l'uscita del primo su un ingresso dati o sul selettore, e tutti gli altri ingressi sarebbero letterali o costanti: provando tutte queste combinazioni nessuna riproduce Y. Tre MUX bastano, quindi 3 è il minimo.",
      },
    ],
    netlist: {
      inputs: ['S1', 'S0', 'A', 'B'],
      outputs: ['Y'],
      components: [
        { kind: 'gate', id: 'N1', type: 'not', inputs: ['A'], output: 'nA' },
        { kind: 'mux', id: 'M1', select: ['S0'], data: ['A', 'B'], output: 'w0' },
        { kind: 'mux', id: 'M2', select: ['S0'], data: ['nA', '1'], output: 'w1' },
        { kind: 'mux', id: 'M3', select: ['S1'], data: ['w0', 'w1'], output: 'Y' },
      ],
    },
  },
});

// 15 – Controllo di una parola di 3 bit (media): ROM 8 x 3
const fn15 = (row: number): Tri[] => {
  const ones = (row & 1) + ((row >> 1) & 1) + ((row >> 2) & 1);
  return [b(ones >= 2), b(ones % 2 === 1), b(ones === 0 || ones === 3)];
};
const e15 = make({
  n: 15,
  title: 'Controllo di una parola di tre bit',
  difficulty: 2,
  inputs: ['R2', 'R1', 'R0'],
  outputs: ['M', 'P', 'Q'],
  statement: `Un registro a 3 bit viene controllato da un circuito che produce tre segnali di stato.

**Ingressi**
- \`R2 R1 R0\`: contenuto del registro (\`R2\` bit più significativo).

**Uscite**
- \`M\`: 1 se la maggioranza dei bit del registro vale 1.
- \`P\`: 1 se il numero di bit a 1 è dispari.
- \`Q\`: 1 se i tre bit sono tutti uguali tra loro.

Scrivi la tavola di verità (righe nell'ordine \`R2 R1 R0\`), ricava le forme SOP e POS minime di \`M\`, \`P\` e \`Q\` e realizza le tre uscite con una **ROM**.`,
  fn: fn15,
  realization: {
    prompt:
      'Realizza le tre uscite con una ROM: indica la dimensione (parole × bit) e il contenuto di ogni parola, poi disegna lo schema.',
    topics: ['msi.rom'],
    steps: [
      {
        label: 'Dimensione della ROM',
        value: '8 parole × 3 bit',
        note: "Gli ingressi sono 3, quindi la ROM ha 2^3 = 8 parole; ogni parola ha un bit per uscita, nell'ordine M P Q.",
      },
      {
        label: 'Contenuto (indirizzo R2 R1 R0 → parola M P Q)',
        value: 'w0=001, w1=010, w2=010, w3=100, w4=010, w5=100, w6=100, w7=111',
        note: 'Ogni parola è la riga corrispondente della tavola di verità: nessuna minimizzazione è necessaria.',
      },
    ],
    netlist: {
      inputs: ['R2', 'R1', 'R0'],
      outputs: ['M', 'P', 'Q'],
      components: [
        {
          kind: 'rom',
          id: 'ROM',
          address: ['R2', 'R1', 'R0'],
          words: Array.from({ length: 8 }, (_, r) => fn15(r).join('')),
          outputs: ['M', 'P', 'Q'],
        },
      ],
    },
  },
});

// 16 – Due serbatoi (difficile): PLA a 2 uscite con un prodotto condiviso
const e16 = make({
  n: 16,
  title: 'Confronto fra i livelli di due serbatoi',
  difficulty: 3,
  inputs: ['A1', 'A0', 'B1', 'B0'],
  outputs: ['P', 'S'],
  statement: `Un impianto ha due serbatoi, A e B, e ne confronta i livelli.

**Ingressi**
- \`A1 A0\`: livello del serbatoio A in binario senza segno (\`A1\` più significativo). Il serbatoio A ha solo i livelli 0, 1, 2: la combinazione 11 non si presenta (uscite don't care).
- \`B1 B0\`: livello del serbatoio B, da 0 a 3 (\`B1\` più significativo).

**Uscite**
- \`P\`: 1 se la pompa di travaso da A verso B va accesa, cioè se il livello di A è maggiore di quello di B.
- \`S\`: 1 se la spia di squilibrio è accesa, cioè se i due livelli sono diversi.

Scrivi la tavola di verità (righe nell'ordine \`A1 A0 B1 B0\`), ricava le forme SOP e POS minime di \`P\` e \`S\` e realizza le due uscite con **una PLA**.`,
  fn: (row) => {
    const A = row >> 2;
    const B = row & 3;
    if (A === 3) return ['-', '-'];
    return [b(A > B), b(A !== B)];
  },
  realization: {
    prompt:
      'Realizza `P` e `S` con una PLA a 2 uscite usando le SOP minime e condividendo i prodotti comuni. Indica i prodotti del piano AND e il piano OR, poi disegna lo schema.',
    topics: ['msi.pla'],
    steps: [
      {
        label: 'Prodotti del piano AND',
        value: '1-0- | -100 | -0-1 | -1-0 | 0-1-',
        note: "I prodotti sono nell'ordine A1 A0 B1 B0. Il prodotto 1-0- (A1·B1') compare sia nella SOP di P sia in quella di S: nella PLA è un'unica riga del piano AND, usata da entrambe le uscite. In totale 5 prodotti distinti invece di 2 + 4 = 6.",
      },
      {
        label: 'Piano OR',
        value: 'P = prodotti 0, 1; S = prodotti 0, 2, 3, 4',
        note: 'Gli indici sono quelli del piano AND (si parte da 0).',
      },
    ],
    netlist: {
      inputs: ['A1', 'A0', 'B1', 'B0'],
      outputs: ['P', 'S'],
      components: [
        {
          kind: 'pla',
          id: 'PLA',
          inputs: ['A1', 'A0', 'B1', 'B0'],
          andPlane: ['1-0-', '-100', '-0-1', '-1-0', '0-1-'],
          orPlane: [
            [0, 1],
            [0, 2, 3, 4],
          ],
          outputs: ['P', 'S'],
        },
      ],
    },
  },
});

export const E2_MSI_ENTRIES: BankEntry[] = [e11, e12, e13, e14, e15, e16];
