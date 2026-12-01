# Guida E4 — Analisi di circuiti combinatori da figura (da zero)

> Fonti: guida completa da zero per la tipologia E4 (appelli 2025–2026); teoria di riferimento: [Analisi combinatoria](#/teoria/comb/analisi), [Multiplexer](#/teoria/msi/mux), [PLA](#/teoria/msi/pla) e [Mappe di Karnaugh](#/teoria/min.kmap/mappe).

Questa guida spiega da zero come risolvere l'esercizio **E4**: partire da un circuito disegnato (con porte logiche, oppure reti di **MUX** 4-a-1 / 2-a-1, oppure una **PLA**), tradurlo in formule booleane, compilarne la tavola di verità e trovare la forma minima. *(Saper leggere porte e MUX ti servirà poi anche per i circuiti sequenziali di E3.)*

## Partiamo da zero: riconoscere i blocchi nello schema {#da-zero}

Prima di scrivere formule, assicurati di saper leggere i 3 tipi di blocchi disegnati:

1. **Porte logiche**:
   - Rettangolo piatto a sinistra, curvo a destra (`&`) = **AND** (`a · b`). Con un cerchietto sulla punta = **NAND** (`(ab)'`).
   - Punta concava a sinistra (`≥1`) = **OR** (`a + b`). Con cerchietto = **NOR** (`(a + b)'`).
   - Doppia curva a sinistra (`=1`) = **XOR** (`a ⊕ b = a'b + ab'`). Con cerchietto = **XNOR** (`ab + a'b'`).
   - Triangolo con cerchietto = **NOT** (`a'`).
2. **Multiplexer (`2^k`-a-1)**: un deviatore guidato dai selettori in basso/alto. Se hai 2 selettori `(S1, S0)` e 4 ingressi dati `d0, d1, d2, d3`, passa `d_i` corrispondente al numero binario `S1 S0`:
   `Y = S1'S0'·d0 + S1'S0·d1 + S1S0'·d2 + S1S0·d3`. Vedi [MUX](#/teoria/msi/mux).
3. **PLA (Programmable Logic Array)**: matrice superiore **AND** (ogni riga orizzontale è un prodotto dei letterali dove vedi una `×`) e matrice **OR** (ogni colonna d'uscita somma con OR i prodotti segnati con `×`). Vedi [PLA](#/teoria/msi/pla).

## Come leggere la traccia nei primi 30 secondi {#leggere-traccia}

- Individua a sinistra tutti gli **ingressi primari** (es. `a, b, c`) e a destra l'**uscita finale** (spesso `f = Y + Z`).
- Controlla se qualche filo d'ingresso di una porta o di un MUX è collegato a una **costante `0` o `1`**, oppure ha una bollicina di negazione sul pin!

## Struttura e punteggio all'esame {#struttura}

1. **Espressioni dirette** dei rami intermedi (`Y, Z`) e di `f`: ~35%.
2. **Tavola di verità** completa: ~35%.
3. **Forma minima SOP** (e/o POS): ~30%.

## Procedura passo-passo {#procedura}

### Passo 1 — Ricava l'espressione procedendo da sinistra a destra {#passo-analisi}

1. Dai un nome ai fili intermedi sullo schema (`t1, t2, …`) e scrivi l'equazione di ciascun componente in ordine di livello.
2. **Per i MUX**: scrivi esplicitamente i 4 termini (per MUX 4-a-1) o i 2 termini (per MUX 2-a-1: `S'·d0 + S·d1`), poi cancella subito qualsiasi ramo il cui dato vale `0`! Se ci sono **due livelli di MUX 2-a-1** (`M1` e `M2` che entrano in `M3`), calcola prima `M1` e `M2` separatamente e sostituiscili in `M3`.
3. **Non semplificare di fretta in testa** sui fili con `NAND`/`NOR`: scrivi prima `(X · Y)'` con le parentesi e solo alla riga successiva applica De Morgan! Vedi [Analisi](#/teoria/comb/analisi).

### Passo 2 — Compila la tavola di verità con doppio controllo {#passo-tavola}

1. Elenca le `2^n` righe da `0` a `2^n − 1` e calcola `Y` e `Z` separatamente prima di fare `f = Y + Z`.
2. **Verifica fisica sullo schema**: scegli 2 righe casuali (es. `011` e `101`) e segui i fili `0` e `1` direttamente sulla figura! Se il bit in fondo a `f` diverge dalla tua tabella, ricontrolla il Passo 1.

### Passo 3 — Minimizza con la mappa di Karnaugh {#passo-min}

Porta la colonna `f` dentro una K-map (ordine Gray `00, 01, 11, 10`) e ricava la [SOP minima](#/teoria/min.kmap/sop-minima). Spesso due sottoreti (`Y` e `Z`) si semplificano molto insieme!

## Esempio base guidato: MUX 2-a-1 {#esempio-base}

Un MUX 2-a-1 ha selettore `S = a`, ingressi `d0 = b`, `d1 = b'`, e uscita `Y`:

1. Formula diretta: `Y = a' · d0 + a · d1 = a'b + ab'` (è esattamente `a ⊕ b`!).
2. Tavola su `(a, b)`: `00→0`, `01→1`, `10→1`, `11→0`.

## Esempio svolto livello esame: MUX 4-a-1 + AND su `f = Y + Z` {#esempio-svolto}

**Traccia**: Rete su `a, b, c` formata da un MUX 4-a-1 (`S1 = a`, `S0 = b`, `d0 = 0`, `d1 = c`, `d2 = c'`, `d3 = 1` → uscita `Y`), una porta AND che calcola `` `b:Z = a' * c` `` e un OR finale `` `b:f = Y + Z` ``.

### 1. Equazioni dallo schema

- Dal MUX: `Y = a'b'·0 + a'b·c + ab'·c' + ab·1 = a'bc + ab'c' + ab`.
- Dalla AND: `Z = a'c`.
- Dall'OR finale: `` `b:f = a'bc + ab'c' + ab + a'c` ``.

### 2. Tavola di verità

| # | `a b c` | `Y` | `Z` | `f = Y + Z` |
|---|---|---|---|---|
| 0 | `0 0 0` | `0` | `0` | `0` |
| 1 | `0 0 1` | `0` | `1` | `1` |
| 2 | `0 1 0` | `0` | `0` | `0` |
| 3 | `0 1 1` | `1` | `1` | `1` |
| 4 | `1 0 0` | `1` | `0` | `1` |
| 5 | `1 0 1` | `0` | `0` | `0` |
| 6 | `1 1 0` | `1` | `0` | `1` |
| 7 | `1 1 1` | `1` | `0` | `1` |

### 3. SOP minima da K-map (`ON = {1, 3, 4, 6, 7}`)

- `{1, 3}` (`001, 011`) → `` `b:a'c` `` (assorbe `a'bc`!).
- `{4, 6}` (`100, 110`) → `` `b:ac'` ``.
- `{6, 7}` (`110, 111`) → `` `b:ab` `` (oppure `{3, 7}` → `` `b:bc` ``).
- Risultato minimo: `` `b:f = a'c + ac' + ab` `` (6 letterali).

## Errori tipici {#errori-tipici}

- **Scambiare l'ordine `S1` e `S0` sui MUX 4-a-1** (`e4.alg`): `S1` è il bit più significativo e distingue `{d0,d1}` da `{d2,d3}`.
- **Dimenticare le bollicine d'inversione di `NAND`/`NOR`** (`e4.alg`): `(x + y)' = x' y'`.
- **Sbagliare qualche riga della tavola** (`e4.tt.row`): verifica sempre almeno due righe simulando i `0/1` sullo schema (puoi anche allenarti nel Laboratorio Circuiti!).
- **Consegnare la SOP di partenza senza averla minimizzata** (`e4.min.notmin`).

## Checklist prima di consegnare {#checklist}

- Hai controllato l'ordine dei selettori sul MUX o tutte le `×` sui piani della PLA?
- Hai sommato `Y + Z` nella colonna `f` (non lasciando solo `Y`)?
- La SOP minima copre esattamente gli stessi `1` della tavola senza termini superflui?
