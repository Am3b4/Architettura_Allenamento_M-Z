# Guida E5 — IEEE 754 half-precision (da zero)

> Fonti: guida completa da zero per la tipologia E5 (appelli 2025–2026); teoria di riferimento: [Virgola fissa](#/teoria/num.basi/virgola-fissa), [IEEE 754 half](#/teoria/num.ieee754/formato), [Arrotondamento](#/teoria/num.ieee754/arrotondamento) e [Somma IEEE 754](#/teoria/num.ieee754/somma).

Questa guida ti porta da zero fino alla padronanza completa dell'esercizio **E5** su **IEEE 754 half-precision (`binary16`)**: come passare da un numero con la virgola ai 16 bit e all'esadecimale, come applicare l'arrotondamento **RNE**, come decodificare e come sommare o sottrarre due numeri nel formato. *(Le basi binarie/esadecimali viste qui valgono anche per E6-bis.)*

## Partiamo da zero: cosa ti serve sapere {#da-zero}

1. **Numeri binari con la virgola**: a sinistra della virgola i pesi sono `1, 2, 4, 8, …`; a destra sono `1/2 (0,5)`, `1/4 (0,25)`, `1/8 (0,125)`, `1/16 (0,0625)`… Esempio: `10,11_2 = 2 + 0,5 + 0,25 = 2,75`. Vedi [Virgola fissa](#/teoria/num.basi/virgola-fissa).
2. **Esadecimale veloce (4 bit = 1 cifra hex)**: raggruppando 4 bit alla volta da sinistra converti subito in `0…9, A(10), B(11), C(12), D(13), E(14), F(15)`. Vedi [Esadecimale](#/teoria/num.ieee754/esadecimale).
3. **Notazione scientifica in base 2**: ogni numero diverso da zero si sposta finché resta esattamente un solo `1` prima della virgola: `1,xxxx × 2^E`. Esempio: `101,1_2 = 1,011_2 × 2^2` (virgola spostata di 2 posti a sinistra ⇒ `E = +2`), mentre `0,011_2 = 1,1_2 × 2^−2` (spostata di 2 posti a destra ⇒ `E = −2`).
4. **Perché esiste il bit nascosto**: siccome in `1,xxxx` davanti alla virgola c'è *sempre* `1`, lo standard non lo spreca nei 16 bit: memorizza **solo** i bit `xxxx` dopo la virgola!

## Come leggere la traccia nei primi 30 secondi {#leggere-traccia}

- Controlla subito quali 3/4 sottodomande ci sono: **codifica** (decimale → 16 bit / hex), **decodifica** (hex → decimale o caso speciale), **operazione** (`A + B` o `A − B` in formato half).
- Tieni davanti il formato fisso a 16 bit: **`1 bit segno (S) | 5 bit esponente (exp = E + 15) | 10 bit mantissa (M)`**.

## Struttura e punteggio all'esame {#struttura}

1. **Codifica** decimale → IEEE 754 half (16 bit e hex): ~35%.
2. **Decodifica** esadecimale → decimale (o riconoscimento `±0, ±∞, NaN`, denormalizzati): ~25%.
3. **Somma / sottrazione** nel formato con allineamento, arrotondamento e riconversione: ~40%.

## Procedura passo-passo {#procedura}

### Parte 1 — Schema e casi speciali {#passo-formato}

| Campo | Bit | Regola (normalizzati: `1 ≤ exp ≤ 30`) |
|---|---|---|
| Segno `S` | 1 | `0` se positivo, `1` se negativo |
| Esponente `exp` | 5 | `exp = E + 15` (esponente reale `E = exp − 15`) |
| Mantissa `M` | 10 | Primi 10 bit *dopo* la virgola di `1,M` |

**Casi speciali** (controllali *sempre* quando decodifichi!):
- `exp = 00000` e `M = 0` → `±0` (`0x0000` o `0x8000`)
- `exp = 00000` e `M ≠ 0` → **denormalizzato** `(-1)^S × 0,M × 2^−14` (qui il bit nascosto è **`0`**, non `1`!)
- `exp = 11111` e `M = 0` → `±∞` (`0x7C00` o `0xFC00`)
- `exp = 11111` e `M ≠ 0` → `NaN`

### Parte 2 — Codifica decimale → half con arrotondamento RNE {#passo-codifica}

1. Fissa **`S`** (`0` se `≥ 0`, `1` se `< 0`) e lavora sul modulo.
2. Converti parte intera (divisioni per 2) e parte frazionaria (moltiplicazioni per 2: prendi la parte intera `0/1` e continua sulla frazione rimanente finché si azzera o hai almeno 13–14 bit dopo l'`1` iniziale).
3. **Normalizza** in `1,xxxx × 2^E` (`E > 0` se sposti a sinistra, `E < 0` se sposti a destra). Se `E < −14`, scrivi `0,xxxx × 2^−14` (`exp = 00000`).
4. Calcola **`exp = E + 15`** e scrivilo su **5 bit**.
5. **Arrotonda al pari più vicino (RNE)** se oltre il 10° bit dopo la virgola ci sono ancora bit:
   - Chiama **`G`** l'11° bit (primo scartato), **`R`** il 12° bit, e **`S_sticky`** l'OR di tutti i successivi.
   - Se `G = 0`: **tronca** (lascia i primi 10 bit invariati).
   - Se `G = 1` e (`R = 1` oppure `S_sticky = 1`): oltre metà passo → **somma 1** al 10° bit.
   - Se `G = 1, R = 0, S_sticky = 0` (**esattamente a metà**): guarda il 10° bit (`LSB`). Se `LSB = 1` (dispari) **somma 1** per renderlo pari; se `LSB = 0` (pari) **tronca**.
   - Se `1,1111111111 + 1` va in riporto → `10,0000000000`: sposta di 1 posto (`M = 0000000000` e **`E` aumenta di `1`**!).
6. Raggruppa `S (1) | exp (5) | M (10)` in 4 quartetti per ottenere le 4 cifre hex.

### Parte 3 — Decodifica esadecimale → decimale {#passo-decodifica}

1. Espandi ogni cifra hex in 4 bit (`16` bit totali) e dividi `1 | 5 | 10`.
2. Controlla casi speciali (`exp = 00000` o `11111`).
3. Altrimenti `E = exp − 15`: scrivi `1,M × 2^E`, sposta la virgola di `E` posti (a destra se `E > 0`, a sinistra se `E < 0`) e somma i pesi! Vedi [Decodifica](#/teoria/num.ieee754/decodifica).

### Parte 4 — Somma e sottrazione `A ± B` {#passo-somma}

1. Decodifica entrambi in `(S, E, 1,mantissa)` ripristinando sempre l'**`1,` nascosto**.
2. **Allinea** l'operando con `E` minore spostando la sua mantissa di `ΔE = E_max − E_min` posizioni verso **destra** (conserva `G, R, S` per l'arrotondamento!).
3. Somma se i segni effettivi concordano, oppure sottrai `|maggiore| − |minore|` tenendo il segno del maggiore in valore assoluto.
4. **Ri-normalizza** (`10,xx → 1,0xx × 2^(E+1)` oppure `0,01xx → 1,xx × 2^(E−2)`), applica RNE ai primi 10 bit e ricodifica `1 | 5 | 10`.

## Esempio base guidato: da zero a IEEE 754 half {#esempio-base}

Codifichiamo **`X = 6,75`** (senza arrotondamento):

1. Positivo ⇒ **`S = 0`**.
2. `6` in binario = `110`. Frazione `0,75`: `0,75 × 2 = 1,5` (`1`), resta `0,5 × 2 = 1,0` (`1`) ⇒ `0,75 = 0,11_2`. Quindi `6,75 = 110,11_2`.
3. Spostiamo la virgola di 2 posti a sinistra: **`1,1011_2 × 2^2`** ⇒ `E = 2`.
4. `exp = 2 + 15 = 17 = 10001_2`. Mantissa (10 bit dopo la virgola): **`1011000000`**.
5. I 16 bit: `0 10001 1011000000` → quartetti `0100 0110 1100 0000` = **`0x46C0`**.

## Esempio svolto livello esame: codifica RNE e somma {#esempio-svolto}

### A. Codificare `X = −2051` con arrotondamento RNE

1. Segno negativo ⇒ **`S = 1`**. Modulo `2051 = 2048 + 2 + 1 = 1000 0000 0011_2`.
2. Normalizziamo (`11` posti a sinistra): **`1,00000000011_2 × 2^11`** (`E = 11`).
3. Esponente: `exp = 11 + 15 = 26 = 11010_2`.
4. Primi 10 bit dopo `1,`: `0000000001`; l'11° bit è **`G = 1`**, poi tutti zeri (`R = 0, S = 0`): esattamente a metà! L'ultimo bit della mantissa è `LSB = 1` (dispari) ⇒ per RNE aggiungiamo `1` per renderlo pari: **`0000000010`**.
5. Bit finali: `1 | 11010 | 0000000010` = `1110 1000 0000 0010` = **`0xE802`** (`−2052`).

### B. Sommare `A = 0x4200` e `B = 0x3900`

1. **`A = 0x4200`** = `0 10000 1000000000`: `S=0`, `E = 16 − 15 = 1`, `1,1_2 × 2^1` (`= 3`).
2. **`B = 0x3900`** = `0 01110 0100000000`: `S=0`, `E = 14 − 15 = −1`, `1,01_2 × 2^−1` (`= 0,625`).
3. **Allineamento** a `E = 1` (`ΔE = 2`): `1,01 × 2^−1 = 0,0101 × 2^1`.
4. **Somma mantisse**: `1,1000 + 0,0101 = 1,1101 × 2^1` (già normalizzato).
5. **Risultato**: `S=0, exp=16 (10000), M=1101000000` ⇒ `0100 0011 0100 0000` = **`0x4340`** (`= 3,625`).

## Errori tipici {#errori-tipici}

- **Troncare invece di applicare RNE** (`e5.enc.round`): con `G = 1` verifica sempre `R`, `S` e parità dell'ultimo bit!
- **Usare bias 16 o 127 invece di 15** (`e5.enc.bias`): in `binary16` `E = 0` corrisponde sempre a `exp = 15 = 01111_2`.
- **Dimenticare il bit nascosto `1`** durante decodifica o allineamento (`e5.enc.hidden`, `e5.op.align`).
- **Dimenticare di ri-normalizzare dopo una sottrazione** (`e5.op.norm`): se il bit prima della virgola scende a `0`, sposta a sinistra e decrementa `E`.

## Checklist prima di consegnare {#checklist}

- I campi sommano `1 + 5 + 10 = 16` bit e producono 4 cifre hex?
- Se `S = 1`, la prima cifra esadecimale è compresa tra `8` e `F`?
- Hai stimato mentalmente in decimale `A ± B` per controllare segno e ordine di grandezza del risultato?
