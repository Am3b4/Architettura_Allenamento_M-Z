# Guida E4 — Analisi di circuiti combinatori da figura

> Fonti: procedura completa per gli esercizi d'esame di tipo E4 (appelli 2025–2026); vedi [Analisi combinatoria](#/teoria/comb/analisi), [Multiplexer](#/teoria/msi/mux), [PLA](#/teoria/msi/pla) e [Semplificazione algebrica](#/teoria/bool.alg/semplificazione).

L'esercizio **E4** fornisce uno schema circuitale combinatorio (composto da **porte logiche**, oppure da una rete di **Multiplexer** 4-a-1 / 2-a-1, o da una **PLA** che alimenta un blocco di somma finale `f = Y + Z`) e chiede di ricavarne l'espressione booleana, la tavola di verità e la forma minima.

## Struttura e punteggio all'esame {#struttura}

1. **Espressioni algebriche** dirette dei nodi intermedi (`Y, Z`) e/o dell'uscita `f`: ~35%.
2. **Tavola di verità** completa su tutti gli ingressi: ~35%.
3. **Forma minima SOP** (o POS se richiesta): ~30%.

## Procedura passo-passo {#procedura}

### Passo 1 — Dai nomi ai fili sullo schema {#passo-analisi}

Etichetta ogni uscita di porta o modulo sullo schema con un nome temporaneo (`t1, t2, …`) e procedi per livelli da sinistra (ingressi) verso destra (uscita):

- **Porte logiche**:
  - `AND` → prodotto; `OR` → somma; `XOR` (`⊕`) → `a'b + ab'`; `XNOR` → `ab + a'b'`.
  - Attenzione alle **bollicine** (`NAND = (xy)'`, `NOR = (x + y)'`, triangolo con bollicina = `NOT`): non distribuire il complemento a mente senza riscrivere il passaggio con De Morgan! Vedi [Analisi di reti combinatorie](#/teoria/comb/analisi).
- **Multiplexer (`2^k`-a-1)**:
  - Scrivi la forma di Shannon espansa rispetto ai selettori:
    - **MUX 2-a-1** con selettore `S` e dati `d0, d1`: `out = S'·d0 + S·d1`.
    - **MUX 4-a-1** con selettori `S1, S0` (MSB `S1` a sinistra!) e dati `d0…d3`: `out = S1'S0'·d0 + S1'S0·d1 + S1 S0'·d2 + S1 S0·d3`.
  - Se un dato vale **`0`**, quel termine sparisce! Se un dato vale **`1`**, resta solo il mintermine dei selettori (`S1 S0`). Vedi [Multiplexer](#/teoria/msi/mux).
  - Con **due livelli di MUX 2-a-1**, ricava prima `M1` e `M2` e poi sostituisci nella formula di `M3 = S_3'·M1 + S_3·M2`.
- **PLA**:
  - Ogni riga orizzontale (linea prodotto) ha dei pallini/connessioni sulle linee verticali dei letterali (veri o negati): leggi il prodotto `P_k`.
  - Le linee verticali di uscita (`Y`, `Z`) sommano (OR) i prodotti segnati nella matrice OR: `Y = Σ P_k`. Vedi [PLA](#/teoria/msi/pla).

### Passo 2 — Compila la tavola di verità {#passo-tavola}

Puoi compilare la tavola in due modi — il secondo è un ottimo controllo incrociato:

1. **Da espressione**: per ogni combinazione `0…2^n - 1` sostituisci `0/1` nell'espressione di `Y, Z, f` (o nella forma SOP dei prodotti già trovati).
2. **Simulazione diretta sullo schema**: per 2 o 3 righe campione, inserisci i valori `0/1` sui fili d'ingresso sullo schema e propaga manualmente verso destra! Se il risultato differisce dalla formula scritta al Passo 1, hai appena scovato un errore di lettura/De Morgan.

### Passo 3 — Minimizza l'uscita finale `f` {#passo-min}

Trasferisci la colonna `f` della tavola in una [mappa di Karnaugh](#/teoria/min.kmap/mappe) e ricava la [SOP minima](#/teoria/min.kmap/sop-minima) (o la POS minima). Controlla che l'espressione del Passo 1 e quella minima del Passo 3 coincidano riga per riga!

## Esempio svolto: rete mista MUX 4-a-1 + porta AND su `f = Y + Z` {#esempio-svolto}

**Traccia**: Uno schema a 3 ingressi `a, b, c` contiene un MUX 4-a-1 con selettori `S1 = a`, `S0 = b` e dati `d0 = 0`, `d1 = c`, `d2 = c'`, `d3 = 1` (uscita `Y`), una porta AND che genera `` `b:Z = a' * c` ``, e una porta OR finale che calcola `` `b:f = Y + Z` ``. Trovare espressione di `f`, tavola di verità e SOP minima.

### 1. Lettura dallo schema

- Dal MUX: `Y = a'b'·(0) + a'b·(c) + ab'·(c') + ab·(1) = a'bc + ab'c' + ab`.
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

### 3. SOP minima (dalla K-map su `{1, 3, 4, 6, 7}`)

- `{1, 3}` (`001, 011`) → `` `b:a'c` ``
- `{4, 6}` (`100, 110`) → `` `b:ac'` ``
- `{6, 7}` (`110, 111`) → `` `b:ab` `` (oppure `{3, 7}` → `` `b:bc` ``, che però coprirebbe comunque 6 con `ac'`; quindi due soluzioni minime equivalenti: `` `b:a'c + ac' + ab` `` oppure `` `b:a'c + ac' + bc` ``, entrambe da 6 letterali).

Verifica rapida sulla tavola: in `` `b:a'c + ac' + ab` ``, per `000 → 0`, `001 → 1`, `010 → 0`, `011 → 1`, `100 → 1`, `101 → 0`, `110 → 1`, `111 → 1` → identico!

## Errori tipici {#errori-tipici}

- **Scambiare l'ordine dei selettori del MUX** (`S1` e `S0`) (`e4.alg`): invertendo MSB e LSB scambi `d1` e `d2` nella formula.
- **Sbagliare De Morgan su bollicine NAND/NOR** (`e4.alg`): `(ab)' = a' + b'`, mai `a'b'`! Vedi [Teoremi di Boole](#/teoria/bool.alg/teoremi).
- **Scrivere nella tavola solo `Y` dimenticando di sommarla con `Z`** (`e4.tt.row`): controlla sempre qual è l'uscita principale richiesta (`f = Y + Z`).
- **Espressione del passo 3 equivalente ma NON minima** (`e4.min.notmin`): anche se `f` iniziale ha pochi termini, controlla sulla K-map se c'è un consenso o un assorbimento nascosto (qui `a'bc` era già assorbito da `a'c`!).

## Checklist rapida prima di consegnare {#checklist}

- Hai controllato il verso degli ingressi di selezione `(S1, S0)` rispetto a `d0, d1, d2, d3`?
- Hai verificato almeno 2 righe della tavola simulando i valori direttamente sulle porte del circuito?
- La tua SOP minima copre esattamente gli stessi `1` della tavola senza nessun gruppo ridondante?
