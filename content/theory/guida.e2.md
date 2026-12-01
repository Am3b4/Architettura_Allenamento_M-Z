# Guida E2 — Sintesi combinatoria e moduli MSI

> Fonti: procedura completa per gli esercizi d'esame di tipo E2 (appelli 2025–2026); vedi [Forme normali e canoniche](#/teoria/bool.forme/canoniche), [Mappe di Karnaugh](#/teoria/min.kmap/mappe), [Reti combinatorie](#/teoria/comb/sintesi) e [Moduli MSI](#/teoria/msi/mux).

L'esercizio **E2** chiede di tradurre una specifica a parole (logica aritmetica, comparatori, decodifiche, controlli con condizioni impossibili) in una rete combinatoria completa: tavola di verità, forme minime SOP/POS e realizzazione con moduli **MSI** (Multiplexer, ROM, PLA) oppure porte universali NAND/NOR.

## Struttura e punteggio all'esame {#struttura}

1. **Tavola di verità** (individuazione corretta di `0`, `1` e indifferenze `–`): ~30%.
2. **SOP minima e POS minima** da mappa di Karnaugh: ~40–45%.
3. **Realizzazione circuitalmente vincolata** (con MUX 4-a-1 / 2-a-1, PLA, ROM oppure solo porte NAND/NOR): ~25–30%.

## Procedura passo-passo {#procedura}

### Passo 1 — Estrai variabili e don't care dalla specifica {#passo-tavola}

1. Conta ingressi e uscite fissando l'ordine dei bit (solitamente MSB a sinistra: `a, b, c, d`).
2. Leggi con attenzione eventuali **condizioni impossibili** ("codici BCD non validi", "ingressi mai contemporaneamente alti", "numeri > 9"): quelle righe valgono **`–` (don't care)** e NON `0`! Vedi [Don't care](#/teoria/min.kmap/dont-care).
3. Compila le `2^n` righe in ordine decimale `0…2^n - 1` e ricontrolla eventuali uscite multiple (es. comparatore o sommatore con più uscite `f, g`).

### Passo 2 — K-map per SOP minima e POS minima {#passo-kmap}

1. Ricordati l'ordine **Gray** su righe e colonne (`00, 01, 11, 10`) e la **chiusura toroidale** (bordo destro adiacente al sinistro, superiore all'inferiore, e i 4 angoli adiacenti tra loro!). Vedi [Mappe di Karnaugh](#/teoria/min.kmap/mappe).
2. **SOP minima**: raggruppa tutti gli **`1`** usando gruppi di potenza di 2 (`1, 2, 4, 8`) più grandi possibile, includendo i `–` solo quando allargano un gruppo. Non coprire un `–` da solo! Vedi [SOP minima](#/teoria/min.kmap/sop-minima).
3. **POS minima**: raggruppa tutti gli **`0`** nello stesso modo, leggendo per ciascun gruppo una *somma* con i bit **invertiti** (`0 → v`, `1 → v'`). Vedi [POS minima](#/teoria/min.kmap/pos-minima).

### Passo 3 — Realizzazione con modulo MSI richiesto {#passo-msi}

- **Con Multiplexer (`2^k`-a-1)**:
  - Usa `k` variabili sui piedini di selezione (es. `S1 = a, S0 = b` per un MUX 4-a-1).
  - La funzione residua di ogni riga/coppia si legge direttamente dalle righe della tavola corrispondenti a quel codice dei selettori (`0`, `1`, `v` oppure `v'`). Puoi usare anche lo sviluppo di Shannon, vedi [Sintesi con MUX](#/teoria/msi/sintesi-mux).
  - Con **MUX 2-a-1** a più livelli, valuta quale variabile come selettore d'uscita produce sotto-funzioni più semplici (costanti o un solo MUX di primo livello). Vedi [Alberi di MUX](#/teoria/msi/mux-albero).
- **Con ROM**: una ROM con `n` ingressi di indirizzo e `m` uscite memorizza l'intera tavola di verità (`2^n` parole × `m` bit). Nessuna minimizzazione necessaria; specifica i contenuti di ogni cella (es. `0, 1, –`). Vedi [ROM](#/teoria/msi/rom).
- **Con PLA**: minimizza **congiuntamente** le più uscite `f, g` per **condividere i termini prodotto** nel piano AND (anche scegliendo implicanti non minimi per singola uscita pur di ridurre il numero totale di righe del piano AND!). Vedi [PLA](#/teoria/msi/pla).
- **All-NAND / All-NOR**: converti la SOP minima in NAND-NAND o la POS minima in NOR-NOR applicando la doppia negazione e De Morgan. Vedi [NAND](#/teoria/bool.universali/nand) e [NOR](#/teoria/bool.universali/nor).

## Esempio svolto: controllore di numeri primi con don't care {#esempio-svolto}

**Traccia**: Dati 3 ingressi `a, b, c` (con `a` MSB) che rappresentano un intero naturale `N ∈ [0, 6]` (la combinazione `111 = 7` non si verifica mai), progettare una rete la cui uscita `f` vale `1` se e solo se `N` è un **numero primo** (`2, 3, 5`). Ricavare SOP minima, POS minima e realizzazione con un MUX 4-a-1 (`a, b` ai selettori).

### 1. Tavola di verità

| # | `a b c` | `N` | `f` | Motivo |
|---|---|---|---|---|
| 0 | `0 0 0` | 0 | `0` | 0 non è primo |
| 1 | `0 0 1` | 1 | `0` | 1 non è primo |
| 2 | `0 1 0` | 2 | `1` | primo |
| 3 | `0 1 1` | 3 | `1` | primo |
| 4 | `1 0 0` | 4 | `0` | composto |
| 5 | `1 0 1` | 5 | `1` | primo |
| 6 | `1 1 0` | 6 | `0` | composto |
| 7 | `1 1 1` | 7 | `–` | impossibile (`dc`) |

### 2. SOP minima e POS minima

Disponiamo sulla K-map (righe `a = 0, 1`, colonne `bc = 00, 01, 11, 10`):

- Riga `a = 0`: `[0, 0, 1, 1]` (`m0, m1, m3, m2`)
- Riga `a = 1`: `[0, 1, –, 0]` (`m4, m5, d7, m6`)

- **SOP minima** (copriamo gli `1` in `{2, 3, 5}` con `dc = {7}`):
  - `{2, 3}` (`010, 011`) → `` `b:a'b` ``
  - `{5, 7}` (`101, 111`) → `` `b:ac` ``
  - Risultato: `` `b:f = a'b + ac` `` (2 prodotti, 4 letterali).
- **POS minima** (copriamo gli `0` in `{0, 1, 4, 6}` con `dc = {7}`):
  - Gruppo `{0, 1}` (`000, 001`) → `a = 0, b = 0` ⇒ `` `b:(a + b)` ``
  - Gruppo `{4, 6}` (`100, 110`) → `a = 1, c = 0` ⇒ `` `b:(a' + c)` ``
  - Risultato: `` `b:f = (a + b)(a' + c)` `` (2 somme, 4 letterali).

### 3. Realizzazione con MUX 4-a-1 (selettori `S1 = a, S0 = b`)

Leggiamo ogni coppia di righe della tavola al variare di `c`:

| `a b` | Righe (`c=0, c=1`) | `f` rispetto a `c` | Ingresso MUX |
|---|---|---|---|
| `0 0` | `0, 0` | sempre `0` | `d0 = 0` |
| `0 1` | `1, 1` | sempre `1` | `d1 = 1` |
| `1 0` | `0, 1` | uguale a `c` | `d2 = c` |
| `1 1` | `0, –` | `0` (scegliendo `–` = `0`) oppure `c` (scegliendo `–` = `1`) | `d3 = 0` (più semplice!) |

Collegamento finale: un MUX 4-a-1 con `S1 = a`, `S0 = b`, `d0 = 0`, `d1 = 1`, `d2 = c`, `d3 = 0` (zero porte logiche esterne!).

## Errori tipici {#errori-tipici}

- **Mettere `0` invece di `–` sulle righe impossibili** (`e2.tt.dc`): perdi le semplificazioni migliori in K-map.
- **Ordine non-Gray nella K-map** (scrivere `00, 01, 10, 11` al posto di `00, 01, 11, 10`) (`e2.sop.notequiv`): falsi adiacenze e l'espressione non coincide con la tavola!
- **Dimenticare di complementare i bit leggendo gli zeri per la POS** (`e2.pos.literals`): nella POS un bit a `1` diventa variabile negata (`v'`), uno a `0` diventa `v`.
- **Includere termini ridondanti non primi o non minimali** (`e2.sop.notmin`): ricontrolla che ogni gruppo contenga almeno un `1` (o `0` per la POS) *non* coperto da nessun altro gruppo.
- **Nella PLA, non condividere prodotti tra uscite diverse** (`e2.real.products`): ricorda che in una PLA conta il *numero di righe distinte* del piano AND, non la minimalità isolata delle singole funzioni.

## Checklist rapida prima di consegnare {#checklist}

- Hai controllato sulla tavola originale 2–3 righe sostituendo i valori dentro `f_SOP` e `f_POS`? Devono coincidere su tutti i mintermini non don't care!
- Sulla PLA hai verificato se due uscite possono condividere un prodotto comune?
- Sui MUX l'ordine dei selettori `(S1, S0)` corrisponde esattamente al peso binario dei dati `d0…d3`?
