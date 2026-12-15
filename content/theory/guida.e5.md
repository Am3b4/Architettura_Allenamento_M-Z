# Guida E5 — IEEE 754 half-precision (da zero)

> Fonti: guida completa da zero per la tipologia E5 (appelli 2025–2026); teoria di riferimento: [Virgola fissa](#/teoria/num.basi/virgola-fissa), [IEEE 754 half](#/teoria/num.ieee754/formato), [Arrotondamento](#/teoria/num.ieee754/arrotondamento) e [Somma IEEE 754](#/teoria/num.ieee754/somma).

Questa guida ti porta da zero a risolvere l'esercizio **E5** sul formato **IEEE 754 half-precision** (`binary16`): passare da un numero con la virgola ai 16 bit e all'esadecimale, arrotondare con la regola **RNE**, decodificare un esadecimale e sommare o sottrarre due numeri nel formato. Le basi binarie ed esadecimali viste qui valgono anche per E6-bis.

> **In breve.** 16 bit = **1** di segno | **5** di esponente (memorizzato come E + **15**) | **10** di mantissa, cioè i bit **dopo** la virgola di 1,xxxx. L'1 davanti alla virgola (bit nascosto) non si scrive, ma va rimesso ogni volta che decodifichi o allinei.

## Partiamo da zero: cosa ti serve sapere {#da-zero}

1. **Numeri binari con la virgola**: a sinistra della virgola i pesi sono 1, 2, 4, 8, …; a destra sono ½ (0,5), ¼ (0,25), ⅛ (0,125), 1/16 (0,0625), … Esempio: 10,11<sub>2</sub> = 2 + 0,5 + 0,25 = 2,75. Vedi [Virgola fissa](#/teoria/num.basi/virgola-fissa).
2. **Esadecimale veloce**: 4 bit = 1 cifra (0–9, poi A = 10, B = 11, C = 12, D = 13, E = 14, F = 15). Si raggruppa **partendo da destra**; con 16 bit i gruppi sono esattamente quattro. Vedi [Esadecimale](#/teoria/num.ieee754/esadecimale).
3. **Notazione scientifica in base 2**: si sposta la virgola finché resta un solo 1 davanti: 1,xxxx × 2<sup>E</sup>. Esempio: 101,1<sub>2</sub> = 1,011<sub>2</sub> × 2<sup>2</sup> (virgola spostata di 2 posti a sinistra, E = +2), mentre 0,011<sub>2</sub> = 1,1<sub>2</sub> × 2<sup>−2</sup> (spostata di 2 posti a destra, E = −2).
4. **Perché esiste il bit nascosto**: in 1,xxxx davanti alla virgola c'è sempre 1, quindi lo standard non lo memorizza e usa i 10 bit solo per le cifre dopo la virgola.

## Come leggere la traccia nei primi 30 secondi {#leggere-traccia}

- Individua le tre richieste tipiche: **codifica** (decimale → 16 bit ed esadecimale), **decodifica** (esadecimale → decimale, oppure caso speciale), **operazione** (A + B o A − B nel formato).
- Scrivi in alto sul foglio lo schema fisso: **S (1) | esponente = E + 15 (5) | mantissa (10)**.
- Se un numero decimale ha una parte frazionaria come 0,1 o 0,3, preparati ad **arrotondare**: lo sviluppo binario non finirà.

## Struttura e punteggio all'esame {#struttura}

L'esercizio vale **4 punti** in tutti gli appelli osservati. La correzione del sito usa queste parti:

| Parte | Punti | Cosa ti chiedono |
|---|---|---|
| Codifica di X (decimale → IEEE/hex) | 1 | Segno, esponente, mantissa arrotondata ed esadecimale |
| Decodifica di Y (hex → IEEE → decimale) | 1 | Campi, esponente reale, valore o caso speciale |
| Somma / differenza | 1,5 | Allineamento, somma o sottrazione delle mantisse, normalizzazione |
| Risultato finale e verifica | 0,5 | Arrotondamento finale, campi, esadecimale e controllo in decimale |

## Procedura passo-passo {#procedura}

### Parte 1 — Schema e casi speciali {#passo-formato}

| Campo | Bit | Regola (numeri normalizzati: esponente memorizzato da 1 a 30) |
|---|---|---|
| Segno S | 1 | 0 se positivo, 1 se negativo |
| Esponente | 5 | memorizzato = E + 15 (quindi E = memorizzato − 15) |
| Mantissa M | 10 | i primi 10 bit **dopo** la virgola di 1,M |

**Casi speciali** (controllali sempre quando decodifichi):

| Esponente | Mantissa | Significato | Esempi |
|---|---|---|---|
| `00000` | 0 | ±0 | `0x0000`, `0x8000` |
| `00000` | ≠ 0 | denormalizzato: 0,M × 2<sup>−14</sup> (bit nascosto **0**) | `0x0200` |
| `11111` | 0 | ±∞ | `0x7C00`, `0xFC00` |
| `11111` | ≠ 0 | NaN | `0x7E00` |

### Parte 2 — Codifica decimale → half con arrotondamento RNE {#passo-codifica}

1. Fissa il **segno** (S = 1 se il numero è negativo) e lavora sul modulo.
2. Converti la parte intera (divisioni per 2) e la parte frazionaria (moltiplicazioni per 2: la parte intera del prodotto è il bit, si continua sulla sola frazione). Calcola almeno 12–13 bit dopo il primo 1, oppure fermati quando la frazione si azzera.
3. **Normalizza** in 1,xxxx × 2<sup>E</sup>.
4. Calcola l'**esponente memorizzato** E + 15 e scrivilo su 5 bit.
5. Prendi i primi 10 bit dopo la virgola come mantissa e **arrotonda al pari più vicino (RNE)** se avanzano bit:
   - **G** (guardia) è l'11° bit dopo la virgola, il primo scartato; **sticky** è l'OR di tutti i bit successivi.
   - G = 0 → **tronca**.
   - G = 1 e sticky = 1 → sei oltre metà: **somma 1** all'ultimo bit della mantissa.
   - G = 1 e sticky = 0 → esattamente a metà: se l'ultimo bit della mantissa è 1 **somma 1** (così diventa pari), se è 0 **tronca**.
   - Se sommando 1 la mantissa `1111111111` va in riporto, diventa `0000000000` e l'**esponente aumenta di 1**.
6. Scrivi S | esponente | mantissa e raggruppa i 16 bit a quattro a quattro per l'esadecimale.

> **Nota.** Alcuni testi usano tre bit G, R, S. Il risultato non cambia: R va semplicemente insieme ai bit dello sticky (conta solo se dopo G c'è almeno un 1).

### Parte 3 — Decodifica esadecimale → decimale {#passo-decodifica}

1. Espandi **ogni** cifra esadecimale in 4 bit (16 bit in tutto) e solo dopo separa 1 | 5 | 10: i campi non coincidono con le cifre.
2. Controlla i casi speciali (esponente `00000` o `11111`).
3. Altrimenti E = memorizzato − 15; scrivi 1,M × 2<sup>E</sup>, sposta la virgola di E posti (a destra se E > 0, a sinistra se E < 0) e somma i pesi. Vedi [Decodifica](#/teoria/num.ieee754/decodifica).

### Parte 4 — Somma e sottrazione A ± B {#passo-somma}

1. Decodifica entrambi gli operandi in segno, esponente reale e mantissa **con l'1 nascosto** (11 bit).
2. **Allinea**: sposta a destra la mantissa dell'operando con esponente **minore** di tanti posti quanta la differenza degli esponenti, conservando i bit che escono (serviranno per G e sticky).
3. Se i segni effettivi concordano **somma** le mantisse; altrimenti **sottrai la minore dalla maggiore** in modulo e dai al risultato il segno dell'operando più grande. Una sottrazione A − B equivale a A + (−B).
4. **Rinormalizza**: 10,xxx → sposta a destra di 1 e aumenta E; 0,0…1xxx → sposta a sinistra finché torna 1,xxx e diminuisci E di altrettanti posti.
5. Arrotonda a 10 bit (RNE), riscrivi i campi e l'esadecimale, poi **verifica in decimale**.

> **Attenzione:** l'operando da spostare è sempre quello con l'esponente **minore**, e lo spostamento riguarda la mantissa **completa di bit nascosto**.

## Esempio base guidato: da zero a IEEE 754 half {#esempio-base}

Codifichiamo **X = 6,75** (nessun arrotondamento).

1. Positivo, quindi **S = 0**.
2. 6 = 110<sub>2</sub>; 0,75 × 2 = 1,5 (bit 1), 0,5 × 2 = 1,0 (bit 1), quindi 0,75 = 0,11<sub>2</sub> e 6,75 = 110,11<sub>2</sub>.
3. Spostando la virgola di 2 posti a sinistra: **1,1011 × 2<sup>2</sup>**, E = 2.
4. Esponente memorizzato 2 + 15 = 17 = `10001`. Mantissa a 10 bit: `1011000000`.
5. `0 10001 1011000000` → a gruppi di quattro `0100 0110 1100 0000` → **`0x46C0`**.

## Esempio svolto livello esame: codifica RNE e somma {#esempio-svolto}

### A. Codificare X = −2051 con arrotondamento RNE

1. Negativo, quindi **S = 1**. Modulo 2051 = 2048 + 2 + 1 = 100000000011<sub>2</sub>.
2. Normalizzato (virgola spostata di 11 posti): **1,00000000011 × 2<sup>11</sup>**.
3. Esponente memorizzato 11 + 15 = 26 = `11010`.
4. I primi 10 bit dopo la virgola sono `0000000001`; poi G = 1 e nessun altro 1 (sticky = 0): **esattamente a metà**. L'ultimo bit della mantissa è 1 (dispari), quindi si somma 1: mantissa **`0000000010`**.
5. `1 11010 0000000010` → `1110 1000 0000 0010` → **`0xE802`**, che vale −2052: è il valore più vicino rappresentabile (2051 sta esattamente a metà tra 2050 e 2052 e si sceglie quello con mantissa pari).

### B. Sommare A = 0x4200 e B = 0x3900

1. `0x4200` = `0 10000 1000000000`: E = 16 − 15 = 1, valore 1,1 × 2<sup>1</sup> = 3.
2. `0x3900` = `0 01110 0100000000`: E = 14 − 15 = −1, valore 1,01 × 2<sup>−1</sup> = 0,625.
3. **Allineamento** all'esponente maggiore (differenza 2): 1,01 × 2<sup>−1</sup> = 0,0101 × 2<sup>1</sup>.
4. **Somma delle mantisse**: 1,1000 + 0,0101 = 1,1101 × 2<sup>1</sup>, già normalizzato.
5. Esponente memorizzato 16 = `10000`, mantissa `1101000000`: `0100 0011 0100 0000` → **`0x4340`**. Verifica: 3 + 0,625 = 3,625.

## Prova tu {#prova-tu}

```prova
Codifica **X = −13,25** in IEEE 754 half e scrivi l'esadecimale.
---
1. S = 1; 13 = 1101 e 0,25 = 0,01, quindi |X| = 1101,01<sub>2</sub>.
2. Normalizzato: 1,10101 × 2<sup>3</sup>; esponente memorizzato 3 + 15 = 18 = `10010`.
3. Mantissa `1010100000` (esatta, niente arrotondamento).
4. `1 10010 1010100000` → `1100 1010 1010 0000` → **`0xCAA0`**.
```

```prova
Codifica **X = 1000,3** applicando l'arrotondamento RNE. Quale valore viene davvero memorizzato?
---
1. 1000 = 1111101000; 0,3 = 0,0100110011…<sub>2</sub> (periodico).
2. Normalizzato: 1,1111010000|10011… × 2<sup>9</sup>; esponente 9 + 15 = 24 = `11000`.
3. Mantissa troncata `1111010000`; G = 1 e dopo c'è ancora almeno un 1 (sticky = 1): si **somma 1** → `1111010001`.
4. `0 11000 1111010001` → **`0x63D1`**, che vale **1000,5** (il più vicino a 1000,3 tra 1000 e 1000,5).
```

```prova
Decodifica **`0xC4A0`**. Poi di' che cosa rappresentano `0x7C00`, `0x8000` e `0x0200`.
---
- `0xC4A0` = `1100 0100 1010 0000` → `1 | 10001 | 0010100000`. E = 17 − 15 = 2; 1,00101 × 2<sup>2</sup> = 100,101<sub>2</sub> = 4,625; con il segno: **−4,625**.
- `0x7C00` = `0 11111 0000000000`: **+∞**.
- `0x8000` = `1 00000 0000000000`: **−0**.
- `0x0200` = `0 00000 1000000000`: **denormalizzato**, 0,1 × 2<sup>−14</sup> = 2<sup>−15</sup> = 0,000030517578125.
```

```prova
Calcola **`0x4900` + `0xC880`** nel formato half.
---
1. `0x4900` = `0 10010 0100000000` = 1,01 × 2<sup>3</sup> = 10; `0xC880` = `1 10010 0010000000` = −1,001 × 2<sup>3</sup> = −9.
2. Stesso esponente, segni discordi: si sottrae la mantissa minore dalla maggiore, 1,0100 − 1,0010 = 0,0010, con il segno di 10 (positivo).
3. **Rinormalizzazione a sinistra** di 3 posti: 1,0 × 2<sup>0</sup>; esponente memorizzato 0 + 15 = 15 = `01111`.
4. `0 01111 0000000000` → **`0x3C00`** = 1 (verifica: 10 − 9 = 1).
```

## Errori tipici {#errori-tipici}

Penalità: stime del progetto (non ufficiali), su 4 punti.

- **Arrotondamento non applicato o errato** (−0,25): troncare sempre, oppure ignorare la regola della parità quando G = 1 e sticky = 0.
- **Bias errato** (−0,5): usare 16 o 127 al posto di 15. In half E = 0 corrisponde sempre a `01111`.
- **Bit nascosto scritto in mantissa** (−0,5) o **dimenticato in decodifica** (−0,5): la mantissa si legge come 1,M, non 0,M (salvo i denormalizzati).
- **Raggruppamento dei bit errato** (−0,25): separare 1 | 5 | 10 sulle cifre esadecimali invece che sui 16 bit.
- **Esponenti non allineati o shift sul numero sbagliato** (−0,75) e **bit nascosto non considerato nell'allineamento** (−0,5).
- **Rinormalizzazione mancante** (−0,5): dopo una sottrazione il primo 1 può scendere di più posti.
- **Overflow/underflow non riconosciuto** (−0,5): un esponente fuori da 1 … 30 va segnalato.

## Checklist prima di consegnare {#checklist}

- I campi hanno 1 + 5 + 10 = 16 bit e l'esadecimale ha 4 cifre?
- Se S = 1, la prima cifra esadecimale è compresa tra 8 e F?
- Hai indicato G e sticky e la decisione di arrotondamento ogni volta che hai scartato bit?
- Hai riconvertito il risultato in decimale e confrontato con il calcolo fatto sui decimali?
