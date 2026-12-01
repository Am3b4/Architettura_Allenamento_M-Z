# Guida E5 — IEEE 754 half-precision

> Fonti: procedura completa per gli esercizi d'esame di tipo E5 (appelli 2025–2026); vedi [IEEE 754 half-precision](#/teoria/num.ieee754/formato), [Codifica e arrotondamento](#/teoria/num.ieee754/arrotondamento) e [Somma in IEEE 754](#/teoria/num.ieee754/somma).

L'esercizio **E5** verifica la padronanza completa dello standard **IEEE 754 half-precision (`binary16`)**: formato a 16 bit, conversione decimale ↔ esadecimale, regola **round-to-nearest-even (RNE)** e aritmetica in virgola mobile (somma o sottrazione).

## Struttura e punteggio all'esame {#struttura}

1. **Codifica** di un valore decimale in IEEE 754 half (16 bit e/o esadecimale a 4 cifre): ~35%.
2. **Decodifica** di un codice esadecimale a 16 bit in decimale (o riconoscimento di `±0`, `±∞`, `NaN`, denormalizzati): ~25%.
3. **Somma o sottrazione** fra due valori nel formato, con allineamento, normalizzazione, arrotondamento e conversione finale: ~40%.

## Procedura passo-passo {#procedura}

### Parte 1 — Schema dei 16 bit (da ricordare a memoria) {#passo-formato}

| Campo | Bit | Peso | Formula (normalizzati `1 ≤ exp ≤ 30`) |
|---|---|---|---|
| Segno `S` | 1 (bit 15) | `(−1)^S` | `0` positivo, `1` negativo |
| Esponente `exp` | 5 (bit 14…10) | `E = exp − 15` | bias = **15** |
| Mantissa `M` | 10 (bit 9…0) | `1,M` (bit nascosto `1`) | primi 10 bit dopo la virgola |

Controlla prima i **casi speciali** (`exp = 00000` → `±0` o denormalizzato `0,M × 2^−14`; `exp = 11111` → `±∞` se `M=0`, `NaN` se `M≠0`). Vedi [Casi speciali](#/teoria/num.ieee754/casi-speciali).

### Parte 2 — Codifica decimale → IEEE 754 half con RNE {#passo-codifica}

1. Fissa **S** (`0` se `≥ 0`, `1` se `< 0`) e lavora sul valore assoluto.
2. Converti separatamente parte intera (divisioni per 2) e parte frazionaria (moltiplicazioni per 2 fino a esaurimento o almeno 13–14 bit utili). Vedi [Virgola fissa](#/teoria/num.basi/virgola-fissa).
3. **Normalizza** nella forma `1,xxxx × 2^E` spostando la virgola finché resta esattamente un `1` a sinistra (`E > 0` se sposti a sinistra, `E < 0` se sposti a destra).
   - Se `E < −14`, il numero è **denormalizzato**: porta l'esponente a `2^−14` (`0,xxxx × 2^−14`, `exp = 00000`).
4. Calcola **`exp = E + 15`** e scrivilo su **5 bit**.
5. Isola i primi **10 bit** dopo la virgola e applica il **Round-to-Nearest-Even (RNE)** guardando i bit successivi (`G` = 11° bit, `R` = 12° bit, `S_sticky` = OR di tutti i bit dal 13° in poi):
   - Se `G = 0`: **tronca** (lascia i 10 bit così come sono).
   - Se `G = 1` e (`R = 1` oppure `S_sticky = 1`): sei oltre la metà, **aggiungi 1** al 10° bit.
   - Se `G = 1`, `R = 0`, `S_sticky = 0` (**esattamente a metà**): guarda il 10° bit (`LSB`). Se `LSB = 1` (dispari) **aggiungi 1** per renderlo pari; se `LSB = 0` (pari) **tronca**.
   - Se aggiungendo `1` la mantissa fa riporto (`1,1111111111 + 1 = 10,0000000000`), la mantissa diventa `0000000000` e **`E` aumenta di `1`**!
6. Raggruppa i 16 bit a 4 a 4 da sinistra per scrivere l'[esadecimale](#/teoria/num.ieee754/esadecimale).

### Parte 3 — Decodifica esadecimale → decimale {#passo-decodifica}

1. Traduci ogni cifra esadecimale in 4 bit (es. `0xC` = `1100`) e separa `1 | 5 | 10`.
2. Controlla se `exp` è `00000` (zero/denormalizzato) o `11111` (infinito/NaN).
3. Altrimenti calcola `E = exp − 15` e scrivi `(−1)^S × (1 + M/2^10) × 2^E` oppure sposta direttamente la virgola di `E` posti dentro `1,M`. Vedi [Decodifica](#/teoria/num.ieee754/decodifica).

### Parte 4 — Somma / sottrazione fra due numeri half {#passo-somma}

1. Decodifica entrambi in formato interno `(S, E, 1,mantissa)` — NON dimenticare il **bit nascosto `1`**!
2. **Allinea** l'operando con esponente più piccolo portandolo allo stesso `E` del più grande (`ΔE = E_max − E_min` spostamenti a destra della mantissa; conserva i bit di guardia `G, R, S`).
3. Somma o sottrai le mantisse tenendo conto dei segni (in caso di segni discordi, calcola `|grande| − |piccolo|` e tieni il segno dell'operando maggiore).
4. **Ri-normalizza** il risultato (`10,xx → 1,0xx × 2^(E+1)` oppure `0,01xx → 1,xx × 2^(E−2)`) e applica RNE ai bit oltre il 10° dopo la virgola. Vedi [Somma](#/teoria/num.ieee754/somma).

## Esempio svolto: codifica RNE e somma {#esempio-svolto}

### A. Codificare `X = −2051` in IEEE 754 half

1. Segno negativo ⇒ **`S = 1`**. Modulo: `2051 = 2048 + 2 + 1 = 1000 0000 0011_2`.
2. Normalizziamo spostando la virgola di **11 posti a sinistra**: `1,00000000011_2 × 2^11`.
3. Esponente memorizzato: `E + 15 = 11 + 15 = 26 = 11010_2`.
4. I primi 10 bit dopo la virgola sono `0000000001`, e l'11° bit è **`G = 1`**, seguito da tutti zeri (`R = 0, S = 0`): siamo esattamente a metà!
   - L'ultimo dei 10 bit è `LSB = 1` (dispari) ⇒ per la regola RNE arrotondiamo al pari aggiungendo `1` → mantissa **`0000000010`**.
5. I 16 bit sono `1 | 11010 | 0000000010` = `1110 1000 0000 0010` = **`0xE802`** (valore effettivamente rappresentato: `−1,0000000010_2 × 2^11 = −2052`).

### B. Sommare `A = 0x4200` e `B = 0x3900`

1. **`A = 0x4200`**: `0 10000 1000000000` → `S=0`, `exp=16` ⇒ `E=1`, valore `1,1_2 × 2^1` (`= 3`).
2. **`B = 0x3900`**: `0 01110 0100000000` → `S=0`, `exp=14` ⇒ `E=−1`, valore `1,01_2 × 2^−1` (`= 0,625`).
3. **Allineamento** a `E = 1` (`ΔE = 1 − (−1) = 2`): spostiamo `1,01` di 2 posizioni a destra → `0,0101_2 × 2^1`.
4. **Somma mantisse**: `1,1000 + 0,0101 = 1,1101_2 × 2^1` (già normalizzato!).
5. **Risultato**: `S = 0`, `exp = 1 + 15 = 16 = 10000`, `M = 1101000000` ⇒ `0100 0011 0100 0000` = **`0x4340`** (`= 3,625`).

## Errori tipici {#errori-tipici}

- **Troncare invece di applicare RNE** (`e5.enc.round`): quando il bit di guardia `G = 1` non basta fermarsi ai primi 10 bit! Controlla sempre `R`, `S` e la parità dell'ultimo bit.
- **Sbagliare il bias (usare 16 o 127 invece di 15)** (`e5.enc.bias`): in `binary16` (half) il bias è sempre `15` (`01111_2` corrisponde a `E = 0`).
- **Dimenticare il bit nascosto `1`** (`e5.enc.hidden` / `e5.op.align`): soprattutto allineando due addendi prima della somma, scrivere `0,M` invece di `1,M` falsa completamente il risultato.
- **Spostare la mantissa dalla parte sbagliata durante l'allineamento** (`e5.op.align`): si sposta sempre verso **destra** la mantissa dell'esponente *più piccolo*.
- **Dimenticare di ri-normalizzare dopo una sottrazione (cancellazione)** (`e5.op.norm`): se `1,001 − 1,000 = 0,001 × 2^E`, devi spostare a sinistra di 3 posti ottenendo `1,000 × 2^(E−3)`.

## Checklist rapida prima di consegnare {#checklist}

- I campi sommano `1 + 5 + 10 = 16` bit e producono esattamente 4 cifre esadecimali?
- Nell'esadecimale i bit `15..12` formano la prima cifra (controlla che il segno `S=1` renda la prima cifra `≥ 8`)?
- Hai verificato approssimativamente in decimale l'ordine di grandezza del risultato finale della somma?
