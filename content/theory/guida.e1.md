# Guida E1 — Sintesi di reti sequenziali

> Fonti: procedura completa per gli esercizi d'esame di tipo E1 (appelli 2025–2026); vedi le schede [Automi di Mealy e di Moore](#/teoria/fsm/mealy), [Latch e flip-flop](#/teoria/ff/eccitazione) e [Analisi e sintesi di reti sequenziali](#/teoria/seq/sintesi).

L'esercizio **E1** è quasi sempre quello con il peso maggiore nello scritto (circa 7–8 punti su 30). Chiede di progettare una **rete sequenziale sincrona** a partire da una specifica testuale (riconoscitore di sequenza, distributore, arbitro o controllore), passando in modo ordinato dall'automa fino allo schema circuitale con flip-flop (o ROM).

## Struttura e punteggio all'esame {#struttura}

Le 5 fasi richieste dalla consegna corrispondono alle parti della rubrica:

1. **Automa a stati finiti** (Mealy o Moore, se richiesto esplicitamente dalla traccia): ~25–30% del punteggio.
2. **Codifica degli stati** (scelta numero di flip-flop e assegnamento dei codici binari): ~10%.
3. **Tabella delle transizioni codificata e delle eccitazioni** dei flip-flop: ~25%.
4. **Minimizzazione delle equazioni** di eccitazione e d'uscita tramite mappe di Karnaugh: ~20%.
5. **Disegno del circuito** (con porte logiche + flip-flop, oppure con ROM + registro): ~15%.

Ricorda la regola dell'**errore propagato**: se sbagli l'automa al passo 1, ma codifichi, ricavi le tabelle, minimizzi e disegni correttamente *il tuo* automa, non perdi i punti delle parti successive. Ecco perché conviene lavorare con metodo e coerenza interna a ogni passaggio.

## Procedura passo-passo {#procedura}

### Passo 1 — Scegli Mealy o Moore e disegna l'automa {#passo-automa}

1. Leggi se il testo impone **Mealy** (uscita sugli archi `x/z`) o **Moore** (uscita dentro lo stato `S / z`). Se non è imposto, Mealy di solito richiede uno stato in meno nei riconoscitori. Vedi [Mealy](#/teoria/fsm/mealy) e [Moore](#/teoria/fsm/moore).
2. Fissa lo **stato iniziale** `S0` ("nessun bit utile ancora visto") e indica esplicitamente cosa rappresenta ciascuno stato ("prefisso visto finora").
3. Verifica la **completezza** dell'automa: per ogni stato devono uscire archi per *tutte* le combinazioni d'ingresso (per 1 bit `x`: sia `0` sia `1`; per 2 bit `A, B`: tutte e 4 `00, 01, 10, 11`).
4. Controlla il testo su due punti critici:
   - **Sovrapposizione** ("sequenze anche sovrapposte" vs "riparte da zero dopo il riconoscimento"): in caso di sovrapposizione, dopo l'ultimo bit riconosciuto non torni necessariamente in `S0`, ma nello stato corrispondente al suffisso utile più lungo. Vedi [Riconoscitori](#/teoria/fsm/riconoscitori).
   - **Test su sequenza critica**: simula a mano una stringa di 6–8 bit (con falsi prefissi, ripetizioni e sovrapposizioni) prima di passare al passo 2.

### Passo 2 — Minimizzazione opzionale e codifica degli stati {#passo-codifica}

1. Se hai più di 4 stati o sospetti stati ridondanti, applica la [minimizzazione degli automi](#/teoria/fsm/minimizzazione) (tabella triangolare) prima di codificare.
2. Con `S` stati servono `n = ⌈log2(S)⌉` flip-flop:
   - 2 stati → 1 FF (`y0`)
   - 3–4 stati → 2 FF (`y1, y0`)
   - 5–8 stati → 3 FF (`y2, y1, y0`)
3. Assegna allo stato iniziale il codice `00…0` (comodo per il reset asincrono). Se restano codici binari non usati (es. `11` con 3 stati), saranno **don't care (`–`)** nelle colonne di eccitazione e uscita!

### Passo 3 — Tabella degli stati futuri e delle eccitazioni {#passo-tabelle}

Costruisci la tabella con tutte le `2^(n + m)` righe (stato presente `y1 y0` + ingressi `x`), in ordine binario standard (`0, 1, 2, …`):

1. Per ogni codice usato, trascrivi stato futuro codificato `Y1 Y0` e uscita `z`. Per i codici non usati scrivi `–` su tutte le colonne di uscita/stato futuro.
2. Leggi dalla traccia il **tipo di flip-flop** imposto (D, JK, T o SR) e consulta le [tabelle di eccitazione](#/teoria/ff/eccitazione):
   - **FF D**: `D = Y` (identico allo stato futuro).
   - **FF T**: `T = y ⊕ Y` (`0` se resta uguale, `1` se commuta).
   - **FF JK**: `0→0: 0 –`, `0→1: 1 –`, `1→0: – 1`, `1→1: – 0`.
   - **FF SR**: `0→0: 0 –`, `0→1: 1 0`, `1→0: 0 1`, `1→1: – 0`.
3. Se il testo chiede realizzazione **con ROM**, non servono le colonne di eccitazione dei FF (la ROM si collega direttamente a FF tipo D: memorizza direttamente `Y1, Y0, …, z`). Vedi [ROM](#/teoria/msi/rom).

### Passo 4 — Mappe di Karnaugh e forme minime {#passo-equazioni}

1. Trasferisci ogni colonna di eccitazione (`D_i`, `T_i`, `J_i/K_i`, `S_i/R_i`) e di uscita `z` in una [mappa di Karnaugh](#/teoria/min.kmap/mappe).
2. Sfrutta **tutti** i [don't care](#/teoria/min.kmap/dont-care): sia quelli dei codici di stato inutilizzati, sia quelli propri delle tabelle di eccitazione JK/SR!
3. Ricava la [SOP minima](#/teoria/min.kmap/sop-minima) (o POS minima se più compatta / richiesta) per ogni segnale. Controlla che una variabile compaia o come `v` o come `v'`, mai entrambe senza motivo nello stesso implicante.

### Passo 5 — Disegno del circuito {#passo-circuito}

1. Disegna i flip-flop ordinati (`FF1, FF0`) con ingressi di **clock comune** (`CLK`) e eventuale reset asincrono sullo stato iniziale (`0` → `CLEAR`, `1` → `PRESET`).
2. Collega le porte logiche delle equazioni minimizzate verso i pin `D/J/K/T/S/R` e verso l'uscita `z`.
3. Per realizzazione con **ROM**: indica chiaramente la dimensione della ROM in parole × bit (`2^(n+m) × (n + k_z)`), quali segnali vanno agli indirizzi (`y1, y0, x`) e quali alle uscite dati (`Y1, Y0, z`) riportando il contenuto della tabella di verità dentro i blocchi dati.

## Esempio svolto: riconoscitore `101` sovrapposto (Mealy, FF D) {#esempio-svolto}

**Traccia**: Progettare una rete sequenziale sincrona con un ingresso `x` e un'uscita `z` che produca `z = 1` ogni volta che viene completata la sequenza `101`, ammettendo **sovrapposizioni** (es. `10101` → `z = 00101`). Usare flip-flop di tipo D.

### 1. Automa di Mealy (3 stati)

- `S0`: stato iniziale (nessun bit utile; ultimo bit diverso da `1`).
- `S1`: ultimo bit letto è `1` (inizio di `101`).
- `S2`: ultimi due bit letti sono `10`.

| Stato | Significato | `x = 0` → Futuro / `z` | `x = 1` → Futuro / `z` |
|---|---|---|---|
| `S0` | niente | `S0 / 0` | `S1 / 0` |
| `S1` | `…1` | `S2 / 0` | `S1 / 0` (resta `1` finale) |
| `S2` | `…10` | `S0 / 0` | `S1 / 1` (riconosce `101`, ultimo `1` riusato) |

Verifica sulla sequenza `10101`: `S0 --1/0--> S1 --0/0--> S2 --1/1--> S1 --0/0--> S2 --1/1--> S1`. Uscite `0, 0, 1, 0, 1` → corretto!

### 2. Codifica (2 FF `y1 y0`)

Assegniamo `S0 = 00`, `S1 = 01`, `S2 = 10`. Il codice `11` non è usato (don't care).

### 3. Tabella codificata ed eccitazioni (`D1 = Y1`, `D0 = Y0`)

| # | `y1 y0 x` | Stato | `Y1 Y0` | `z` | `D1` | `D0` |
|---|---|---|---|---|---|---|
| 0 | `0 0 0` | `S0` | `0 0` | `0` | `0` | `0` |
| 1 | `0 0 1` | `S0` | `0 1` | `0` | `0` | `1` |
| 2 | `0 1 0` | `S1` | `1 0` | `0` | `1` | `0` |
| 3 | `0 1 1` | `S1` | `0 1` | `0` | `0` | `1` |
| 4 | `1 0 0` | `S2` | `0 0` | `0` | `0` | `0` |
| 5 | `1 0 1` | `S2` | `0 1` | `1` | `0` | `1` |
| 6 | `1 1 0` | — | `– –` | `–` | `–` | `–` |
| 7 | `1 1 1` | — | `– –` | `–` | `–` | `–` |

### 4. Equazioni minime con K-map

- **`D1`**: `ON = {2}`, `DC = {6, 7}`. Raggruppando `m2 (010)` con `d6 (110)` → `` `b:y0 * x'` ``.
- **`D0`**: `ON = {1, 3, 5}`, `DC = {6, 7}`. Raggruppando `{1, 3, 5, 7}` (colonna `x = 1`) → `` `b:x` `` (nessuna porta logica: l'ingresso `x` entra dritto in `D0`!).
- **`z`**: `ON = {5}`, `DC = {6, 7}`. Raggruppando `m5 (101)` con `d7 (111)` → `` `b:y1 * x` ``.

### 5. Circuito risultante

- Due flip-flop D (`FF1` uscita `y1`, `FF0` uscita `y0`) con clock comune e reset su `00`.
- `D1` alimentato da una AND tra `y0` e `x'`.
- `D0` collegato direttamente all'ingresso `x`.
- `z` in uscita da una AND tra `y1` e `x`.

## Errori tipici {#errori-tipici}

- **Stati o archi mancanti sull'automa**: dimenticare la transizione su `x = 0` o `x = 1` da qualche stato, oppure non gestire le sovrapposizioni quando richieste (`e1.aut.trans`). Vedi [Automi](#/teoria/fsm/riconoscitori).
- **Confondere Mealy e Moore**: scrivere l'uscita nello stato per un automa Mealy (aggiungendo uno stato o sfasando l'uscita di 1 colpo di clock) (`e1.aut.model`).
- **Codifica con troppi/pochi FF o due stati con lo stesso codice** (`e1.cod`): verifica sempre che `2^n ≥ |stati|` e che nessun codice sia duplicato.
- **Dimenticare i don't care nella minimizzazione** (`e1.eq.notmin`): con 3, 5, 6 o 7 stati restano righe inutilizzate che semplificano moltissimo le equazioni; e con FF JK/SR metà delle celle di eccitazione sono `–`.
- **Riepilogo errato delle eccitazioni JK/SR** (`e1.tab`): scambiare `0→1` (`1 –` su JK) con `1→0` (`– 1`). Vedi [Eccitazione flip-flop](#/teoria/ff/eccitazione).

## Checklist rapida prima di consegnare {#checklist}

- Ogni stato ha archi uscenti per *tutti* i simboli di ingresso?
- L'uscita in sequenze di prova (inclusa sovrapposizione/reset) è allineata al ciclo di clock atteso (Mealy subito sull'arco, Moore nello stato di arrivo)?
- Le righe inutilizzate della codifica hanno `–` (don't care)?
- Ogni K-map include sia i don't care della codifica sia quelli del FF?
- Nello schema compaiono clock su tutti i FF e segnali di preset/clear coerenti con lo stato iniziale?
