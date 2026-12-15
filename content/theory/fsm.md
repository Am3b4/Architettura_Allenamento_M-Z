# Automi di Mealy e di Moore

> Fonti: Slide del corso (Lez. 17–19); appelli recenti, tipologie E1 (disegnare l'automa di un riconoscitore di sequenza) ed E3 (ricavare l'automa da un circuito).

> **In breve.** Un automa a stati finiti descrive il comportamento di una rete sequenziale con un numero finito di **stati**. In un automa di **Mealy** l'uscita dipende dallo stato e dall'ingresso corrente (si scrive sulle **transizioni**); in uno di **Moore** dipende solo dallo stato (si scrive sugli **stati**). Per lo scritto bisogna saper: costruire il diagramma e la tabella degli stati di un riconoscitore di sequenza (gestendo le sovrapposizioni), passare da un modello all'altro, e ridurre al minimo il numero di stati. Il numero di stati determina il numero di FF (`⌈log₂ n⌉`), quindi un automa non minimo costa punti e circuito.

## Automi di Mealy {#mealy}

Un automa di Mealy è dato da: insieme di stati, alfabeto di ingresso, **stato iniziale** (quello di reset), funzione di transizione (stato, ingresso) → stato futuro e funzione di uscita (stato, ingresso) → uscita.

- **Diagramma**: un nodo per stato, un arco per ogni coppia (stato, ingresso), etichettato `ingresso / uscita`.
- **Tabella degli stati**: una riga per stato, una colonna per ingresso; in ogni cella `stato futuro / uscita`. È la forma da usare negli esami e nei test di questo sito, perché è completa e compatta.
- L'uscita risponde **nello stesso ciclo** dell'ingresso: dipende dall'ingresso presente, quindi è una funzione combinatoria di stato e ingressi.
- Con `m` simboli di ingresso ogni stato ha **esattamente `m` archi uscenti**: se l'alfabeto è codificato su bit e alcune combinazioni non possono presentarsi (es. un codice non usato), quelle colonne sono don't care.

## Automi di Moore e conversione {#moore}

In un automa di Moore l'uscita è associata allo **stato**: nel diagramma si scrive dentro il nodo (`stato / uscita`), e gli archi portano solo l'ingresso. L'uscita è funzione del solo stato e si legge **dopo** il fronte di clock che porta nello stato: rispetto a un Mealy che riconosce la stessa sequenza, l'uscita di Moore compare con **un ciclo di ritardo** (dal punto di vista dello stesso ingresso) ma è più stabile, perché non dipende direttamente dall'ingresso.

**Moore → Mealy** (facile, stessi stati):

1. Mantieni gli stessi stati e le stesse transizioni.
2. Su ogni arco `s --x--> t`, scrivi come uscita quella dello stato **di arrivo** `t`.

L'uscita dello stato iniziale non ha un arco corrispondente e scompare.

**Mealy → Moore** (sdoppiamento degli stati):

1. Per ogni stato `s` guarda le uscite degli archi **entranti** in `s`.
2. Se sono tutte uguali, `s` resta un solo stato con quell'uscita. Se ce ne sono `k` diverse, crea `k` copie di `s`, una per ogni uscita, e assegna a ciascuna quell'uscita.
3. Gli archi uscenti da `s` (stessi ingressi e stessi stati di arrivo logici) escono da **tutte** le copie; ogni arco entrante va alla copia con l'uscita che portava.
4. Stato iniziale: la copia di `s₀` con l'uscita che si decide per il reset (di norma 0), che negli esercizi non è associata ad alcun ingresso.

L'automa di Moore così ottenuto ha in genere **più stati** del Mealy di partenza (al massimo `numero stati × numero di uscite diverse`), ma è equivalente: stesso comportamento di uscita, con l'avvertenza del ritardo.

## Riconoscitori di sequenza {#riconoscitori}

Un **riconoscitore** emette 1 (e 0 altrimenti) quando gli ultimi simboli ricevuti coincidono con la sequenza cercata. Procedura:

1. Fissa l'**alfabeto** e la sua **codifica** in bit (es. tre simboli su 2 bit: la combinazione inutilizzata è don't care).
2. Crea uno stato per ogni **prefisso** della sequenza già riconosciuto: stato "nulla", "primo simbolo", "primi due", … (per un Mealy basta fermarsi al prefisso lungo `n − 1`; per un Moore serve anche lo stato "sequenza completa", che ha uscita 1).
3. Per ogni stato e ogni simbolo, il nuovo stato è quello del **più lungo suffisso** dell'input letto finora che è anche prefisso della sequenza. È qui che si gestiscono le **sovrapposizioni**: dopo aver riconosciuto la sequenza non si riparte sempre da "nulla", ma dallo stato che corrisponde al suffisso comune.
4. L'uscita 1 va sulla transizione che completa la sequenza (Mealy) o nello stato "sequenza completa" (Moore).
5. Se il testo dice "sono ammesse sovrapposizioni" si procede come sopra; se dice "non ammesse" dopo il riconoscimento si riparte da "nulla".
6. Controlla il numero di stati con le regole di [minimizzazione](#/teoria/fsm/minimizzazione) se la costruzione non è quella standard.

### Esempio svolto: riconoscitore di Mealy e versione Moore {#esempio-riconoscitore}

Un canale trasmette simboli di un alfabeto di tre lettere codificate su 2 bit: `a = 00`, `b = 01`, `c = 10` (il codice `11` non compare mai). Si vuole un'uscita `z = 1` quando gli ultimi tre simboli ricevuti sono `a b a`, con sovrapposizioni ammesse (in `a b a b a` la sequenza è riconosciuta due volte).

**Mealy.** Stati: `S0` = nessun prefisso utile, `S1` = ultimo simbolo `a`, `S2` = ultimi due simboli `a b`. Stato iniziale `S0`. Ogni cella è `stato futuro / z`.

| Stato | a (00) | b (01) | c (10) |
|---|---|---|---|
| S0 | S1 / 0 | S0 / 0 | S0 / 0 |
| S1 | S1 / 0 | S2 / 0 | S0 / 0 |
| S2 | S1 / 1 | S0 / 0 | S0 / 0 |

Ragionamento sulle celle non banali:

- `S1` con `a`: gli ultimi simboli sono `a a`, il suffisso utile è ancora `a`, quindi si resta in `S1`.
- `S2` con `a`: completa `a b a` (uscita 1) e l'ultima `a` è anche l'inizio di una nuova occorrenza: si va in `S1` (sovrapposizione).
- `S2` con `b`: `a b b` non ha suffisso utile, si torna in `S0`.

Sequenza di prova `a b a b a c a b a`: la sequenza di stati visitati è `S0 S1 S2 S1 S2 S1 S0 S1 S2 S1` e l'uscita vale `0 0 1 0 1 0 0 0 1`.

**Moore.** Gli archi entranti in `S1` hanno uscite diverse (0 da `S0` e da `S1`, 1 da `S2`), quindi `S1` si sdoppia in `M1` (uscita 0) e `M3` (uscita 1, "sequenza appena completata"). `S0` e `S2` sono entrate sempre con uscita 0 e restano singole (`M0`, `M2`). Cella = stato futuro; l'uscita è nell'ultima colonna.

| Stato | a (00) | b (01) | c (10) | z |
|---|---|---|---|---|
| M0 | M1 | M0 | M0 | 0 |
| M1 | M1 | M2 | M0 | 0 |
| M2 | M3 | M0 | M0 | 0 |
| M3 | M1 | M2 | M0 | 1 |

`M3` ha le stesse uscite di `M1` verso gli stati futuri, ma uscita diversa: è per questo che i due non si fondono. Sulla stessa sequenza di prova gli stati sono `M0 M1 M2 M3 M2 M3 M0 M1 M2 M3` e l'uscita, letta stato per stato, vale `0 0 0 1 0 1 0 0 0 1`: è l'uscita del Mealy preceduta dallo 0 dello stato iniziale, cioè lo stesso comportamento con un ciclo di ritardo. Con 4 stati servono 2 FF, come per il Mealy a 3 stati (anche 3 stati richiedono 2 FF).

## Minimizzazione degli automi {#minimizzazione}

Due stati sono **equivalenti** se, partendo da ciascuno di essi, ogni sequenza di ingresso produce la stessa sequenza di uscita. Gli stati equivalenti si fondono in uno solo, ottenendo l'automa **minimo** (meno stati, quindi meno FF e circuito più piccolo). Si eliminano prima gli stati **non raggiungibili** dallo stato iniziale.

Metodo delle **partizioni** (raffinamento):

1. Partizione iniziale `P₀`: due stati sono nello stesso blocco se hanno le **stesse uscite** (Mealy: stessa uscita per ogni ingresso; Moore: stessa uscita dello stato).
2. Raffinamento: due stati dello stesso blocco restano insieme solo se, per **ogni ingresso**, i rispettivi stati futuri appartengono allo **stesso blocco** della partizione corrente. Altrimenti si separano.
3. Si ripete finché la partizione non cambia più. I blocchi finali sono le classi di equivalenza: ogni blocco diventa uno stato dell'automa ridotto.

Metodo della **tabella delle implicazioni**: si considerano tutte le coppie di stati; si cancella una coppia se le uscite differiscono, o se i suoi stati futuri formano una coppia già cancellata (propagazione all'indietro, da ripetere fino a stabilità). Le coppie non cancellate sono equivalenti. Le due procedure danno lo stesso risultato; le partizioni sono più rapide a mano con pochi stati.

Per verificare che l'automa ridotto sia **minimo** basta controllare che ogni coppia di suoi stati sia distinguibile, cioè che esista una sequenza di ingresso che produce uscite diverse.

### Esempio svolto: riduzione di un automa di Mealy a 6 stati {#esempio-minimizzazione}

Alfabeto di ingresso `0, 1`, uscita `z`, stato iniziale `A`. Cella = `stato futuro / z`.

| Stato | 0 | 1 |
|---|---|---|
| A | B / 0 | C / 0 |
| B | A / 0 | D / 1 |
| C | E / 1 | C / 0 |
| D | F / 0 | A / 0 |
| E | F / 0 | C / 0 |
| F | E / 0 | D / 1 |

1. Tutti gli stati sono raggiungibili da `A`.
2. Uscite per ingresso `(0, 1)`: A (0,0), B (0,1), C (1,0), D (0,0), E (0,0), F (0,1). Partizione `P₀ = {A, D, E} {B, F} {C}`.
3. Raffinamento 1. Per `{A, D, E}`: da `A` con `0` si va in `B` (blocco `{B, F}`) e con `1` in `C`; da `E` con `0` in `F` (stesso blocco) e con `1` in `C`: `A` ed `E` restano insieme. Da `D` con `1` si va in `A` (blocco `{A, D, E}`), mentre `A` ed `E` con `1` vanno in `C`: `D` si separa. Per `{B, F}`: con `0` vanno in `A` ed `E` (stesso blocco), con `1` entrambi in `D`: restano insieme. `P₁ = {A, E} {B, F} {C} {D}`.
4. Raffinamento 2: `A` ed `E` portano in `{B, F}` e in `{C}`; `B` ed `F` portano in `{A, E}` e in `{D}`. Nessuna separazione: `P₂ = P₁`, la partizione è stabile.
5. Automa minimo a 4 stati: `AE` (= `{A, E}`), `BF`, `C`, `D`. Si passa da 3 a 2 FF.

| Stato | 0 | 1 |
|---|---|---|
| AE | BF / 0 | C / 0 |
| BF | AE / 0 | D / 1 |
| C | AE / 1 | C / 0 |
| D | BF / 0 | AE / 0 |

6. Controllo: sulla sequenza di ingresso `0 1 1 0 1` l'automa originale (da `A`) e quello ridotto (da `AE`) producono entrambi l'uscita `0 1 0 0 1`; inoltre le sei coppie di stati ridotti sono tutte distinguibili (per esempio `C` dà uscita 1 già con il primo `0`, gli altri no).

## Prova tu {#prova-tu}

```prova
Disegna il riconoscitore di **Mealy** della sequenza **01** con sovrapposizione. Che uscita produce sull'ingresso 0101?
---
- Due stati: **A** ("nulla" o ultimo bit 1) e **B** (ultimo bit 0).
- A: 0 → B / 0, 1 → A / 0. B: 0 → B / 0, 1 → A / **1**.
- Sull'ingresso 0101 l'uscita è **0101**.
```

```prova
Trasforma il riconoscitore dell'esercizio precedente in un automa di **Moore**. Quanti stati servono?
---
Lo stato A riceve archi con uscita 0 e con uscita 1: va sdoppiato in A0 e A1. Servono **3 stati**.

| Stato (uscita) | 0 | 1 |
|---|---|---|
| A0 (0) | B | A0 |
| B (0) | B | A1 |
| A1 (1) | B | A0 |
```

```prova
Riduci l'automa di Mealy con stati P, Q, R: P: 0 → Q / 0, 1 → R / 0; Q: 0 → P / 1, 1 → Q / 0; R: 0 → P / 1, 1 → R / 0.
---
- Q e R hanno le stesse uscite (1 con ingresso 0, 0 con ingresso 1) e stati futuri {P, P} e {Q, R}: la coppia (Q, R) dipende solo da sé stessa, quindi **Q ≡ R**.
- P ha uscita diversa con ingresso 0: resta distinto.
- Automa ridotto con **2 stati**: P e Q (con R sostituito da Q).
```

## Errori tipici {#errori-tipici}

- **Transizione errata** / **Uscita errata** (circa −0,5 punti ciascuna in E1, fino a −2 per le transizioni; circa −5% ciascuna in E3): dimenticare una cella (ogni stato ha un arco per ogni simbolo) o scrivere l'uscita sulla transizione sbagliata.
- **Sovrapposizioni non gestite** (circa −1 in E1): tornare sempre a `S0` dopo il riconoscimento invece del più lungo suffisso utile.
- **Stato mancante o ridondante (automa non minimo)** (circa −0,5 in E1): lasciare stati equivalenti; verificare con le partizioni.
- **Modello Mealy/Moore incoerente** (circa −1 in E1) e **Mealy/Moore confusi** (circa −10% in E3): scrivere l'uscita sugli archi in un automa dichiarato Moore (o negli stati in un Mealy), oppure dimenticare lo sdoppiamento degli stati nel passaggio Mealy → Moore.
