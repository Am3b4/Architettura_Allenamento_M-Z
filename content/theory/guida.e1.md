# Guida E1 — Sintesi di reti sequenziali (da zero)

> Fonti: guida completa da zero per la tipologia E1 (appelli 2025–2026); teoria di riferimento: [Automi Mealy/Moore](#/teoria/fsm/mealy), [Eccitazione flip-flop](#/teoria/ff/eccitazione), [Mappe di Karnaugh](#/teoria/min.kmap/mappe) e [Sintesi sequenziale](#/teoria/seq/sintesi).

L'esercizio **E1** è il cuore dello scritto (~7–8 punti su 30): chiede di **progettare da zero** una rete sequenziale partendo da una specifica a parole, costruendo prima l'automa e arrivando fino alle equazioni minimizzate e al circuito finale. *(Usa quasi tutti gli strumenti visti negli altri esercizi: K-map, tabelle, flip-flop e analisi combinatoria.)*

## Partiamo da zero: il filo logico in 5 tappe {#da-zero}

Non cercare di disegnare porte o flip-flop all'inizio! La sintesi sequenziale funziona sempre come una catena rigida in 5 passi — ogni passo trasforma il risultato del passo precedente:

1. **Parole → Automa**: traduci la descrizione ("riconosci `101`", "eroga 1 quando...") in stati e frecce. Uno **stato** è la *memoria minima* di quello che è già successo finora.
2. **Stati → Codici binari (Codifica)**: dai a ogni stato un codice in bit (`00, 01, 10…`) perché i flip-flop memorizzano bit (`0/1`), non nomi come `S0, S1`.
3. **Tabella degli stati → Tabella di eccitazione**: per ogni riga `(stato attuale, ingresso) → stato futuro`, guarda la **tabella di eccitazione** del FF richiesto per sapere cosa mettere sui piedini `D/T/J/K` affinché il FF faccia quel salto (`y → Y`):
   - **D**: `D = Y` (basta dargli il bit futuro!).
   - **T**: `T = 0` se `y = Y` (resta uguale), `T = 1` se `y ≠ Y` (cambia).
   - **JK**: `0→0: 0 –` · `0→1: 1 –` · `1→0: – 1` · `1→1: – 0`. Vedi [Eccitazione](#/teoria/ff/eccitazione).
4. **Colonne dei pin → K-map**: minimizza ogni pin (`D1, D0`, o `T1`, o `J1, K1`…) e l'uscita `z` usando tutti i **don't care (`–`)**.
5. **Equazioni → Disegno del circuito**: disegna i FF con clock comune `CLK` e le porte logiche che calcolano le equazioni trovate (oppure collega una **ROM**).

## Come leggere la traccia nei primi 30 secondi {#leggere-traccia}

- **Mealy o Moore?** Se il testo specifica uno dei due, è vincolante. Altrimenti nei riconoscitori Mealy risparmia di solito 1 stato rispetto a Moore.
- **Sovrapposizioni ammesse?** Leggi con estrema attenzione: *"le sequenze possono sovrapporsi"* significa che l'ultimo bit riconosciuto può già valere come inizio della sequenza successiva; *"dopo il riconoscimento riparte da zero"* riporta in `S0`.
- **Tipo di realizzazione**: specifica i FF richiesti (`D`, `T`, `JK`) oppure richiede una **ROM + registro**.

## Struttura e punteggio all'esame {#struttura}

1. **Automa a stati finiti** (tabella o diagramma): ~25–30%.
2. **Codifica degli stati**: ~10%.
3. **Tabella codificata + eccitazioni dei FF**: ~25%.
4. **Equazioni minime (K-map)**: ~20%.
5. **Schema circuitale finale** (porte + FF o ROM): ~15%.

Nota fondamentale sull'**errore propagato**: anche se sbagli una freccia dell'automa al Passo 1, codifica, tabelle, K-map e circuito ricavati *coerentemente* dal tuo automa prendono comunque i loro punti.

## Procedura passo-passo {#procedura}

### Passo 1 — Costruisci e collauda l'automa {#passo-automa}

1. Parti da **`S0`** = "nessun bit utile visto". Definisci a parole il significato esatto di ogni stato (`S1` = "visto prefisso `1`", `S2` = "visto `10`", …) prima di tracciare gli archi!
2. Completa **tutti** i possibili ingressi uscenti da ogni stato (`0` e `1` se 1 bit; `00, 01, 10, 11` se 2 bit).
3. **Test anti-errore obbligatorio**: prova il tuo automa passo passo su 2 sequenze inventate (es. una con falso prefisso tipo `1101`, una con sovrapposizione `10101`) e verifica nel Simulatore Automi del Laboratorio che le uscite siano giuste! Vedi [Riconoscitori](#/teoria/fsm/riconoscitori).

### Passo 2 — Minimizza (se serve) e codifica {#passo-codifica}

Con `S` stati servono `n = ⌈log2(S)⌉` flip-flop (`3`–`4` stati → 2 FF `y1 y0`; `5`–`8` → 3 FF). Assegna **`S0 = 00…0`** per comodità di reset. Tutti i codici binari rimasti inutilizzati diventeranno **`–` (don't care)**! Vedi [Minimizzazione automi](#/teoria/fsm/minimizzazione).

### Passo 3 — Tabella codificata ed eccitazioni {#passo-tabelle}

1. Elenca le `2^(n+m)` righe in ordine binario (`0…2^(n+m)−1`).
2. Trascrivi lo stato futuro `Y1 Y0` e l'uscita `z` sulle righe degli stati usati, e scrivi **`–`** su tutte le righe con codice inutilizzato.
3. Accanto aggiungi le colonne dei pin dei FF richiesti applicando le tabelle di eccitazione riga per riga (`y1 → Y1`, `y0 → Y0`). *(Se realizzi con **ROM**, salti il passo 4: la ROM usa come ingressi `(y1, y0, x)` e memorizza direttamente i bit di `(Y1, Y0, z)`! Vedi [ROM](#/teoria/msi/rom).)*

### Passo 4 — Minimizza con le K-map sfruttando i `–` {#passo-equazioni}

Ogni colonna di pin (`D1, D0` o `T1` o `J1, K1`…) ed uscita `z` ha la sua K-map: raggruppa includendo sia i `–` dei codici inutilizzati sia i `–` della tabella di eccitazione JK! Vedi [SOP minima](#/teoria/min.kmap/sop-minima).

### Passo 5 — Disegna il circuito {#passo-circuito}

Disegna i FF con **`CLK` comune** e ingressi di `reset` sullo stato iniziale `00`, poi collega le porte logiche delle equazioni minime verso i pin di ciascun FF e verso `z`. Vedi [Sintesi](#/teoria/seq/sintesi).

## Esempio base guidato: riconoscitore di due `1` consecutivi (`11`) {#esempio-base}

Automa di Mealy (2 stati: `S0` niente, `S1` ultimo bit `1`, senza sovrapposizione: dopo `11` azzera; oppure con sovrapposizione resta in `S1`). Prendiamo il caso **con sovrapposizione** e 1 FF tipo `D` (`S0 = 0, S1 = 1`):
- `S0 (y=0)`: `x=0 → S0/0`, `x=1 → S1/0`.
- `S1 (y=1)`: `x=0 → S0/0`, `x=1 → S1/1`.
- Poiché `Y = 1` ogni volta che `x = 1` (sia da `S0` sia da `S1`), **`D = Y = x`** e **`z = y · x`**! Un solo FF D e una porta AND!

## Esempio svolto livello esame: riconoscitore `101` sovrapposto (Mealy, FF D) {#esempio-svolto}

**Traccia**: Rete sequenziale sincrona con ingresso `x` e uscita `z` tale che `z = 1` quando si completa `101`, **con sovrapposizione** (`10101` → `z = 00101`). Usare flip-flop tipo **D**.

### 1. Automa di Mealy (3 stati)

- `S0`: nessun prefisso utile (`…0` dopo `S0` o `S2`).
- `S1`: ultimo bit visto `1`.
- `S2`: ultimi due bit visti `10`.

| Stato | `x = 0` → Futuro / `z` | `x = 1` → Futuro / `z` |
|---|---|---|
| `S0` | `S0 / 0` | `S1 / 0` |
| `S1` | `S2 / 0` | `S1 / 0` (l'ultimo `1` resta valido!) |
| `S2` | `S0 / 0` | `S1 / 1` (`101` completato; l'ultimo `1` avvia il prossimo) |

### 2. Codifica (`S0 = 00`, `S1 = 01`, `S2 = 10`; `11` inutilizzato)

### 3. Tabella codificata + eccitazioni (`D1 = Y1`, `D0 = Y0`)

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

### 4. K-map e equazioni minime

- **`D1`**: `ON={2}`, `DC={6,7}` → raggruppi `{2, 6}` ⇒ `` `b:D1 = y0 * x'` ``.
- **`D0`**: `ON={1,3,5}`, `DC={6,7}` → raggruppi `{1,3,5,7}` ⇒ `` `b:D0 = x` ``.
- **`z`**: `ON={5}`, `DC={6,7}` → raggruppi `{5,7}` ⇒ `` `b:z = y1 * x` ``.

### 5. Circuito finale

- `FF1` e `FF0` di tipo D con `CLK` comune e `reset` asincrono su `00`.
- `D1 ← y0 · x'` (porta AND + NOT su `x`); `D0 ← x` (filo diretto); `z ← y1 · x` (porta AND).

## Errori tipici {#errori-tipici}

- **Dimenticare archi uscenti o gestire male la sovrapposizione** (`e1.aut.trans`).
- **Scambiare Mealy e Moore** (`e1.aut.model`): in Moore `z` dipende solo dallo stato, quindi cambia un ciclo *dopo* rispetto a Mealy se non previsto.
- **Errori nella tabella di eccitazione JK/SR** (`e1.tab`): `0→1` su JK è `1 –`, non `– 1`!
- **Dimenticare i don't care dei codici non usati nelle K-map** (`e1.eq.notmin`).

## Checklist prima di consegnare {#checklist}

- Hai simulato almeno una sequenza lunga sull'automa prima di codificare?
- Hai messo `–` in tutte le righe di codici di stato non assegnati?
- Nello schema compaiono clock su tutti i FF e segnali di reset/set coerenti con `S0`?
