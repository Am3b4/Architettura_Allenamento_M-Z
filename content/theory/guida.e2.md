# Guida E2 — Sintesi combinatoria e moduli MSI (da zero)

> Fonti: guida completa da zero per la tipologia E2 (appelli 2025–2026); teoria di riferimento: [Forme canoniche](#/teoria/bool.forme/canoniche), [Mappe di Karnaugh](#/teoria/min.kmap/mappe), [Sintesi combinatoria](#/teoria/comb/sintesi) e [Moduli MSI](#/teoria/msi/mux).

Questa guida ti insegna da zero come risolvere l'esercizio **E2**: partire da un testo a parole ("progetta una rete che vale `1` quando…"), costruire la **tavola di verità** con eventuali **don't care (`–`)**, minimizzare tramite **mappe di Karnaugh** in **SOP minima** e **POS minima**, e infine realizzare il circuito con **Multiplexer, ROM, PLA** oppure porte NAND/NOR. *(Le K-map usate qui sono lo stesso strumento di E1, E4 ed E6.)*

## Partiamo da zero: cosa ti serve sapere {#da-zero}

1. **Tradurre una specifica in `0 / 1 / –`**:
   - Per ogni combinazione d'ingresso decidi se l'uscita deve essere `1`, `0` oppure **`–` (don't care / indifferenza)**.
   - Cos'è un `–`? È una combinazione che **non può mai presentarsi in ingresso** (es. codici BCD da `10` a `15`, ingressi di controllo impossibili) o la cui uscita non importa. In K-map puoi farlo valere `1` o `0` a seconda di cosa allarga di più i gruppi! Vedi [Don't care](#/teoria/min.kmap/dont-care).
2. **Leggere una mappa di Karnaugh (K-map) 3 o 4 variabili**:
   - L'ordine lungo righe e colonne segue il **codice Gray**: **`00 → 01 → 11 → 10`** (mai `10` prima di `11`!), così tra celle adiacenti cambia 1 solo bit!
   - La mappa si avvolge sui bordi (**toroidale**): la colonna più a destra tocca quella più a sinistra, la riga inferiore tocca la superiore, e i 4 angoli formano un rettangolo da 4! Vedi [K-map](#/teoria/min.kmap/mappe).
   - I gruppi validi hanno sempre dimensione potenza di 2: **`1, 2, 4, 8`**. Più il gruppo è grande, meno letterali avrà il termine!
3. **Differenza tra SOP (su gli `1`) e POS (sugli `0`)**:
   - **SOP** = Somma di Prodotti: raggruppi gli **`1`**. Per ogni gruppo scrivi un prodotto (`v` se quel bit resta `1` nel gruppo, `v'` se resta `0`).
   - **POS** = Prodotto di Somme: raggruppi gli **`0`**. Per ogni gruppo scrivi una somma con i bit **al contrario** (`v` se resta `0`, `v'` se resta `1`).

## Come leggere la traccia nei primi 30 secondi {#leggere-traccia}

- Conta **ingressi** e **uscite** e fissa subito chi è il bit più significativo (es. `a, b, c, d`).
- Sottolinea le frasi che indicano **indifferenze (`–`)**: *"i codici > 9 non si verificano"*, *"gli ingressi x e y non sono mai entrambi 1"*, *"il numero 7 è escluso"*.
- Controlla qual è il **vincolo tecnologico finale**: MUX 4-a-1 / 2-a-1, PLA, ROM, oppure porte NAND/NOR.

## Struttura e punteggio all'esame {#struttura}

1. **Tavola di verità** (`0, 1, –`): ~30%.
2. **SOP minima e POS minima** da K-map: ~40–45%.
3. **Realizzazione MSI / universale** (MUX, ROM, PLA, NAND/NOR): ~25–30%.

## Procedura passo-passo {#procedura}

### Passo 1 — Compila la tavola in ordine binario `0…2^n − 1` {#passo-tavola}

Scrivi sempre le combinazioni in ordine decimale crescente (`000, 001, 010, …`). Se la traccia parla di somme/confronti (es. `(ab)_2 + (cd)_2 > 4`), scrivi accanto una colonna di brutta con i valori decimali per non sbagliare nessuna riga! Vedi [Sintesi](#/teoria/comb/sintesi).

### Passo 2 — K-map per SOP minima e POS minima {#passo-kmap}

1. Trascrivi gli `1`, gli `0` e i `–` nella K-map verificando bene le colonne `11` e `10`.
2. **SOP minima**: copri tutti gli **`1`** scegliendo prima gli implicanti essenziali (quelli che coprono un `1` isolato da ogni altro gruppo possibile), poi aggiungi il minimo numero di altri gruppi per coprire gli `1` rimasti. Usa i `–` **solo** per ingrandire un gruppo che già contiene almeno un `1`. Vedi [SOP minima](#/teoria/min.kmap/sop-minima).
3. **POS minima**: fai lo stesso lavoro sugli **`0`**, ricordando di invertire ogni bit leggendo le variabili della somma! Vedi [POS minima](#/teoria/min.kmap/pos-minima).

### Passo 3 — Scegli il modulo MSI richiesto {#passo-msi}

- **MUX `2^k`-a-1**: metti `k` variabili sui selettori (es. `S1 = a, S0 = b` per MUX 4-a-1). Per ciascuna coppia/gruppo di righe con gli stessi valori dei selettori, guarda come varia `f` rispetto alle variabili restanti (`0`, `1`, `c` oppure `c'`) e collegalo a `d0, d1, d2, d3`! Con don't care `–` scegli il valore (`0` o `1`) che produce una costante invece di `c/c'`. Vedi [Sintesi con MUX](#/teoria/msi/sintesi-mux).
- **MUX 2-a-1 a più livelli**: usa lo sviluppo di Shannon `f = S'·f0 + S·f1` provando a mettere sui selettori la variabile che rende `f0` o `f1` più semplice. Vedi [Alberi di MUX](#/teoria/msi/mux-albero).
- **ROM**: una ROM `2^n × m` contiene direttamente l'intera tavola di verità parola per parola (non serve minimizzare!). Vedi [ROM](#/teoria/msi/rom).
- **PLA**: minimizza le più uscite **insieme**, cercando termini prodotto che possano essere riutilizzati su più colonne del piano OR per minimizzare il numero totale di righe del piano AND! Vedi [PLA](#/teoria/msi/pla).

## Esempio base guidato: K-map a 3 variabili {#esempio-base}

Sia `f(a, b, c) = Σm(0, 2, 3, 7)`:

1. K-map (`a` su righe `0,1`; `bc` su colonne `00, 01, 11, 10`):
   - Riga `a=0`: `[1 (m0), 0 (m1), 1 (m3), 1 (m2)]`
   - Riga `a=1`: `[0 (m4), 0 (m5), 1 (m7), 0 (m6)]`
2. Gruppi sugli `1`: `{m0, m2}` (bordi sinistra+destra, `a=0, c=0` → `a'c'`), `{m3, m7}` (colonna `bc=11` → `bc`). Nota: `{m2, m3}` non è necessario se `m2` e `m3` sono già coperti da `{0,2}` e `{3,7}`!
3. Quindi **`f_SOP = a'c' + bc`**.

## Esempio svolto livello esame: numeri primi con don't care + MUX 4-a-1 {#esempio-svolto}

**Traccia**: Dati 3 ingressi `a, b, c` (`a` MSB) che codificano `N ∈ [0, 6]` (`111 = 7` non si verifica mai), progettare `f = 1` se e solo se `N` è **primo** (`2, 3, 5`). Trovare tavola, SOP minima, POS minima e realizzazione con MUX 4-a-1 (`S1=a, S0=b`).

### 1. Tavola di verità

| # | `a b c` | `N` | `f` | Note |
|---|---|---|---|---|
| 0 | `0 0 0` | 0 | `0` | non primo |
| 1 | `0 0 1` | 1 | `0` | non primo |
| 2 | `0 1 0` | 2 | `1` | primo |
| 3 | `0 1 1` | 3 | `1` | primo |
| 4 | `1 0 0` | 4 | `0` | composto |
| 5 | `1 0 1` | 5 | `1` | primo |
| 6 | `1 1 0` | 6 | `0` | composto |
| 7 | `1 1 1` | 7 | `–` | impossibile (`dc`) |

### 2. SOP minima e POS minima

K-map (righe `a=0, 1`; colonne Gray `bc = 00, 01, 11, 10`):
- `a=0`: `[0, 0, 1, 1]` · `a=1`: `[0, 1, –, 0]`

- **SOP minima** (`ON = {2, 3, 5}`, `dc = {7}`):
  - `{2, 3}` (`010, 011`) → `` `b:a'b` ``
  - `{5, 7}` (`101, 111`) → `` `b:ac` ``
  - Risultato: `` `b:f = a'b + ac` `` (4 letterali).
- **POS minima** (`OFF = {0, 1, 4, 6}`, `dc = {7}`):
  - `{0, 1}` (`000, 001`) → `a=0, b=0` ⇒ `` `b:(a + b)` ``
  - `{4, 6}` (`100, 110`) → `a=1, c=0` ⇒ `` `b:(a' + c)` ``
  - Risultato: `` `b:f = (a + b)(a' + c)` `` (4 letterali).

### 3. Realizzazione con MUX 4-a-1 (`S1 = a, S0 = b`)

- `ab = 00` (righe 0,1 → `0, 0`) ⇒ **`d0 = 0`**
- `ab = 01` (righe 2,3 → `1, 1`) ⇒ **`d1 = 1`**
- `ab = 10` (righe 4,5 → `0, 1`) ⇒ uguale a `c` ⇒ **`d2 = c`**
- `ab = 11` (righe 6,7 → `0, –`) ⇒ scegliendo `– = 0` otteniamo **`d3 = 0`** (zero porte esterne!).

## Errori tipici {#errori-tipici}

- **Mettere `0` invece di `–` nelle combinazioni impossibili** (`e2.tt.dc`): blocca i gruppi grandi nella K-map.
- **Scrivere le colonne della K-map in ordine `00, 01, 10, 11`** (`e2.sop.notequiv`): rompe la proprietà di adiacenza.
- **Dimenticare di invertire i bit leggendo la POS** (`e2.pos.literals`): nella POS `0` → variabile vera, `1` → negata.
- **Includere gruppi ridondanti** (`e2.sop.notmin`): ogni gruppo tenuto nella soluzione finale deve avere almeno un `1` coperto *solo* da lui.
- **Nella PLA, non condividere prodotti tra uscite** (`e2.real.products`).

## Checklist prima di consegnare {#checklist}

- Hai verificato `f_SOP` e `f_POS` su almeno 3 righe della tavola (inclusa una con `0` e una con `1`)?
- Hai usato anche la K-map interattiva del Laboratorio durante lo studio per allenare l'occhio sui gruppi toroidali?
- Sul MUX hai verificato che `S1` sia il bit a peso maggiore (`ab = 10` corrisponde a `d2`)?
