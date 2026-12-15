# Registri, contatori, interconnessione

> Fonti: Slide del corso (Lez. 23–25); argomento fuori dal perimetro d'esame degli scritti recenti, trattato qui come allenamento (rubriche REG, CNT, BUS).

> **In breve.** Un **registro** è un gruppo di FF D con clock comune; aggiungendo logica davanti ai FF si ottengono scorrimenti, rotazioni e il registro universale. Un **contatore** è una rete sequenziale il cui stato percorre una sequenza ciclica: sincrono (tutti i FF sullo stesso clock, si sintetizza come ogni rete sequenziale) o asincrono (il clock di un FF è l'uscita del precedente). L'**interconnessione** dice come più registri si scambiano dati: MUX per scegliere la sorgente, decoder per scegliere la destinazione, mesh e bus per i casi generali.

Convenzione di scrittura usata in tutta la scheda: un registro è una stringa di bit; il primo carattere a sinistra è il FF1 (il bit più significativo). "Destra" significa che il contenuto del FF i passa al FF i+1; "sinistra" che passa al FF i−1.

## Registri {#registri}

Un **registro a n bit** è formato da n FF di tipo D che ricevono lo stesso clock. Ad ogni fronte attivo il FF i copia nel suo stato il valore presente sul proprio ingresso D.

- **Caricamento parallelo**: ogni D è collegato a un bit del dato; dopo un clock il registro contiene il dato. Per poter anche *mantenere* il contenuto serve un MUX 2-a-1 davanti a ogni D (da una parte il dato, dall'altra l'uscita Q dello stesso FF) oppure un segnale di abilitazione al caricamento.
- **Uscite parallele**: le n uscite Q sono tutte disponibili contemporaneamente.
- **Ingresso e uscita seriali**: nei registri a scorrimento un solo bit entra (ingresso seriale) e un solo bit esce (uscita seriale) ad ogni clock; gli altri bit si spostano di una posizione.

Il numero di FF determina la lunghezza della parola: per memorizzare 12 bit servono 12 FF D, qualunque sia la logica di controllo.

## Scorrimento e rotazione {#scorrimento}

Ad ogni clock ogni FF cede il proprio valore al vicino. Due direzioni:

- **Scorrimento a destra**: FF i → FF i+1. Il bit più a destra esce, a sinistra entra il **bit seriale** (di solito 0).
- **Scorrimento a sinistra**: FF i → FF i−1. Il bit più a sinistra esce, a destra entra il bit seriale.
- **Rotazione**: il bit uscente rientra dalla parte opposta; nessun bit va perso e non c'è ingresso seriale.
- **Scorrimento aritmetico a destra**: il bit più significativo viene *mantenuto* (e anche copiato nella posizione successiva), così il segno di un numero in complemento a 2 non cambia.

**Moltiplicare e dividere per 2.** Per un numero senza segno, lo scorrimento a sinistra con ingresso 0 raddoppia il valore (finché il bit che esce è 0, altrimenti c'è overflow); lo scorrimento a destra con ingresso 0 dimezza, scartando il resto. Per un numero in complemento a 2 la divisione per 2 si fa con lo scorrimento aritmetico, che arrotonda verso −∞; quello logico inserirebbe uno 0 nel bit di segno e darebbe un risultato sbagliato per i negativi.

### Esempio svolto: sequenza di scorrimenti {#esempio-scorrimento}

Registro a 5 bit con contenuto `10110`. Quattro clock: scorrimento a sinistra con ingresso seriale 1, scorrimento a sinistra con ingresso 0, scorrimento a destra con ingresso 1, scorrimento a destra con ingresso 0.

| clock | operazione | contenuto | bit uscente |
|-------|------------|-----------|-------------|
| 0 | stato iniziale | `10110` | |
| 1 | sinistra, ingresso 1 | `01101` | 1 |
| 2 | sinistra, ingresso 0 | `11010` | 0 |
| 3 | destra, ingresso 1 | `11101` | 0 |
| 4 | destra, ingresso 0 | `01110` | 1 |

Sequenza dei bit usciti: `1001`.

Moltiplicazione per 2: da `0110` (6) due scorrimenti a sinistra danno `1100` (12) e poi `1000`: il secondo ha perso un 1, quindi il risultato 24 non sta in 4 bit (overflow). Divisione per 2: da `01100` (12) due scorrimenti a destra danno `00110` (6) e `00011` (3).

Scorrimento aritmetico: `1010` (−6) → `1101` (−3) → `1110` (−2, arrotondato verso −∞). Con uno scorrimento *logico* invece di quello aritmetico si otterrebbe `0111`, che non è un numero negativo.

Rotazione: da `1101`, due rotazioni a sinistra danno `1011` e `0111`; una rotazione a destra da `0111` riporta a `1011`. (Il motore e le rubriche chiamano "orario" la rotazione a sinistra e "antiorario" quella a destra.)

## Registro universale {#universale}

Il **registro universale** sa fare più operazioni scelte da segnali di controllo. Davanti all'ingresso D di ogni FF c'è un **MUX 4-a-1** ([multiplexer](#/teoria/msi/mux)) che sceglie tra quattro sorgenti: il valore del FF stesso (mantieni), il valore del FF a sinistra (scorri a destra), il valore del FF a destra (scorri a sinistra), il bit del dato parallelo. Gli ingressi di selezione dei MUX sono comuni a tutti i FF; per il primo e l'ultimo FF il vicino mancante è l'ingresso seriale corrispondente.

Il corso non fissa una codifica unica: **convenzione di questo sito** per i due bit di controllo `c1 c0`:

| c1 c0 | operazione |
|-------|------------|
| 00 | mantieni |
| 01 | scorri a destra |
| 10 | scorri a sinistra |
| 11 | carica il dato parallelo |

Se un esercizio dà una tabella diversa, vale quella dell'esercizio: leggi sempre il codice dalla tabella, non a memoria.

### Esempio svolto: registro universale a 4 bit {#esempio-universale}

Contenuto iniziale `0000`. Quattro clock con controllo e ingressi: `11` con dato `1001`; `01` con ingresso seriale 1; `10` con ingresso seriale 0; `00`.

| clock | c1 c0 | contenuto dopo il clock |
|-------|-------|-------------------------|
| 0 | | `0000` |
| 1 | `11` (carica `1001`) | `1001` |
| 2 | `01` (destra, ingresso 1) | `1100` |
| 3 | `10` (sinistra, ingresso 0) | `1000` |
| 4 | `00` (mantieni) | `1000` |

## Contatori sincroni {#contatori}

Un **contatore** ha uno stato che, ad ogni clock, passa al successivo di una sequenza ciclica. Con n FF si ottiene un contatore **modulo 2<sup>n</sup>** che conta 0, 1, …, 2<sup>n</sup>−1 e riparte da 0; un contatore **modulo k** (k < 2<sup>n</sup>) usa solo i primi k codici e dopo k−1 torna a 0. Varianti: **up** (conta in avanti), **down** (all'indietro), **up/down** con un ingresso `u` (1 = avanti), **preselezionabile**: un ingresso `PL` a 1 impone come stato futuro il valore parallelo `p`.

Un contatore sincrono è una rete sequenziale e si sintetizza come tale ([scheda sintesi](#/teoria/seq/sintesi)):

1. Variabili di stato `y_{n-1} … y_0` (il codice è il valore binario del conteggio).
2. **Tabella degli stati futuri**: per ogni stato della sequenza, lo stato successivo. I codici **non usati** (da k a 2<sup>n</sup>−1) non hanno stato futuro: sono **indifferenze** (vedi [don't care](#/teoria/min.kmap/dont-care)).
3. **Eccitazioni** del tipo di FF richiesto, dalla coppia (Q, Q⁺) di ogni bit ([tabelle di eccitazione](#/teoria/ff/eccitazione)); sulle righe non usate tutte le eccitazioni sono indifferenze.
4. **Equazioni minime** con le mappe di Karnaugh, sfruttando le indifferenze.
5. **Autocorrezione**: le indifferenze vengono realizzate in un modo o nell'altro dalle equazioni scelte. Se il contatore, per un disturbo, finisse in uno stato non usato, si controlla dove va: il circuito è autocorrettivo se rientra nella sequenza valida.

Con FF T ogni bit commuta quando T = 1: nel contatore up mod 2<sup>n</sup>, `T_i` vale 1 quando tutti i bit più bassi sono 1. Con FF JK si ha una coppia di equazioni per bit, ma spesso K = J oppure uno dei due vale 1.

### Esempio svolto: contatore mod 6 con FF JK {#esempio-contatore}

Tre FF JK, sequenza 0, 1, 2, 3, 4, 5, 0, … Gli stati `110` e `111` non sono usati.

| y2 y1 y0 | futuro | J2 K2 | J1 K1 | J0 K0 |
|----------|--------|-------|-------|-------|
| 000 | 001 | 0 - | 0 - | 1 - |
| 001 | 010 | 0 - | 1 - | - 1 |
| 010 | 011 | 0 - | - 0 | 1 - |
| 011 | 100 | 1 - | - 1 | - 1 |
| 100 | 101 | - 0 | 0 - | 1 - |
| 101 | 000 | - 1 | 0 - | - 1 |
| 110 | - - - | - - | - - | - - |
| 111 | - - - | - - | - - | - - |

Equazioni minime (con le indifferenze): J2 = `b:y1y0`, K2 = `b:y0`, J1 = `b:y2'y0`, K1 = `b:y0`, J0 = `b:1`, K0 = `b:1`.

Con FF T si ottiene T2 = `b:y1y0 + y2y0`, T1 = `b:y2'y0`, T0 = `b:1`.

Autocorrezione del circuito JK: da `110` il contatore va in `111` e poi in `000` (2 clock per rientrare); da `111` va in `000` (1 clock). Il contatore è quindi autocorrettivo.

Esempio con ingresso di direzione: un contatore mod 4 up/down a 2 FF T con ingresso `u` (1 = avanti) ha T1 = `b:u'y0' + uy0` e T0 = `b:1`.

## Contatori asincroni {#asincroni}

In un contatore **asincrono** (ripple) solo il primo FF riceve il clock esterno; il clock di ogni FF successivo è l'uscita di un FF precedente. Tutti i FF lavorano in modo toggle (T = 1, oppure JK con J = K = 1). I contatori del corso scattano sul fronte di discesa.

- **Conteggio in avanti**: il clock di FF i+1 è `y_i`. Con tre FF: FF0 ← clock, FF1 ← `y0`, FF2 ← `y1`. Quando `y_i` passa da 1 a 0 (fronte di discesa) il FF successivo commuta: è esattamente un riporto.
- **Conteggio all'indietro**: il clock di FF i+1 è `y_i'`. Con tre FF: FF1 ← `y0'`, FF2 ← `y1'`.

**Ritardo di propagazione.** Le commutazioni avvengono una dopo l'altra, ciascuna dopo il ritardo del FF precedente. Il ritardo totale cresce con n e, durante la propagazione, il contatore mostra per un istante valori intermedi (falsi conteggi). Per questo il contatore asincrono è semplice ma lento, e le uscite non sono valide contemporaneamente.

**Contatore mod k con reset asincrono.** Per contare modulo k < 2<sup>n</sup> in avanti si lascia contare fino a k e si azzera: una porta AND sui bit a 1 di k, collegata al CLEAR asincrono di tutti i FF, riporta il contatore a 0 appena compare lo stato k. Lo stato k esiste solo per un istante (**stato transitorio**) e **non fa parte della sequenza**: mod 6 conta 0, …, 5, non 0, …, 6. All'indietro, dopo 0 il contatore passa a 2<sup>n</sup>−1: lo si riconosce con l'AND di tutti i bit e si forza il valore k−1 con PRESET e CLEAR dei FF corrispondenti.

### Esempio svolto: contatore asincrono mod 6 {#esempio-asincrono}

Tre FF in avanti, mod 6. Lo stato 6 è `110`: i bit a 1 sono y2 e y1, quindi la logica di reset è `y2 AND y1`, collegata al CLEAR dei tre FF. Sette clock dallo stato `000`:

| clock | prima | stati intermedi (ripple) | dopo |
|-------|-------|--------------------------|------|
| 1 | `000` | `001` | `001` |
| 2 | `001` | `000`, `010` | `010` |
| 3 | `010` | `011` | `011` |
| 4 | `011` | `010`, `000`, `100` | `100` |
| 5 | `100` | `101` | `101` |
| 6 | `101` | `100`, `110` | `000` (transitorio `110`) |
| 7 | `000` | `001` | `001` |

Sequenza stabile: `000`, `001`, `010`, `011`, `100`, `101`, `000`, `001`. Nel clock 6 lo stato `110` compare solo per l'istante che serve a far scattare il reset.

Variante all'indietro, mod 6 con stato iniziale `101`: dopo `000` il contatore va a `111`, che con `y2 AND y1 AND y0` forza `101` (CLEAR su y1, PRESET su y2 e y0). Sequenza: `101`, `100`, `011`, `010`, `001`, `000`, `101`, `100`.

## Interconnessione tra registri {#interconnessione}

Dati N registri, un **trasferimento** copia il contenuto di un registro sorgente in uno destinazione. Cambiano sorgente e destinazione, fisse o variabili:

- **Sorgente e destinazione fisse**: un collegamento diretto e un segnale di caricamento sul registro destinazione.
- **Sorgente variabile, destinazione fissa**: un **MUX** con N ingressi (uno per registro) davanti alla destinazione; servono ⌈log₂ N⌉ bit di selezione ([multiplexer](#/teoria/msi/mux)) più il caricamento.
- **Sorgente fissa, destinazione variabile**: l'uscita della sorgente arriva a tutti; un **decoder** ([decoder](#/teoria/msi/decoder)) traduce l'indice della destinazione in N linee; ciascuna abilita il caricamento del proprio registro solo quando è attivo anche il segnale `write`, comune a tutti.
- **Mesh (rete completamente connessa)**: ogni registro ha davanti un proprio MUX che raccoglie le uscite di tutti. Si possono eseguire **più trasferimenti nello stesso ciclo**: ogni destinazione sceglie la sua sorgente. Tutti i registri leggono i valori *precedenti* al clock, quindi due registri si scambiano il contenuto in un solo ciclo.
- **Bus condiviso**: un unico insieme di linee; ogni registro lo pilota con buffer a tre stati (`da_Ri`) e lo legge con un caricamento (`in_Ri`). In un ciclo c'è **una sola sorgente** (due `da_Ri` attivi sarebbero un conflitto), ma più destinazioni possono caricare lo stesso dato.

Dati i trasferimenti di un ciclo si scrivono i segnali di controllo: selettori dei MUX (sorgente in binario), ingressi del decoder, `write`, `da_Ri`, `in_Ri`. Nel dubbio, annota per ogni segnale se si riferisce alla sorgente o alla destinazione: scambiarli è l'errore più comune.

### Esempio svolto: quattro registri {#esempio-interconnessione}

Registri R0, R1, R2, R3 con contenuti iniziali `0011`, `1100`, `0101`, `1111`.

**Mesh**, due cicli. Ciclo 1: R0 → R1 e R1 → R0 contemporaneamente (scambio). Il MUX di R0 sceglie la sorgente `01` (R1), quello di R1 la sorgente `00` (R0); `in_R0 = in_R1 = 1`, gli altri 0. Contenuti dopo il ciclo 1: `1100`, `0011`, `0101`, `1111`. Ciclo 2: R2 → R3: il MUX di R3 ha selettore `10`, solo `in_R3 = 1`. Contenuti dopo il ciclo 2: `1100`, `0011`, `0101`, `0101`.

**MUX** con destinazione fissa R3 e trasferimento R2 → R3: selettore `10`.

**Decoder** con sorgente fissa R0 e trasferimento R0 → R2: ingresso del decoder `10`, `write = 1`.

**Bus** con R1 → R2 e R1 → R3 nello stesso ciclo: `da_R1 = 1` (gli altri `da` a 0), `in_R2 = in_R3 = 1`. Con un bus lo scambio di due registri non si fa in un ciclo (una sola sorgente per ciclo): servono almeno tre cicli e un registro d'appoggio.

## Prova tu {#prova-tu}

```prova
Un registro a 4 bit contiene `1011`. Che cosa contiene dopo uno scorrimento a destra con ingresso 0? E, sempre partendo da `1011`, dopo uno scorrimento a sinistra con ingresso 1 e dopo una rotazione a destra?
---
- Destra con ingresso 0: **`0101`** (esce l'1 di destra).
- Sinistra con ingresso 1: **`0111`** (esce l'1 di sinistra).
- Rotazione a destra: **`1101`** (l'1 uscente rientra a sinistra).
```

```prova
Progetta la logica di reset di un contatore asincrono **mod 10** in avanti con 4 FF.
---
- Lo stato da intercettare è 10 = `1010`: i bit a 1 sono y3 e y1.
- Logica di reset: **y3 AND y1**, collegata al CLEAR di tutti e quattro i FF.
- Lo stato `1010` è solo transitorio: la sequenza stabile è 0, 1, …, 9.
```

```prova
Quattro registri R0 … R3 condividono un **bus**. Quali segnali attivi per eseguire nello stesso ciclo R2 → R0 e R2 → R3? Si può anche fare R1 → R2 nello stesso ciclo?
---
- **da_R2 = 1** (unica sorgente), **in_R0 = in_R3 = 1**; tutti gli altri segnali a 0.
- R1 → R2 nello stesso ciclo **non si può**: richiederebbe una seconda sorgente sul bus (da_R1 e da_R2 attivi insieme).
```

## Errori tipici {#errori-tipici}

Registri (rubrica REG, penalità in percentuale del punteggio):

- **Direzione opposta** (−25%): destra = FF i → FF i+1, verso la fine della stringa. Disegna le frecce prima di scrivere il nuovo contenuto.
- **Rotazione confusa con scorrimento** (−25%): nella rotazione il bit uscente rientra, nello scorrimento si perde e ne entra uno nuovo.
- **Bit entrante errato** (−15%) e **scorrimento logico al posto di quello aritmetico** (−20%): l'aritmetico a destra mantiene il bit di segno.
- **Codice di controllo del registro universale letto male** (−25%): usa la tabella dell'esercizio.
- **Bit errato** (−10% per bit): ricopia il contenuto con cura a ogni clock.

Contatori (rubrica CNT):

- **Il conteggio non riparte al modulo** (−15%) e **direzione invertita** (−15%).
- **Reset asincrono trattato come sincrono** (−15%): lo stato k è transitorio, non appartiene alla sequenza.
- **Stato errato** (−5% per stato, max −30%) e **riga errata** nella tabella (−5% per riga, max −30%).
- **Codici non usati non trattati come indifferenze** (−10%): sulle righe non usate eccitazioni e stato futuro sono `-`.
- **Equazione non equivalente** (−20% per equazione, max −40%) e **non minima** (−10%, max −20%).

Interconnessione (rubrica BUS):

- **Selettori di sorgente e destinazione scambiati** (−25%) e **selettore errato** (−15% ciascuno, max −50%).
- **Segnale di caricamento errato** (−10% ciascuno, max −50%).
- **Trasferimenti dello stesso ciclo eseguiti uno dopo l'altro** (−25%): nello scambio entrambi leggono i valori vecchi.
- **Registro con contenuto errato** (−10% ciascuno, max −50%).
