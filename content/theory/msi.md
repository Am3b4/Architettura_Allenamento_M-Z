# Moduli MSI: decoder, MUX, ROM, PLA

> Fonti: Slide del corso (Lez. 14); appelli recenti, tipologie E2 (realizzazione con MUX) ed E4 (analisi di un circuito con MUX o PLA).

> **In breve.** I moduli MSI sono blocchi combinatori già pronti, che si usano al posto delle singole porte. Il **decoder** attiva una sola uscita in base al codice in ingresso; il **multiplexer** sceglie uno fra più ingressi dati; il **demultiplexer** fa l'operazione inversa; la **ROM** è una tavola di verità memorizzata; la **PLA** è una coppia di piani (AND e OR) programmabili. Allo scritto servono due abilità: **realizzare** una funzione con un MUX (con il minor numero possibile di moduli) e **leggere** l'espressione di un circuito che contiene MUX o PLA.

## Decoder e codificatore {#decoder}

Un **decoder n-a-2<sup>n</sup>** ha n ingressi e 2<sup>n</sup> uscite: l'uscita `y`<sub>i</sub> vale 1 solo quando gli ingressi, letti come numero binario, valgono i. Ogni uscita è quindi un **mintermine** degli ingressi. Spesso c'è un ingresso di abilitazione `e`: con `e = 0` tutte le uscite sono a 0.

Decoder 2-a-4 con ingressi `a` (bit alto) e `b` (bit basso):

| a | b | y0 | y1 | y2 | y3 |
|---|---|---|---|---|---|
| 0 | 0 | 1 | 0 | 0 | 0 |
| 0 | 1 | 0 | 1 | 0 | 0 |
| 1 | 0 | 0 | 0 | 1 | 0 |
| 1 | 1 | 0 | 0 | 0 | 1 |

Le uscite sono `b:a'b'`, `b:a'b`, `b:ab'`, `b:ab`; con l'abilitazione, ad esempio, `y0` diventa `b:ea'b'`.

Procedura: **realizzare una funzione con un decoder**

1. Scrivi la funzione in forma canonica `Σm(...)` ([forme canoniche](#/teoria/bool.forme/canoniche)).
2. Usa un decoder con tanti ingressi quante sono le variabili, collegate nell'ordine della tavola (la prima è il bit più significativo).
3. Collega con una porta OR le uscite i cui indici compaiono in `Σm`. Se la funzione ha pochi zeri conviene la NOR sulle uscite degli zeri (complemento).

Il **codificatore** fa il percorso inverso: 2<sup>n</sup> ingressi, di cui al più uno attivo (*one-hot*), e n uscite con l'indice dell'ingresso attivo. Ogni uscita è l'OR degli ingressi il cui indice ha quel bit a 1. Nel codificatore 4-a-2 con ingressi `p, q, r, s` (indici 0, 1, 2, 3): bit alto `b:r + s`, bit basso `b:q + s`. Il codificatore *con priorità* accetta più ingressi attivi e codifica il più alto.

## Multiplexer {#mux}

Un **MUX 2<sup>k</sup>-a-1** ha k ingressi di **selezione** (selettori), 2<sup>k</sup> ingressi **dati** e una uscita, che copia l'ingresso dati il cui indice è il valore binario dei selettori. Con selettori `a, b` (a più significativo) e dati `d0…d3`:

`b:a'b'd0 + a'bd1 + ab'd2 + abd3`

Lettura di un MUX in un circuito (E4): per ogni ingresso dati scrivi il prodotto dei selettori (complementati dove l'indice ha uno 0) per il dato, poi somma. I dati possono essere costanti, variabili o anche funzioni calcolate da altre porte.

### Sintesi con un MUX {#sintesi-mux}

Procedura, con una funzione di n variabili:

1. Scrivi la tavola di verità con le variabili in un ordine fissato.
2. **Caso 2<sup>n</sup>-a-1**: tutte le n variabili sono selettori; l'ingresso dati i è la colonna della funzione alla riga i (costanti 0 e 1). Non servono altre porte.
3. **Caso con n−1 selettori** (MUX 2<sup>n−1</sup>-a-1): scegli quale variabile `x` lasciare fuori. Per ogni combinazione dei selettori ci sono due righe, che differiscono solo per `x`. Il **residuo** è una di quattro cose, secondo la coppia di valori `(f(x=0), f(x=1))`:
   - `(0,0)` → residuo **0**;
   - `(1,1)` → residuo **1**;
   - `(0,1)` → residuo **x**;
   - `(1,0)` → residuo **x'** (serve una porta NOT sul dato).
4. Collega ai dati i residui, nell'ordine in cui i selettori contano da 0 a 2<sup>n−1</sup>−1.
5. Controlla ricostruendo l'espressione del MUX e confrontandola con la tavola.

**Scelta delle variabili di selezione.** Ogni scelta è corretta, ma cambia il costo: un residuo `x'` richiede una NOT in più. Prova le coppie possibili e preferisci quella con meno complementi e con più costanti. Nell'esame la richiesta è spesso di usare un MUX preciso (es. 4-a-1) e di indicare i selettori e gli ingressi dati: non scrivere ingressi dati che non siano 0, 1, una variabile o il suo complemento.

### Esempio svolto: MUX 4-a-1 con residui {#esempio-mux}

Funzione di tre variabili `a, b, c` (indice di riga `4a + 2b + c`): `Σm(1,2,3,6)`.

Tavola:

| a | b | c | f |
|---|---|---|---|
| 0 | 0 | 0 | 0 |
| 0 | 0 | 1 | 1 |
| 0 | 1 | 0 | 1 |
| 0 | 1 | 1 | 1 |
| 1 | 0 | 0 | 0 |
| 1 | 0 | 1 | 0 |
| 1 | 1 | 0 | 1 |
| 1 | 1 | 1 | 0 |

Si usa un MUX 4-a-1, quindi 2 selettori e una variabile residua. Si confrontano le tre scelte:

| Selettori | Residui per selezione 0, 1, 2, 3 |
|---|---|
| `a, b` | c, 1, 0, c' |
| `a, c` | b, 1, b, 0 |
| `b, c` | 0, a', 1, a' |

La scelta `a, c` è la più economica: nessun residuo complementato, quindi nessuna NOT. Dati: `d0 = b`, `d1 = 1`, `d2 = b`, `d3 = 0` (selezione `ac`: 00, 01, 10, 11). Verifica: per `a = 0, c = 0` la funzione vale 1 solo per `b = 1` (riga 2), cioè residuo `b`.

```netlist
{"inputs":["a","b","c"],"outputs":["f"],"components":[{"kind":"mux","id":"M1","select":["a","c"],"data":["b","1","b","0"],"output":"f"}]}
```

Espressione letta dal MUX: `b:a'c'b + a'c + ac'b`, equivalente a `b:a'c + bc'`.

### Numero minimo di MUX 2-a-1 {#mux-albero}

Un MUX 2<sup>k</sup>-a-1 equivale a un albero di 2<sup>k</sup>−1 MUX 2-a-1 (un MUX 4-a-1 = 3 moduli, uno 8-a-1 = 7). Per realizzare la funzione col **minimo** numero di MUX 2-a-1:

1. Scegli una variabile `x` e scomponi: `b:x'g + xh`, dove `g` e `h` sono i **cofattori** (la funzione con `x = 0` e con `x = 1`).
2. Se `g` e `h` sono già una costante, una variabile o il suo complemento, basta **un solo** MUX 2-a-1 (con `x` come selettore), più un'eventuale NOT.
3. Altrimenti ripeti la scomposizione su `g` e `h`, che sono funzioni di meno variabili, e conta un MUX per ogni scomposizione che non produce un dato semplice.
4. Un MUX con i due dati uguali si elimina (l'uscita è quel dato); non contare i MUX inutili.
5. Confronta più scelte di `x` e tieni il totale minimo.

Per la funzione dell'esempio, scegliendo `c` come selettore: con `c = 0` la funzione vale `b`; con `c = 1` vale `a'`. Quindi `b:c'b + ca'` (un solo MUX 2-a-1 con selettore `c`, dati `b` e `a'`, più una NOT su `a`), invece dei 3 MUX dell'albero ottenuto dal MUX 4-a-1. Contare i moduli dell'albero completo senza cercare i cofattori semplici è l'errore tipico (vedi sotto).

## Demultiplexer {#demux}

Un **DEMUX 1-a-2<sup>k</sup>** fa l'opposto del MUX: un ingresso dati `d` e k selettori; l'uscita indicata dai selettori copia `d`, le altre valgono 0. Con selettori `a, b` e dato `d`:

| Uscita | Espressione |
|---|---|
| y0 | `b:da'b'` |
| y1 | `b:da'b` |
| y2 | `b:dab'` |
| y3 | `b:dab` |

Un DEMUX coincide con un **decoder con abilitazione**: basta collegare `d` all'ingresso `e` e i selettori agli ingressi del decoder. Per questo molti testi trattano i due moduli insieme. Si legge come il decoder: ogni uscita è il mintermine dei selettori moltiplicato per `d`.

## ROM {#rom}

Una **ROM** è una memoria di sola lettura con n linee di indirizzo e m linee di uscita: ha 2<sup>n</sup> parole di m bit, quindi dimensione **2<sup>n</sup> × m**. Funziona come tavola di verità: l'indirizzo è la combinazione degli ingressi, la parola memorizzata è il valore delle m uscite. Ogni uscita j è la funzione che ha un 1 nelle righe in cui il bit j della parola è 1 (in forma `Σm`).

Procedura:

1. Elenca gli ingressi (con il più significativo come primo indirizzo) e le uscite.
2. Scrivi la tavola con tutte le 2<sup>n</sup> righe; i casi non usati si riempiono con una parola qualsiasi (la ROM non ha don't care, scegli e dichiara il valore).
3. La parola della riga i è il contenuto della cella di indirizzo i.
4. Dimensione: 2<sup>n</sup> × m bit.

**Uso in una rete sequenziale.** La parte combinatoria (funzione di stato futuro e di uscita) è una funzione degli ingressi e dello stato presente: la ROM la realizza dando come indirizzo `(stato, ingressi)` e come parola `(stato futuro, uscite)`. I flip-flop D prendono direttamente i bit di stato futuro. Vedi [analisi di una rete combinatoria](#/teoria/comb/analisi) per leggere il contenuto come tavola.

### Esempio svolto: ROM che conta i bit a 1 {#esempio-rom}

Ingresso: numero di 3 bit `x2 x1 x0` (indirizzo, `x2` più significativo). Uscita: `u1 u0`, il numero di bit a 1 dell'ingresso (da 0 a 3, in binario). Servono 2<sup>3</sup> = 8 parole di 2 bit: ROM 8 × 2 = 16 bit. Ogni parola si ottiene contando gli 1 dell'indirizzo; non ci sono indirizzi inutilizzati.

| Indirizzo x2 x1 x0 | Parola u1 u0 |
|---|---|
| 000 | 00 |
| 001 | 01 |
| 010 | 01 |
| 011 | 10 |
| 100 | 01 |
| 101 | 10 |
| 110 | 10 |
| 111 | 11 |

```netlist
{"inputs":["x2","x1","x0"],"outputs":["u1","u0"],"components":[{"kind":"rom","id":"R1","address":["x2","x1","x0"],"words":["00","01","01","10","01","10","10","11"],"outputs":["u1","u0"]}]}
```

Le uscite lette dalla ROM sono `u1 = Σm(3,5,6,7)` e `u0 = Σm(1,2,4,7)`.

## PLA {#pla}

Una **PLA** (Programmable Logic Array) ha un **piano AND**, che genera prodotti (*termini prodotto*) degli ingressi e dei loro complementi, e un **piano OR**, che somma alcuni di quei prodotti per formare ogni uscita. Le crocette (o i collegamenti programmati) dicono quali letterali entrano in ciascun prodotto e quali prodotti entrano in ciascuna uscita. A differenza della ROM, la PLA non ha una riga per ogni combinazione: ha solo i prodotti che servono, quindi può essere molto più piccola.

Lettura (E4):

1. Numera i prodotti `P0, P1, …` (le righe del piano AND).
2. Per ogni prodotto, scrivi i letterali: crocetta sulla colonna `x` = `x`; crocetta sulla colonna complementata = `x'`; nessuna crocetta sulla variabile = variabile assente (don't care nel prodotto). Il prodotto senza crocette sarebbe sempre 1.
3. Per ogni uscita, somma i prodotti indicati nel piano OR.
4. Sostituisci e semplifica; costruisci la tavola se richiesto.

Scrittura (E2): minimizza ogni uscita; i **prodotti comuni** a più uscite si realizzano una sola volta nel piano AND e si collegano a più OR: conta i prodotti **distinti** per la dimensione. Non è obbligatorio che i prodotti siano mintermini.

### Esempio svolto: PLA a 3 ingressi e 2 uscite {#esempio-pla}

Ingressi `x, y, z`. Piano AND, scritto con un pattern per prodotto (ordine `x y z`; `1` = letterale diretto, `0` = complementato, `-` = assente):

| Prodotto | Pattern | Espressione |
|---|---|---|
| P0 | `1-0` | `b:xz'` |
| P1 | `01-` | `b:x'y` |
| P2 | `--1` | `b:z` |
| P3 | `10-` | `b:xy'` |

Piano OR: `f = P0 + P2`, `g = P1 + P2 + P3`. Il prodotto `P2` è **condiviso** fra le due uscite.

```netlist
{"inputs":["x","y","z"],"outputs":["f","g"],"components":[{"kind":"pla","id":"A1","inputs":["x","y","z"],"andPlane":["1-0","01-","--1","10-"],"orPlane":[[0,2],[1,2,3]],"outputs":["f","g"]}]}
```

Espressioni: `f` = `b:xz' + z`, `g` = `b:x'y + z + xy'`. Semplificando `f` con il teorema di assorbimento: `b:x + z`. Tavola (indice `4x + 2y + z`):

| x | y | z | f | g |
|---|---|---|---|---|
| 0 | 0 | 0 | 0 | 0 |
| 0 | 0 | 1 | 1 | 1 |
| 0 | 1 | 0 | 0 | 1 |
| 0 | 1 | 1 | 1 | 1 |
| 1 | 0 | 0 | 1 | 1 |
| 1 | 0 | 1 | 1 | 1 |
| 1 | 1 | 0 | 1 | 0 |
| 1 | 1 | 1 | 1 | 1 |

## Prova tu {#prova-tu}

```prova
Con un decoder 3-a-8 (ingressi a, b, c; uscite y0 … y7) e una porta OR realizza f = Σm(1,4,6).
---
- Ogni uscita y<sub>i</sub> del decoder è il mintermine m<sub>i</sub>.
- f = **y1 + y4 + y6**: una OR a tre ingressi collegata a quelle uscite.
```

```prova
Realizza f(a,b,c) = Σm(0,3,5,6) con un MUX 4-a-1 con S1 = a, S0 = b.
---
| a b | f per c = 0, 1 | Dato |
|---|---|---|
| 0 0 | 1, 0 | d0 = `b:c'` |
| 0 1 | 0, 1 | d1 = c |
| 1 0 | 0, 1 | d2 = c |
| 1 1 | 1, 0 | d3 = `b:c'` |

È lo XNOR di tre variabili: serve un solo NOT su c.
```

```prova
Una ROM calcola il quadrato di un numero di 2 bit x1 x0. Quante parole e quanti bit servono, e che cosa contiene?
---
- Il quadrato massimo è 9 = `1001`: servono 4 bit di uscita, quindi una ROM **4 × 4** (16 bit).
- Contenuto, indirizzo per indirizzo: 0 → `0000`, 1 → `0001`, 2 → `0100`, 3 → `1001`.
```

## Errori tipici {#errori-tipici}

- **Numero di MUX non minimo** (−5% in E2): contare l'albero completo di 2<sup>k</sup>−1 MUX 2-a-1 senza cercare i cofattori che sono già letterali o costanti; o lasciare MUX con i due dati identici.
- **Selettori o ingressi dati errati** (−10% in E2): scambiare l'ordine dei selettori (il primo è il più significativo), calcolare un residuo `x` al posto di `x'` (o il contrario), mettere come dato una funzione che non è 0, 1, `x` o `x'`.
- **Uscita MUX/PLA letta male** (−15% in E4): dimenticare di complementare un selettore quando l'indice ha uno 0; leggere come direttamente `x` una crocetta del piano complementato; dimenticare i prodotti condivisi nell'OR di un'uscita; leggere un pattern con `-` come se la variabile fosse 0.
- Contare i bit della ROM come 2<sup>n</sup> invece di 2<sup>n</sup> × m, o dimenticare di dichiarare la parola assegnata agli indirizzi non usati.
- Dimenticare che un decoder con abilitazione a 0 ha tutte le uscite a 0 (e quindi un DEMUX con `e = 0` non propaga il dato).

Per le procedure di base vedi [mappe di Karnaugh](#/teoria/min.kmap/mappe) e [analisi di una rete](#/teoria/comb/analisi).
