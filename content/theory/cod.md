# Codici (BCD, parità, Hamming)

> Fonti: Slide del corso (Lez. 7). Argomento fuori dalle tipologie d'esame principali: sul sito è allenamento facoltativo (area P2).

> **In breve.** Un codice associa a ogni informazione una parola di bit. Aggiungendo bit di ridondanza si ottiene un codice che **rileva** (parità) o addirittura **corregge** (Hamming) gli errori di trasmissione. La capacità di un codice dipende dalla sua distanza minima.

## BCD e codice 2-su-5 {#bcd}

Questi due codici non compaiono nelle slide del corso, ma fanno parte del programma generale di architettura; sul sito non ci sono esercizi dedicati.

- **BCD 8421**: ogni cifra decimale è scritta con i suoi 4 bit in binario naturale, cifra per cifra. Il numero `359` diventa `0011 0101 1001`. Le combinazioni da `1010` a `1111` non rappresentano cifre e non compaiono mai.
- **2-su-5**: ogni cifra usa 5 bit, di cui esattamente due valgono 1. Una parola con un numero di 1 diverso da due è certamente errata, quindi il codice rileva ogni errore singolo (e molti multipli). I pesi con cui si assegnano le cifre variano da una definizione all'altra: se un testo li dà, usa quelli.

## ASCII {#ascii}

Il codice ASCII assegna a ogni carattere una parola di 7 bit (128 caratteri). Per proteggerlo si aggiunge il bit di parità **in coda**, ottenendo 8 bit.

Esempio: la lettera `K` ha codice `1001011` (4 uno). Con parità pari il bit aggiunto è `0`: `10010110`. Con parità dispari è `1`: `10010111`. La cifra `7` ha codice `0110111` (5 uno): parità pari `01101111`.

## Parità {#parita}

Il **bit di parità** si sceglie in modo che il numero totale di 1 della parola (messaggio più bit di parità) sia pari (parità pari) oppure dispari (parità dispari). Nel corso il bit viene scritto dopo il messaggio.

Esempio: il messaggio `1011001` contiene 4 uno. Parità pari: bit `0`, parola `10110010`. Parità dispari: bit `1`, parola `10110011`.

**Rilevazione.** Il ricevente conta gli 1 della parola: se la parità non è quella attesa, c'è stato un errore. Un solo bit di parità rileva un numero **dispari** di errori (1, 3, ...); non vede un numero pari di errori, perché la parità torna uguale, e non dice quale bit è sbagliato. Esempio con parità pari: `10110011` ha 5 uno, quindi è errata; `10100011` ha 4 uno e passerebbe il controllo anche se due bit fossero cambiati.

**Parità su matrice (longitudinale e trasversale).** Il messaggio si dispone in una matrice di righe × colonne, letto riga per riga. Si calcola un bit di parità per ogni riga (parità longitudinale) e uno per ogni colonna (parità trasversale). La parola trasmessa è: **messaggio, poi i bit di riga, poi i bit di colonna** (n + r + c bit, senza bit all'angolo).

Esempio: il messaggio `101100011010` in una matrice 3×4 dà le righe `1011`, `0001`, `1010`, con parità pari. Bit di riga `110`, bit di colonna `0000`. Parola: `1011000110101100000`.

**Localizzazione.** Se il ricevente trova una sola riga e una sola colonna con parità errata, il bit sbagliato sta all'incrocio e basta invertirlo. Se è errata solo una riga (o solo una colonna), l'errore è nel relativo bit di parità. Con più righe o colonne errate gli errori non sono correggibili.

Esempio: si riceve `1011010110101100000` (parola precedente con un bit alterato). La riga 2 e la colonna 2 hanno parità errata, quindi l'errore è nel messaggio, riga 2 colonna 2, cioè il sesto bit della parola. Corretta: `1011000110101100000`.

## Codice di Hamming {#hamming}

Il codice di Hamming corregge un errore singolo. Le posizioni dei bit si numerano da **1, partendo da sinistra**. I **bit di controllo** occupano le posizioni 1, 2, 4, 8, … (le potenze di 2); i bit del messaggio occupano le altre posizioni, nell'ordine. Per k bit di messaggio servono r bit di controllo con `2^r ≥ k + r + 1`: 4 bit di messaggio richiedono 3 controlli (parola di 7 bit), 8 bit ne richiedono 4 (parola di 12 bit).

**Quali posizioni controlla ogni bit.** Il controllo in posizione `p` copre tutte le posizioni il cui numero, scritto in binario, ha il bit corrispondente a `p` uguale a 1. In una parola di 7 bit:

- `c1` (posizione 1) copre 1, 3, 5, 7;
- `c2` (posizione 2) copre 2, 3, 6, 7;
- `c4` (posizione 4) copre 4, 5, 6, 7.

Ogni controllo è scelto in modo che i bit coperti abbiano **parità pari** (compreso il controllo stesso).

**Codifica, esempio.** Messaggio `0011`. Si pone il messaggio nelle posizioni 3, 5, 6, 7: la parola parziale è `XX0X011` (X = controllo da calcolare). I bit coperti dai controlli sono: `c1` su 3, 5, 7 = `0 0 1`, un solo uno, quindi `c1 = 1`; `c2` su 3, 6, 7 = `0 1 1`, quindi `c2 = 0`; `c4` su 5, 6, 7 = `0 1 1`, quindi `c4 = 0`. Parola: `1000011`.

**Decodifica e correzione.** Il ricevente ricalcola ogni controllo sui bit coperti (controllo compreso). Un controllo è "fallito" se i bit coperti hanno un numero dispari di 1. La **sindrome** è la somma delle posizioni dei controlli falliti: se vale 0 la parola è corretta, altrimenti è la **posizione del bit errato**, che si inverte. Poi si estraggono i bit di messaggio dalle posizioni non potenza di 2.

### Esempio svolto: correzione di un errore singolo {#esempio-hamming}

Messaggio `1110`, parola trasmessa `0010110`. Si riceve `0010100`. Il controllo `c1` (posizioni 1, 3, 5, 7: `0 1 1 0`) è rispettato; falliscono `c2` (posizioni 2, 3, 6, 7: `0 1 0 0`) e `c4` (posizioni 4, 5, 6, 7: `0 1 0 0`). Sindrome `2 + 4 = 6`: l'errore è in posizione 6. Parola corretta `0010110`, messaggio `1110`.

Altro esempio di codifica, 8 bit: `10010110` diventa la parola di 12 bit `101100100110`.

## Distanza di Hamming {#distanza}

La **distanza di Hamming** tra due parole della stessa lunghezza è il numero di posizioni in cui differiscono. La **distanza minima** `d` di un codice è la minore tra le distanze di tutte le coppie di parole del codice.

Un codice con distanza minima `d`:

- **rileva** fino a `d − 1` errori;
- **corregge** fino a `⌊(d − 1)/2⌋` errori.

Esempio: il codice `{00101, 01110, 10011}`. Le distanze tra le coppie (1-2, 1-3, 2-3) sono 3, 3, 4 (per esempio `00101` e `01110` differiscono in 3 posizioni), quindi `d = 3`: rileva 2 errori e ne corregge 1. Il codice di Hamming ha distanza minima 3, per questo corregge un errore singolo.

## Prova tu {#prova-tu}

```prova
Il carattere `C` ha codice ASCII `1000011`. Scrivi la parola con il bit di parità in coda, prima pari e poi dispari.
---
- `1000011` contiene 3 uno.
- Parità pari: bit 1 → **`10000111`**.
- Parità dispari: bit 0 → **`10000110`**.
```

```prova
Codifica con Hamming il messaggio `1011` (controlli nelle posizioni 1, 2, 4).
---
1. Dati nelle posizioni 3, 5, 6, 7: parola parziale `XX1X011`.
2. c1 su 3, 5, 7 = 1 0 1 → c1 = 0; c2 su 3, 6, 7 = 1 1 1 → c2 = 1; c4 su 5, 6, 7 = 0 1 1 → c4 = 0.
3. Parola: **`0110011`**.
```

```prova
Si riceve la parola di Hamming `1110011`. Trova la sindrome, correggi e estrai il messaggio.
---
- c1 (posizioni 1, 3, 5, 7: `1 1 0 1`) ha tre 1: **fallisce**; c2 (`1 1 1 1`) e c4 (`0 0 1 1`) sono rispettati.
- Sindrome **1**: l'errore è nel bit di controllo in posizione 1.
- Parola corretta **`0110011`**, messaggio **`1011`** (l'errore non toccava i dati).
```

## Errori tipici {#errori-tipici}

- **Parità pari e dispari scambiate** (stima −15%): leggi sempre il testo; la parità pari rende pari il numero totale di 1 (bit compreso).
- **Bit di parità o di codice errato** (stima −10% per occorrenza): conta gli 1 con calma e ricontrolla il codice ASCII del carattere.
- **Posizioni numerate da destra** (stima −20%): in Hamming la posizione 1 è il bit più a sinistra. Per il messaggio `0011` numerare da destra darebbe `1100001` invece di `1000011`.
- **Bit di controllo in coda** (stima −20%): i controlli vanno nelle posizioni 1, 2, 4, ..., non dopo il messaggio.
- **Controlli con parità dispari** (stima −20%): in Hamming i bit coperti devono avere parità pari.
- **Posizioni contate da destra nella correzione** (stima −15%): i controlli ricalcolati sulla parola letta da destra indicano una posizione sbagliata. Simile l'errore di leggere i bit della sindrome in ordine inverso: nell'esempio sopra i controlli falliti sono `c2` e `c4` e si otterrebbe la posizione 3 invece della 6.
- **Posizione dell'errore errata** (stima −15%) e **bit errato nella parola corretta o nei dati estratti** (stima −10% per occorrenza): dopo la correzione estrai i dati dalle sole posizioni che non sono potenze di 2.
- **Distanza minima errata** (stima −10%) e **capacità errata** (stima −5% per occorrenza): confronta tutte le coppie; con `d` si rilevano `d − 1` errori e se ne correggono `⌊(d − 1)/2⌋`, non `d/2`.
