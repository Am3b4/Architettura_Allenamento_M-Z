# Guida E6 — Algebra di Boole (canoniche, semplificazione, NAND/NOR)

> Fonti: procedura completa per gli esercizi d'esame di tipo E6 (appelli 2025–2026); vedi [Assiomi e teoremi](#/teoria/bool.alg/teoremi), [Forme normali e canoniche](#/teoria/bool.forme/canoniche) e [NAND, NOR e XOR](#/teoria/bool.universali/nand).

L'esercizio **E6** mette alla prova la manipolazione simbolica pura dell'algebra di Boole senza disegnare circuiti: ricavare **forme canoniche** `Σm` / `ΠM`, **semplificare algebricamente** un'espressione usando i teoremi (De Morgan, assorbimento, consenso, dualità) e convertire una funzione nelle forme universali **all-NAND** e **all-NOR**.

## Struttura e punteggio all'esame {#struttura}

1. **Semplificazione algebrica** fino alla forma minima, giustificando i teoremi applicati passo per passo: ~35%.
2. **Forme canoniche** (prima forma canonica SOP `Σm(…)` e seconda forma canonica POS `ΠM(…)`): ~30%.
3. **Realizzazione all-NAND o all-NOR** (con minor numero di porte possibile): ~35%.

## Procedura passo-passo {#procedura}

### Parte 1 — Semplificazione algebrica controllata {#passo-semplificazione}

Segui sempre quest'ordine per evitare errori di calcolo:

1. **Elimina le negazioni composte** con **De Morgan** (`(A + B)' = A' · B'`, `(A · B)' = A' + B'`). Se una parentesi contiene più variabili negate, applica De Morgan una coppia alla volta senza saltare passaggi. Vedi [Teoremi](#/teoria/bool.alg/teoremi).
2. **Espandi in somma di prodotti** (distributiva), eliminando subito termini contraddittori (`x · x' = 0`) e duplicati (`x · x = x`, `T + T = T`).
3. Applica in quest'ordine le regole di riduzione:
   - **Adiacenza / Unione**: `X · y + X · y' = X`
   - **Assorbimento**: `X + X · Y = X` e `X + X' · Y = X + Y`
   - **Consenso**: `X·Y + X'·Z + Y·Z = X·Y + X'·Z` (puoi anche *aggiungere* temporaneamente il termine di consenso `Y·Z` per poi assorbire altri termini più grandi!). Vedi [Consenso](#/teoria/bool.alg/consenso).
4. **Controllo incrociato**: valuta l'espressione originale e quella finale su almeno 2–3 assegnamenti di variabili (`0/1`), oppure verifica la K-map veloce in brutta copia per essere sicuro di aver raggiunto davvero il minimo!

### Parte 2 — Forme canoniche (`Σm` e `ΠM`) {#passo-canoniche}

- **Da tavola di verità**: i numeri di riga con uscita `1` formano `Σm(…)`, quelli con uscita `0` formano `ΠM(…)`! Nota che `Σm` e `ΠM` sono sempre insiemi **complementari** su `{0, …, 2^n − 1}`. Vedi [Forme canoniche](#/teoria/bool.forme/canoniche).
- **Da espressione SOP già semplificata**: espandi ogni prodotto che manca di una variabile moltiplicandolo per `(v + v')`.
  - Attenzione al peso dei bit: in un mintermine su `(a, b, c)`, la variabile non negata vale **`1`** e quella negata **`0`** (es. `a' b c` → `011` = `m3`).
  - Nei **maxtermini** (`ΠM`) è l'**opposto**: variabile non negata = **`0`**, negata = **`1`** (es. `(a + b' + c)` = `010` = `M2`, che si annulla proprio quando `a=0, b=1, c=0`).

### Parte 3 — Forme universali all-NAND e all-NOR {#passo-universali}

- **All-NAND (partendo dalla SOP minima `P1 + P2 + …`)**:
  1. Applica la doppia negazione: `f = ((P1 + P2 + …)')'`.
  2. Applica De Morgan alla negazione interna: `f = (P1' · P2' · …)' = NAND(P1', P2', …)` dove ogni `Pi'` è già un `NAND(...)` dei letterali del prodotto!
  3. Ogni letterale negato residuo `x'` si realizza come **`NAND(x, x)`** (oppure porta a 1 ingresso `(x)'`). Vedi [All-NAND](#/teoria/bool.universali/nand).
- **All-NOR (partendo dalla POS minima `S1 · S2 · …`)**:
  1. Applica la doppia negazione: `f = ((S1 · S2 · …)')'`.
  2. Con De Morgan diventa `f = (S1' + S2' + …)' = NOR(S1', S2', …)` dove ogni `Si'` è un `NOR(...)` dei letterali della somma!
  3. Ogni letterale negato `x'` si realizza come **`NOR(x, x)`**. Vedi [All-NOR](#/teoria/bool.universali/nor).

## Esempio svolto: semplificazione, canoniche e NAND/NOR {#esempio-svolto}

**Traccia**: Data `` `b:f(a, b, c) = (a' + b)' + a'b' + bc + a'c` ``, semplificarla algebricamente, determinarne le forme canoniche `Σm` e `ΠM` e scriverla in forma minima **all-NAND** e **all-NOR**.

### 1. Semplificazione algebrica passo per passo

1. **De Morgan** su `(a' + b)'` = `(a')' · b' = a b'`:
   `f = a b' + a' b' + b c + a' c`
2. **Distributiva (adiacenza)** su `a b' + a' b'` = `(a + a') b' = b'`:
   `f = b' + b c + a' c`
3. **Assorbimento generalizzato** (`x' + x y = x' + y`) su `b' + b c` = `b' + c`:
   `f = b' + c + a' c`
4. **Assorbimento** (`c + a' c = c`):
   `` `b:f = b' + c` `` (espressione minima: 2 letterali, valida sia come SOP sia come POS!).

### 2. Forme canoniche

Espandiamo `b' + c` sulle 3 variabili `(a, b, c)`:

- `b'` corrisponde alle combinazioni in cui `b = 0`: `000 (0), 001 (1), 100 (4), 101 (5)`.
- `c` corrisponde alle combinazioni in cui `c = 1`: `001 (1), 011 (3), 101 (5), 111 (7)`.
- Unione → **`f = Σm(0, 1, 3, 4, 5, 7)`**.
- Complemento su `0…7` → **`f = ΠM(2, 6)`** (infatti per `2 = 010` e `6 = 110` si ha `b = 1` e `c = 0`, quindi `b' + c = 0`).

### 3. Forme all-NAND e all-NOR

- **All-NAND** da `f = b' + c`:
  `b' + c = ((b')' · c')' = (b · c')' = NAND(b, NAND(c, c))` (solo **2** porte NAND!).
- **All-NOR** da `f = b' + c`:
  Doppia negazione della somma `b' + c`: `((NOR(b, b) + c)')'` = **`NOR(NOR(NOR(b, b), c), NOR(NOR(b, b), c))`** (con 1 solo inversione su `b`: `NOR(b, b)` calcola `b'`, il secondo `NOR` fa `(b' + c)'`, il terzo lo nega).

## Errori tipici {#errori-tipici}

- **Lasciare letterali semplici negati dentro `NAND`/`NOR`** (`e6.nand.not`): in una rete tutta-NAND `a'` non esiste gratis, va scritto come `NAND(a, a)`.
- **Scambiare mintermini e maxtermini** (`e6.can.confused`): in `Σm` metti gli indici dove `f = 1`, in `ΠM` quelli dove `f = 0`!
- **Distribuire il segno di negazione in De Morgan dimenticando di cambiare operatore** (`+` ↔ `·`): `(a + b)' = a' b'`, MAI `a' + b'`.
- **Fermarsi a una semplificazione non minima** (`simp.notmin`): controlla sempre alla fine se fra due termini vale ancora l'assorbimento o il consenso.

## Checklist rapida prima di consegnare {#checklist}

- `|Σm| + |ΠM| = 2^n` e nessuno stesso indice compare in entrambe?
- Nella forma `all-NAND` compaiono solo `NAND` (niente `+`, `·`, `a'`)? E nella `all-NOR` solo `NOR`?
- Hai verificato su 2 combinazioni che la forma iniziale, la semplificata e la `all-NAND`/`all-NOR` restituiscano lo stesso bit?
