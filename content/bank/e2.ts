// Banca curata: sintesi combinatoria da specifica testuale (tipologia E2, senza MUX).
// Tavole e forme minime sono calcolate dal motore (`buildSynthesis`); qui si codifica
// solo la regola del testo in `fn`. Ingressi: il primo della lista è il bit più significativo.

import type { Difficulty } from '../../src/engine/exercise';
import type { TopicId } from '../../src/engine/grading';
import type { Tri } from '../../src/engine/types';
import { buildSynthesis } from '../../src/generators/synthesis';
import { lazyBank, type BankEntry } from './types';

const INSPIRED = 'tipologia E2 (esami Massini 2025–2026)';
const E2_TOPICS: TopicId[] = ['comb.synth', 'min.kmap', 'min.sop', 'min.pos'];

function make(spec: {
  n: number;
  title: string;
  statement: string;
  difficulty: Difficulty;
  points: number;
  inputs: string[];
  outputs: string[];
  fn: (row: number) => Tri[];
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
      points: spec.points,
      topics: E2_TOPICS,
    },
    () => ({
      ...buildSynthesis({ id, ...rest }),
      originality: 'ok',
      inspiredBy: INSPIRED,
    }),
  );
}

const b = (v: boolean): Tri => (v ? 1 : 0);

// 01 – Irrigazione automatica (facile, 1 uscita)
const e01 = make({
  n: 1,
  title: 'Irrigazione automatica di una serra',
  difficulty: 1,
  points: 4,
  inputs: ['S', 'P', 'N'],
  outputs: ['I'],
  statement: `Una centralina comanda l'impianto di irrigazione di una serra.

**Ingressi** (un bit ciascuno)
- \`S\`: 1 se il terreno è secco.
- \`P\`: 1 se il sensore rileva pioggia.
- \`N\`: 1 se è notte.

**Uscita**
- \`I\`: 1 se l'impianto va acceso.

**Regole**
- Se il terreno non è secco l'impianto resta spento.
- Con terreno secco l'impianto si accende se non piove; se piove si accende solo di notte (la pioggia notturna è troppo debole).

Scrivi la tavola di verità (ordine delle righe: \`S P N\`, con \`S\` bit più significativo) e ricava le forme SOP e POS minime di \`I\`.`,
  fn: (row) => {
    const S = (row >> 2) & 1;
    const P = (row >> 1) & 1;
    const N = row & 1;
    return [b(S === 1 && (P === 0 || N === 1))];
  },
});

// 02 – Distributore automatico (facile, 1 uscita, don't care)
const e02 = make({
  n: 2,
  title: 'Distributore di bevande',
  difficulty: 1,
  points: 4,
  inputs: ['P', 'M1', 'M0'],
  outputs: ['E'],
  statement: `Un distributore vende due bevande e accetta un solo credito per volta, codificato su due bit.

**Ingressi**
- \`P\`: bevanda scelta (0 = acqua, costo 1 €; 1 = tè, costo 2 €).
- \`M1 M0\`: credito inserito in binario senza segno, con \`M1\` bit più significativo (00 = 0 €, 01 = 1 €, 10 = 2 €).

**Uscita**
- \`E\`: 1 se la bevanda può essere erogata.

**Regole**
- La bevanda viene erogata se il credito è almeno pari al costo.
- La configurazione \`M1 M0\` = 11 non è prodotta dalla gettoniera: la corrispondente uscita è non specificata (don't care).

Scrivi la tavola di verità (ordine delle righe: \`P M1 M0\`, con \`P\` bit più significativo) e ricava le forme SOP e POS minime di \`E\`.`,
  fn: (row) => {
    const P = (row >> 2) & 1;
    const credito = row & 3;
    if (credito === 3) return ['-'];
    const costo = P === 0 ? 1 : 2;
    return [b(credito >= costo)];
  },
});

// 03 – Livello batteria (facile, 2 uscite, don't care)
const e03 = make({
  n: 3,
  title: 'Spie di una batteria',
  difficulty: 1,
  points: 4,
  inputs: ['L2', 'L1', 'L0'],
  outputs: ['V', 'R'],
  statement: `Il livello di carica di un monopattino è misurato da un sensore che fornisce un valore da 0 a 5.

**Ingressi**
- \`L2 L1 L0\`: livello di carica in binario senza segno (\`L2\` è il bit più significativo).

**Uscite**
- \`V\`: spia verde. \`R\`: spia rossa.

**Regole**
- \`V\` = 1 se il livello è almeno 4.
- \`R\` = 1 se il livello è al più 1.
- I valori 6 e 7 non vengono mai prodotti dal sensore: entrambe le uscite sono non specificate (don't care).

Scrivi la tavola di verità (righe nell'ordine \`L2 L1 L0\`) e ricava le forme SOP e POS minime di \`V\` e \`R\`.`,
  fn: (row) => {
    if (row >= 6) return ['-', '-'];
    return [b(row >= 4), b(row <= 1)];
  },
});

// 04 – Giuria con voto del presidente (media, 1 uscita)
const e04 = make({
  n: 4,
  title: 'Votazione di una giuria',
  difficulty: 2,
  points: 5,
  inputs: ['P', 'A', 'B', 'C'],
  outputs: ['Y'],
  statement: `Una giuria è formata dal presidente e da tre giurati. Ogni membro esprime un voto con un bit (1 = favorevole).

**Ingressi**
- \`P\`: voto del presidente. \`A\`, \`B\`, \`C\`: voti dei tre giurati.

**Uscita**
- \`Y\`: 1 se la proposta è approvata.

**Regole**
- Il voto del presidente vale doppio, quello di ciascun giurato vale uno.
- La proposta è approvata se la somma dei voti favorevoli pesati è almeno 3 (su un totale di 5).

Scrivi la tavola di verità (righe nell'ordine \`P A B C\`, \`P\` bit più significativo) e ricava le forme SOP e POS minime di \`Y\`.`,
  fn: (row) => {
    const P = (row >> 3) & 1;
    const A = (row >> 2) & 1;
    const B = (row >> 1) & 1;
    const C = row & 1;
    return [b(2 * P + A + B + C >= 3)];
  },
});

// 05 – Termostato (media, 2 uscite, don't care)
const e05 = make({
  n: 5,
  title: 'Termostato di un ufficio',
  difficulty: 2,
  points: 5,
  inputs: ['T1', 'T0', 'W', 'O'],
  outputs: ['R', 'C'],
  statement: `Un termostato decide se accendere riscaldamento e condizionatore di un ufficio.

**Ingressi**
- \`T1 T0\`: fascia di temperatura in binario (\`T1\` più significativo): 00 = freddo, 01 = mite, 10 = caldo.
- \`W\`: 1 se una finestra è aperta.
- \`O\`: 1 se l'ufficio è occupato.

**Uscite**
- \`R\`: riscaldamento acceso. \`C\`: condizionatore acceso.

**Regole**
- Con la finestra aperta entrambi gli impianti sono spenti.
- Con finestra chiusa: \`R\` = 1 se fa freddo, oppure se la temperatura è mite e l'ufficio è occupato; \`C\` = 1 se fa caldo.
- La fascia 11 non è prodotta dal sensore: in quelle righe le uscite sono don't care.

Scrivi la tavola di verità (righe nell'ordine \`T1 T0 W O\`) e ricava le forme SOP e POS minime di \`R\` e \`C\`.`,
  fn: (row) => {
    const T = (row >> 2) & 3;
    const W = (row >> 1) & 1;
    const O = row & 1;
    if (T === 3) return ['-', '-'];
    if (W === 1) return [0, 0];
    return [b(T === 0 || (T === 1 && O === 1)), b(T === 2)];
  },
});

// 06 – Cifra BCD (media, 1 uscita, don't care)
const e06 = make({
  n: 6,
  title: 'Riconoscitore di cifre decimali',
  difficulty: 2,
  points: 5,
  inputs: ['D3', 'D2', 'D1', 'D0'],
  outputs: ['Z'],
  statement: `Un tastierino numerico invia la cifra premuta in codice BCD naturale su 4 bit.

**Ingressi**
- \`D3 D2 D1 D0\`: cifra da 0 a 9 in binario (\`D3\` bit più significativo).

**Uscita**
- \`Z\`: 1 se la cifra abilita una funzione speciale.

**Regole**
- \`Z\` = 1 per le cifre 2, 3, 4, 5, 7, 8; \`Z\` = 0 per le altre cifre.
- Le combinazioni corrispondenti a 10…15 non sono codici BCD validi e non si presentano: uscita don't care.

Scrivi la tavola di verità (righe nell'ordine \`D3 D2 D1 D0\`) e ricava le forme SOP e POS minime di \`Z\`.`,
  fn: (row) => {
    if (row >= 10) return ['-'];
    return [b([2, 3, 4, 5, 7, 8].includes(row))];
  },
});

// 07 – Biglietto del cinema (media, 1 uscita)
const e07 = make({
  n: 7,
  title: 'Sconto al cinema',
  difficulty: 2,
  points: 5,
  inputs: ['E1', 'E0', 'M', 'T'],
  outputs: ['S'],
  statement: `La cassa di un cinema stabilisce se applicare lo sconto sul biglietto.

**Ingressi**
- \`E1 E0\`: categoria dello spettatore (\`E1\` più significativo): 00 = bambino, 01 = ragazzo, 10 = adulto, 11 = senior.
- \`M\`: 1 se è martedì (giorno promozionale).
- \`T\`: 1 se lo spettatore ha la tessera fedeltà.

**Uscita**
- \`S\`: 1 se si applica lo sconto.

**Regole**
- Bambini e senior hanno sempre lo sconto.
- I ragazzi hanno lo sconto se è martedì oppure hanno la tessera.
- Gli adulti hanno lo sconto solo se è martedì e hanno la tessera.

Scrivi la tavola di verità (righe nell'ordine \`E1 E0 M T\`) e ricava le forme SOP e POS minime di \`S\`.`,
  fn: (row) => {
    const E = (row >> 2) & 3;
    const M = (row >> 1) & 1;
    const T = row & 1;
    switch (E) {
      case 0:
      case 3:
        return [1];
      case 1:
        return [b(M === 1 || T === 1)];
      default:
        return [b(M === 1 && T === 1)];
    }
  },
});

// 08 – Sasso, carta, forbice (difficile, 2 uscite, don't care)
const e08 = make({
  n: 8,
  title: 'Arbitro di sasso-carta-forbice',
  difficulty: 3,
  points: 6,
  inputs: ['A1', 'A0', 'B1', 'B0'],
  outputs: ['WA', 'WB'],
  statement: `Un circuito arbitra una partita di sasso-carta-forbice tra i giocatori A e B. Ogni mossa è codificata su due bit.

**Ingressi**
- \`A1 A0\`: mossa di A (\`A1\` più significativo). \`B1 B0\`: mossa di B (\`B1\` più significativo).
- Codifica: 00 = sasso, 01 = carta, 10 = forbice.

**Uscite**
- \`WA\`: 1 se vince A. \`WB\`: 1 se vince B. Entrambe 0 in caso di pareggio.

**Regole**
- Il sasso batte le forbici, le forbici battono la carta, la carta batte il sasso.
- La codifica 11 non è una mossa valida: se almeno un giocatore la presenta, le uscite sono don't care.

Scrivi la tavola di verità (righe nell'ordine \`A1 A0 B1 B0\`) e ricava le forme SOP e POS minime di \`WA\` e \`WB\`.`,
  fn: (row) => {
    const A = (row >> 2) & 3;
    const B = row & 3;
    if (A === 3 || B === 3) return ['-', '-'];
    // 0 sasso, 1 carta, 2 forbice: x batte y se (x - y) mod 3 = 1 (carta>sasso, forbice>carta, sasso>forbice)
    const batte = (x: number, y: number) => (x - y + 3) % 3 === 1;
    return [b(batte(A, B)), b(batte(B, A))];
  },
});

// 09 – Giudizio di un quiz (difficile, 2 uscite, don't care)
const e09 = make({
  n: 9,
  title: 'Giudizio di un quiz a punteggio',
  difficulty: 3,
  points: 6,
  inputs: ['Q3', 'Q2', 'Q1', 'Q0'],
  outputs: ['G1', 'G0'],
  statement: `Un quiz online assegna un punteggio intero da 0 a 12 e ne mostra il giudizio.

**Ingressi**
- \`Q3 Q2 Q1 Q0\`: punteggio in binario senza segno (\`Q3\` bit più significativo).

**Uscite**
- \`G1 G0\`: giudizio codificato su due bit (\`G1\` più significativo): 00 = insufficiente, 01 = sufficiente, 10 = buono, 11 = ottimo.

**Regole**
- Punteggio da 0 a 5: insufficiente. Da 6 a 8: sufficiente. Da 9 a 11: buono. 12: ottimo.
- I punteggi 13, 14 e 15 non possono presentarsi: uscite don't care.

Scrivi la tavola di verità (righe nell'ordine \`Q3 Q2 Q1 Q0\`) e ricava le forme SOP e POS minime di \`G1\` e \`G0\`.`,
  fn: (row) => {
    if (row > 12) return ['-', '-'];
    const g = row <= 5 ? 0 : row <= 8 ? 1 : row <= 11 ? 2 : 3;
    return [b((g & 2) !== 0), b((g & 1) !== 0)];
  },
});

// 10 – Convogli di una linea ferroviaria (difficile, 2 uscite, don't care)
const e10 = make({
  n: 10,
  title: 'Numero di carrozze di un regionale',
  difficulty: 3,
  points: 6,
  inputs: ['G2', 'G1', 'G0', 'F'],
  outputs: ['C1', 'C0'],
  statement: `Una linea regionale decide quante carrozze attaccare al convoglio in base al giorno e alla fascia oraria.

**Ingressi**
- \`G2 G1 G0\`: giorno della settimana in binario (\`G2\` più significativo): 0 = lunedì, …, 4 = venerdì, 5 = sabato, 6 = domenica.
- \`F\`: 1 se la corsa è in ora di punta, 0 altrimenti.

**Uscite**
- \`C1 C0\`: numero di carrozze in binario (\`C1\` più significativo), da 0 a 3.

**Regole**
- Lunedì–venerdì: 3 carrozze in ora di punta, 1 altrimenti.
- Sabato: 2 carrozze in ora di punta, 1 altrimenti.
- Domenica: 1 carrozza in ora di punta, nessuna corsa (0 carrozze) altrimenti.
- Il valore 7 di \`G2 G1 G0\` non corrisponde ad alcun giorno: uscite don't care.

Scrivi la tavola di verità (righe nell'ordine \`G2 G1 G0 F\`) e ricava le forme SOP e POS minime di \`C1\` e \`C0\`.`,
  fn: (row) => {
    const G = row >> 1;
    const F = row & 1;
    if (G === 7) return ['-', '-'];
    let carrozze: number;
    if (G <= 4) carrozze = F === 1 ? 3 : 1;
    else if (G === 5) carrozze = F === 1 ? 2 : 1;
    else carrozze = F === 1 ? 1 : 0;
    return [b((carrozze & 2) !== 0), b((carrozze & 1) !== 0)];
  },
});

export const E2_ENTRIES: BankEntry[] = [e01, e02, e03, e04, e05, e06, e07, e08, e09, e10];
