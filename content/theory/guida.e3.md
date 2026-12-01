# Guida E3 — Analisi di circuiti sequenziali (da zero)

> Fonti: guida completa da zero per la tipologia E3 (appelli 2025–2026); teoria di riferimento: [Tabelle caratteristiche FF](#/teoria/ff/caratteristiche), [Mealy e Moore](#/teoria/fsm/mealy), [Analisi sequenziale](#/teoria/seq/analisi) e [Sequenza più breve](#/teoria/seq/sequenza-piu-breve).

Questa guida ti insegna da zero come affrontare **E3**: hai davanti lo schema di un circuito sequenziale con 2 o 3 flip-flop (`D`, `T` o `JK`) e devi capire **cosa fa il circuito** passo per passo, fino a disegnare l'automa e trovare la sequenza d'ingressi più corta da uno stato all'altro. *(È l'operazione inversa di E1 e si appoggia sull'analisi delle porte vista in E4.)*

## Partiamo da zero: capire i Flip-Flop per l'analisi {#da-zero}

In analisi il circuito ha già dei flip-flop collegati: a ogni colpo di clock (`CLK`) lo stato attuale **`y`** diventa **`y+`** secondo gli ingressi presenti un attimo *prima* del fronte di clock. Ecco le 3 regole da sapere a memoria (vedi [Caratteristiche FF](#/teoria/ff/caratteristiche)):

1. **Flip-Flop D** (*Delay / Memoria*): copia l'ingresso → **`y+ = D`**.
2. **Flip-Flop T** (*Toggle*): se `T = 0` mantiene `y`, se `T = 1` **ribalta** `y` (`0→1`, `1→0`) → **`y+ = T ⊕ y`**.
3. **Flip-Flop JK**:
   - `J=0, K=0`: **mantiene** (`y+ = y`)
   - `J=0, K=1`: **azzera** (`y+ = 0`)
   - `J=1, K=0`: **imposta a 1** (`y+ = 1`)
   - `J=1, K=1`: **commuta** (`y+ = y'`)
   - Formula compatta: **`y+ = J·y' + K'·y`**.
4. **Reset / Set asincroni** (scritta sul bordo inferiore del FF nello schema): `reset` (o `clear`) forza il FF a **`0`** all'avvio; `set` (o `preset`) lo forza a **`1`**.

## Come leggere la traccia nei primi 30 secondi {#leggere-traccia}

- Conta quanti flip-flop ci sono (`FF1, FF0`, quindi `2` o `3` bit di stato) e annota subito il **tipo** di ciascuno (`D`, `T` o `JK`).
- Guarda se in basso sotto i FF c'è `set`/`reset`, oppure se la traccia fissa uno stato iniziale nel testo.
- Controlla quanti ingressi primari ci sono (`A` oppure `A, B`) e come viene generata l'uscita `z`.

## Struttura e punteggio all'esame {#struttura}

1. **Equazioni di eccitazione** dei pin FF e di `z`: ~25%.
2. **Tabella degli stati futuri** `(y1+, y0+, …, z)`: ~30%.
3. **Automa a stati finiti** (riconoscimento Mealy vs Moore e tabella di transizione): ~25%.
4. **Stato iniziale (da reset) e sequenza più breve**: ~20%.

## Procedura passo-passo {#procedura}

### Passo 1 — Leggi le equazioni dal circuito {#passo-equazioni}

Segui i fili da sinistra (ingressi primari + uscite `y_i` dei FF) verso i pin `D / T / J / K` di ciascun FF e verso `z`. Fai attenzione a eventuali uscite `Q'` prese dal pin negato in basso dei FF e alle bollicine di `NAND`/`NOR`!

### Passo 2 — Compila la tabella con colonna intermedia dei pin {#passo-stato-futuro}

Per evitare errori di distrazione (specialmente su `T` e `JK`), aggiungi **sempre** una colonna intermedia con i valori calcolati dei pin del FF!
- Riga `(y1, y0, ingresso)`: calcola prima quanto valgono `T1`, `J0, K0`, `D0`…
- Poi applica la tabella caratteristica di ciascun FF per scrivere `y1+` e `y0+`, e calcola `z`.
- Vedi [Analisi sequenziale](#/teoria/seq/analisi).

### Passo 3 — Costruisci l'automa e distingui Mealy da Moore {#passo-automa}

1. **Mealy vs Moore**: guarda da cosa dipende `z`:
   - Se nell'equazione di `z` compare direttamente un **ingresso primario** (es. `z = A·y1`), l'uscita può cambiare anche mentre cambia `A` dentro lo stesso stato → **Mealy** (in tabella scrivi `stato_futuro / z`, es. `11/0`).
   - Se `z` dipende **solo dallo stato** `(y1, y0)` (o è proprio `y1`), è **Moore** (l'uscita è una proprietà dello stato). Vedi [Mealy e Moore](#/teoria/fsm/mealy).
2. Gli stati dell'automa sono direttamente i codici binari `(y1 y0)`.

### Passo 4 — Trova la sequenza più breve (BFS a strati) {#passo-sequenza}

1. Leggi lo stato iniziale (`set = 1`, `reset = 0` per ogni FF).
2. Cerca la sequenza minima verso `S_goal` **per distanza crescente** (BFS, mai a tentoni!):
   - **Lunghezza 1**: elenca tutti gli stati raggiungibili con 1 solo ingresso (`A=0`, `A=1`, …).
   - **Lunghezza 2**: da ciascuno di quelli nuovi di lunghezza 1, prova tutti gli ingressi ignorando gli stati già visitati prima.
   - Continua così finché compare `S_goal`, poi leggi a ritroso i simboli d'ingresso usati! Vedi [Sequenza più breve](#/teoria/seq/sequenza-piu-breve).

## Esempio base guidato: capire come un FF T + D evolve passo per passo {#esempio-base}

Immagina `FF1` di tipo **T** (`T1 = 1` sempre) e `FF0` di tipo **D** (`D0 = y1`), partendo da `00`:
- Clock 1: `T1=1` fa commutare `y1` (`0→1`), `D0 = y1 attuale = 0` porta `y0` a `0` ⇒ nuovo stato **`10`**.
- Clock 2: `T1=1` fa commutare `y1` (`1→0`), `D0 = y1 attuale = 1` porta `y0` a `1` ⇒ nuovo stato **`01`**.

## Esempio svolto livello esame: FF T + FF D con ingresso `A` {#esempio-svolto}

**Traccia**: Circuito con ingresso `A`, `FF1` (**T**, uscita `y1`, `reset`), `FF0` (**D**, uscita `y0`, `reset`) e uscita `z`. Connessioni: `` `b:T1 = A ^ y0` ``, `` `b:D0 = y1'` ``, `` `b:z = A * y1` ``. Ricavare tabella, automa e sequenza più breve dal reset allo stato `10`.

### 1. Equazioni caratteristiche

- `y1+ = T1 ⊕ y1 = (A ⊕ y0) ⊕ y1` · `y0+ = D0 = y1'` · `z = A·y1` (dipende da `A` → **Mealy**).

### 2. Tabella completa (con colonne intermedie dei pin!)

| `y1 y0` | `A` | `T1 = A⊕y0` | `D0 = y1'` | `y1+` (`T1⊕y1`) | `y0+` (`D0`) | `z` |
|---|---|---|---|---|---|---|
| `0 0` | `0` | `0` | `1` | `0` | `1` | `0` |
| `0 0` | `1` | `1` | `1` | `1` | `1` | `0` |
| `0 1` | `0` | `1` | `1` | `1` | `1` | `0` |
| `0 1` | `1` | `0` | `1` | `0` | `1` | `0` |
| `1 0` | `0` | `0` | `0` | `1` | `0` | `0` |
| `1 0` | `1` | `1` | `0` | `0` | `0` | `1` |
| `1 1` | `0` | `1` | `0` | `0` | `0` | `0` |
| `1 1` | `1` | `0` | `0` | `1` | `0` | `1` |

### 3. Tabella di transizione (Mealy)

| Stato | `A = 0` | `A = 1` |
|---|---|---|
| `00` | `01 / 0` | `11 / 0` |
| `01` | `11 / 0` | `01 / 0` |
| `10` | `10 / 0` | `00 / 1` |
| `11` | `00 / 0` | `10 / 1` |

### 4. Stato di reset e sequenza più breve verso `10`

- Entrambi i FF hanno `reset` ⇒ partenza: **`00`**.
- Passo 1: da `00` si raggiunge `01` (`A=0`) e `11` (`A=1`).
- Passo 2: da `11` con `A=1` si arriva direttamente a **`10`**!
- Risposta: sequenza **`1, 1`** (percorso `00 → 11 → 10`).

## Errori tipici {#errori-tipici}

- **Applicare la tabella caratteristica del FF sbagliato** (`e3.tab.charff`): es. scrivere `y+ = T` dimenticando di fare XOR con `y`, oppure scambiare `J` e `K`.
- **Perdere un `NOT` o un'uscita `Q'` leggendo lo schema** (`e3.eq`): segnati sempre tutte le inversioni prima di compilare la tabella.
- **Scambiare `set` (1) e `reset` (0)** (`seq.initial`) o riportare una sequenza valida ma **non minima** (`seq.notshortest`).

## Checklist prima di consegnare {#checklist}

- Hai inserito le colonne intermedie dei pin `T/J/K/D` nella brutta copia prima di calcolare `y+`?
- Hai simulato la sequenza finale partendo dallo stato iniziale di reset e controllando passo passo sui tuoi nodi di arrivare al target?
- Puoi esercitarti visivamente cliccando `CLK` nel Laboratorio Circuiti live e nei Diagrammi temporali!
