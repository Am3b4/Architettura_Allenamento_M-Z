# Guida E3 — Analisi di circuiti sequenziali

> Fonti: procedura completa per gli esercizi d'esame di tipo E3 (appelli 2025–2026); vedi [Tabelle caratteristiche dei flip-flop](#/teoria/ff/caratteristiche) e [Analisi sequenziale](#/teoria/seq/analisi).

L'esercizio **E3** è il percorso inverso di E1: parti da uno **schema circuitale già disegnato** (con 2 o 3 flip-flop di tipo D, JK o T e alcune porte combinatorie) e devi ricostruirne matematicamente il funzionamento fino al diagramma degli stati e a una sequenza minima d'ingresso.

## Struttura e punteggio all'esame {#struttura}

1. **Equazioni di eccitazione** dei flip-flop e dell'eventuale uscita `z`: ~25%.
2. **Tabella delle transizioni / stati futuri** (stato futuro `y1+, y0+, …` ed eventuale uscita `z`): ~30%.
3. **Automa a stati finiti** (riconoscimento Mealy vs Moore e tabella/diagramma degli stati): ~25%.
4. **Domanda operativa** (stato iniziale da *set/reset* asincroni e sequenza di ingressi più breve verso uno stato obiettivo): ~20%.

## Procedura passo-passo {#procedura}

### Passo 1 — Leggi le equazioni dal circuito {#passo-equazioni}

1. Identifica gli **ingressi primari** (es. `A` o `A, B`) e le **uscite di stato** dei flip-flop (`y1, y0`, con indice maggiore MSB a sinistra).
2. Segui a ritroso i fili che entrano nei pin di ogni FF (`D`, oppure `T`, oppure `J` e `K`) e nel pin `z`. Attento ai **pallini d'inversione** (`NOT`, `NAND`, `NOR`, o uscite negate `Q'` dei flip-flop)!
3. Scrivi le equazioni nella forma più chiara possibile (non è obbligatorio minimizzarle qui, ma portarle a una somma di prodotti leggibile riduce gli errori di calcolo al passo 2).

### Passo 2 — Calcola le equazioni di stato futuro `y_i+` {#passo-stato-futuro}

Per passare dagli ingressi del FF al valore di `y+` al colpo di clock successivo, sostituisci le tue equazioni dentro l'**equazione caratteristica** di ciascun FF (vedi [Tabelle caratteristiche](#/teoria/ff/caratteristiche)):

- **Tipo D**: `y+ = D`
- **Tipo T**: `y+ = T ⊕ y = T · y' + T' · y` (commuta quando `T = 1`, mantiene quando `T = 0`)
- **Tipo JK**: `y+ = J · y' + K' · y` (memorizza se `00`, forza `0` se `01`, forza `1` se `10`, **commuta** `y'` se `11`)

Consiglio d'oro: calcola **separatamente** per ogni riga `(y1, y0, ingresso)` i valori intermedi di `T/J/K` e poi applica la regola del flip-flop! Farlo a mente in un solo passaggio è la causa numero uno di errori su `JK` e `T`.

### Passo 3 — Classifica e disegna l'automa (Mealy vs Moore) {#passo-automa}

1. Guarda l'equazione di **`z`**:
   - Contiene un ingresso primario (es. `A`) che non si semplifica? È un automa di **Mealy** (uscita sugli archi `A/z`).
   - Dipende solo da `(y1, y0)` o coincide con una uscita `Q` di un FF? È un automa di **Moore** (uscita dentro gli stati `stato / z`).
   - Vedi [Mealy](#/teoria/fsm/mealy) e [Moore](#/teoria/fsm/moore).
2. Gli stati sono direttamente i codici `(y1 y0)` (es. `00, 01, 10, 11`). Compila ogni riga della tabella di transizione copiando `y1+ y0+` e `z` dalla tabella del passo 2.

### Passo 4 — Reset asincrono e sequenza di ingressi più breve {#passo-sequenza}

1. Guarda il bordo inferiore dei flip-flop nello schema:
   - Etichetta `reset` (o `clear`): quel FF parte a **`0`**.
   - Etichetta `set` (o `preset`): quel FF parte a **`1`**.
   - Se manca nello schema, la traccia assegna lo stato iniziale nel testo.
2. Per trovare la **sequenza più breve** dallo stato iniziale `S_start` allo stato obiettivo `S_goal`:
   - Esegui una **ricerca in ampiezza (BFS) a strati** a partire da `S_start`:
     - Distanza 1: stati raggiungibili in 1 colpo di clock (prova `0`, poi `1`...).
     - Distanza 2: da quelli nuovi di distanza 1, prova tutti gli ingressi, segnando solo gli stati non ancora visitati.
   - Appena tocchi `S_goal`, leggi i simboli d'ingresso lungo il percorso! Vedi [Sequenza più breve](#/teoria/seq/sequenza-piu-breve).

## Esempio svolto: analisi con FF T e FF D {#esempio-svolto}

**Traccia**: Il circuito ha ingresso `A`, due flip-flop (`FF1` di tipo **T** con uscita `y1` e `reset` attivo; `FF0` di tipo **D** con uscita `y0` e `reset` attivo) e uscita `z`. Le connessioni lette dallo schema sono: `` `b:T1 = A ^ y0` ``, `` `b:D0 = y1'` ``, `` `b:z = A * y1` ``. Ricavare tabella, automa e sequenza più breve dallo stato di reset a `10`.

### 1. Equazioni caratteristiche

- `y1+ = T1 ⊕ y1 = (A ⊕ y0) ⊕ y1` (1 quando `A, y0, y1` contengono un numero dispari di `1`).
- `y0+ = D0 = y1'`.
- `z = A · y1` (dipende direttamente dall'ingresso `A` → automa di **Mealy**).

### 2. Tabella degli stati futuri

| `y1 y0` | `A` | `T1 = A⊕y0` | `D0 = y1'` | `y1+` (`T1⊕y1`) | `y0+` (`D0`) | `z = A·y1` |
|---|---|---|---|---|---|---|
| `0 0` | `0` | `0` | `1` | `0` | `1` | `0` |
| `0 0` | `1` | `1` | `1` | `1` | `1` | `0` |
| `0 1` | `0` | `1` | `1` | `1` | `1` | `0` |
| `0 1` | `1` | `0` | `1` | `0` | `1` | `0` |
| `1 0` | `0` | `0` | `0` | `1` | `0` | `0` |
| `1 0` | `1` | `1` | `0` | `0` | `0` | `1` |
| `1 1` | `0` | `1` | `0` | `0` | `0` | `0` |
| `1 1` | `1` | `0` | `0` | `1` | `0` | `1` |

### 3. Automa di Mealy risultante

| Stato | `A = 0` | `A = 1` |
|---|---|---|
| `00` | `01 / 0` | `11 / 0` |
| `01` | `11 / 0` | `01 / 0` |
| `10` | `10 / 0` | `00 / 1` |
| `11` | `00 / 0` | `10 / 1` |

### 4. Reset e sequenza più breve verso `10`

- Entrambi i FF hanno `reset` ⇒ stato iniziale dopo reset: **`00`**.
- Visita BFS da `00`:
  - Passo 1: da `00` con `A=0 → 01`; con `A=1 → 11`. (Nessuno è `10`).
  - Passo 2: da `01` raggiungiamo `11` (già visto) e `01` (già visto); da `11` con `A=0 → 00` (già visto), con **`A=1 → 10`**!
- Sequenza più breve: **`1, 1`** (percorso `00 → 11 → 10`, lunghezza 2).

## Errori tipici {#errori-tipici}

- **Applicare l'equazione caratteristica sbagliata (`e3.tab.charff`)**: trattare un flip-flop `T` come `D` (dimenticare lo XOR con `y` attuale), oppure scambiare `J` e `K` (`10` resetta, non setta — no, `J=1, K=0` **setta**, `J=0, K=1` **resetta**!).
- **Leggere una NAND/NOR come AND/OR senza inversione finale** (`e3.eq`): segnati ogni bollicina di negazione man mano che attraversi le porte.
- **Confondere `set` e `reset` dei flip-flop** (`seq.initial`): controlla quale etichetta compare sotto ogni FF prima di cercare il cammino minimo.
- **Scrivere una sequenza che arriva all'obiettivo ma NON è la più breve** (`seq.notshortest`): usa sempre il controllo a livelli (distanza 1, poi 2, poi 3…) invece di seguire il primo cammino trovato a caso.

## Checklist rapida prima di consegnare {#checklist}

- Hai verificato sul circuito le bollicine d'inversione su porte e su eventuali uscite `Q'` dei FF?
- Per ogni flip-flop hai usato la tabella caratteristica giusta (`D`, `T`, `JK`)?
- Con 1 ingresso hai verificato 2 uscite per ciascuno stato nella tabella dell'automa?
- Hai simulato passo passo la sequenza di ingresso finale partendo dallo stato di reset e controllato di arrivare davvero allo stato target?
