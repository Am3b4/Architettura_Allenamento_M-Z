# Guida E6 — Algebra di Boole: canoniche, semplificazione, NAND/NOR (da zero)

> Fonti: guida completa da zero per la tipologia E6 (appelli 2025–2026); teoria di riferimento: [Assiomi e teoremi](#/teoria/bool.alg/teoremi), [Forme canoniche](#/teoria/bool.forme/canoniche) e [NAND e NOR](#/teoria/bool.universali/nand).

Questa guida ti insegna da zero come affrontare **E6**: passare dalla formula alla **tavola di verità**, scrivere le **forme canoniche `Σm` e `ΠM`**, semplificare espressioni algebricamente passo per passo e convertirle in forme universali **all-NAND** e **all-NOR**. *(Tavole di verità e algebra di Boole sono mattoni fondamentali usati poi anche in E2, E4, E3 ed E1.)*

## Partiamo da zero: cosa ti serve sapere {#da-zero}

1. **I 3 operatori base**:
   - **NOT** (`a'`): inverte `0 ↔ 1`.
   - **AND** (`a·b` o `ab`): vale `1` solo se entrambi sono `1`. Ha priorità rispetto all'OR (come la moltiplicazione sull'addizione!).
   - **OR** (`a + b`): vale `1` se almeno uno è `1`.
2. **Leggi di De Morgan** (la regola più importante quando trovi una negazione fuori da una parentesi):
   - **`(A + B)' = A' · B'`** (la negazione spezza la somma e trasforma `+` in `·`).
   - **`(A · B)' = A' + B'`** (la negazione spezza il prodotto e trasforma `·` in `+`).
3. **Semplificare con assorbimento e consenso**:
   - `X + X·Y = X` (un termine più piccolo assorbe uno che lo contiene).
   - `X + X'·Y = X + Y` (in presenza di `X`, `X'` dentro `X'Y` sparisce).
   - `X·Y + X'·Z + Y·Z = X·Y + X'·Z` (**Consenso**: `Y·Z` è ridondante quando hai già `XY` e `X'Z` con una variabile opposta). Vedi [Consenso](#/teoria/bool.alg/consenso).

## Come leggere la traccia nei primi 30 secondi {#leggere-traccia}

- Annota quante **variabili** compaiono e nel giusto **ordine** (di solito `a, b, c` o `a, b, c, d`).
- Guarda se chiede: (1) **semplificazione algebrica** fino al minimo, (2) **forme canoniche** `Σm` e `ΠM`, (3) forma **solo NAND** o **solo NOR** con il minimo numero di porte.

## Struttura e punteggio all'esame {#struttura}

1. **Semplificazione algebrica** fino alla forma minima: ~35%.
2. **Forme canoniche** (`Σm` SOP e `ΠM` POS): ~30%.
3. **Realizzazione all-NAND / all-NOR** minima: ~35%.

## Procedura passo-passo {#procedura}

### Parte 1 — Semplificazione algebrica senza errori {#passo-semplificazione}

1. **Togli le parentesi negate con De Morgan** dall'esterno verso l'interno, scrivendo sempre il passaggio intermedio senza saltare segni.
2. **Espandi i prodotti** (`A(B + C) = AB + AC`), annulla `x·x' = 0` e togli i duplicati (`x·x = x`, `T + T = T`).
3. Applica **adiacenza** (`Xy + Xy' = X`), **assorbimento** (`X + XY = X`, `X + X'Y = X + Y`) e infine **consenso**.
4. **Trucco di verifica anti-errore**: costruisci in un angolo del foglio la mini-K-map dell'espressione di partenza! Così sai *prima* qual è il risultato minimo a cui devi arrivare coi passaggi algebrici.

### Parte 2 — Forme canoniche (`Σm` e `ΠM`) {#passo-canoniche}

- **Mintermini `Σm`**: tutte le combinazioni `(a, b, c)` che danno **`1`**. Regola dei bit: variabile vera = `1`, negata = `0` (es. `a'bc` → `011` = `m3`).
- **Maxtermini `ΠM`**: tutte le combinazioni che danno **`0`**. Regola dei bit **opposta**: variabile vera = `0`, negata = `1` (es. `(a + b' + c)` → `010` = `M2`).
- Ricorda: `Σm` e `ΠM` si completano esattamente su `{0, …, 2^n − 1}`! Vedi [Canoniche](#/teoria/bool.forme/canoniche).

### Parte 3 — Conversione meccanica in all-NAND e all-NOR {#passo-universali}

- **All-NAND** (parti dalla **SOP minima** `P1 + P2 + …`):
  1. Metti due negazioni attorno a tutta la SOP: `((P1 + P2 + …)')'`.
  2. La negazione interna trasforma i `+` in `·`: `(P1' · P2' · …)' = NAND(P1', P2', …)`, e ogni `Pi'` è già `NAND(letterali)`.
  3. Ogni variabile negata `x'` rimasta va scritta come **`NAND(x, x)`**. Vedi [All-NAND](#/teoria/bool.universali/nand).
- **All-NOR** (parti dalla **POS minima** `S1 · S2 · …`):
  1. Doppia negazione attorno alla POS: `((S1 · S2 · …)')'`.
  2. La negazione interna diventa `NOR(S1', S2', …)` dove ogni `Si'` è `NOR(letterali)`.
  3. Ogni `x'` residuo diventa **`NOR(x, x)`**. Vedi [All-NOR](#/teoria/bool.universali/nor).

## Esempio base guidato: ricavare `Σm` e all-NAND {#esempio-base}

Sia `` `b:g(a, b) = a + a'b` ``:

1. Semplificazione (assorbimento generalizzato): `` `b:g = a + b` ``.
2. Tavola su `(a, b)`: vale `0` solo su `00 (0)`, vale `1` su `01 (1), 10 (2), 11 (3)` ⇒ `Σm(1, 2, 3)` e `ΠM(0)`.
3. Forma all-NAND di `a + b`: `((a + b)')' = (a' · b')' = NAND(NAND(a, a), NAND(b, b))`.

## Esempio svolto livello esame {#esempio-svolto}

**Traccia**: Semplificare `` `b:f(a, b, c) = (a' + b)' + a'b' + bc + a'c` ``, scrivere `Σm` e `ΠM`, e ricavare forme minime **all-NAND** e **all-NOR**.

### 1. Semplificazione passo-passo

1. **De Morgan** su `(a' + b)'` = `(a')' · b' = ab'`:
   `f = ab' + a'b' + bc + a'c`
2. **Adiacenza** (`ab' + a'b' = (a + a')b' = b'`):
   `f = b' + bc + a'c`
3. **Assorbimento generalizzato** (`b' + bc = b' + c`):
   `f = b' + c + a'c`
4. **Assorbimento** (`c + a'c = c`):
   **`f = b' + c`** (forma minima da 2 letterali, valida sia come SOP sia come POS!).

### 2. Forme canoniche

- `b'` vale `1` per `b = 0`: `000 (0), 001 (1), 100 (4), 101 (5)`.
- `c` vale `1` per `c = 1`: `001 (1), 011 (3), 101 (5), 111 (7)`.
- **`f = Σm(0, 1, 3, 4, 5, 7)`**, e **`f = ΠM(2, 6)`** (infatti per `2=010` e `6=110` si ha `b'=0, c=0`).

### 3. Forme all-NAND e all-NOR

- **All-NAND** da `b' + c`: `((b')' · c')' = (b · c')' =` **`NAND(b, NAND(c, c))`** (2 porte NAND!).
- **All-NOR** da `(b' + c)''`: **`NOR(NOR(NOR(b, b), c), NOR(NOR(b, b), c))`** (oppure usando una sola inversione su `b` e doppia negazione in uscita).

## Errori tipici {#errori-tipici}

- **Lasciare `a'` nudo dentro `NAND` o `NOR`** (`e6.nand.not`): ogni `a'` diventa `NAND(a, a)` o `NOR(a, a)`.
- **Invertire `Σm` e `ΠM`** (`e6.can.confused`): in `Σm` vanno le righe `1`, in `ΠM` quelle `0`!
- **Applicare male De Morgan** (`simp.notequiv`): negare un prodotto cambia `·` in `+` e viceversa.
- **Semplificazione non ancora minima** (`simp.notmin`): controlla sulla K-map mentale se puoi assorbire un altro letterale.

## Checklist prima di consegnare {#checklist}

- `|Σm| + |ΠM| = 2^n` senza sovrapposizioni?
- Nella `all-NAND` compaiono esclusivamente `NAND` (e nella `all-NOR` esclusivamente `NOR`)?
- Hai valutato almeno 2 combinazioni `(a,b,c)` nell'espressione iniziale e in quella finale per controllare che diano lo stesso bit?
