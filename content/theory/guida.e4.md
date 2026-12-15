# Guida E4 — Analisi di circuiti combinatori da figura (da zero)

> Fonti: guida completa da zero per la tipologia E4 (appelli 2025–2026); teoria di riferimento: [Analisi combinatoria](#/teoria/comb/analisi), [Multiplexer](#/teoria/msi/mux), [PLA](#/teoria/msi/pla) e [Mappe di Karnaugh](#/teoria/min.kmap/mappe).

Questa guida spiega da zero come risolvere l'esercizio **E4**: partire da un circuito disegnato (porte logiche, reti di **MUX** 4-a-1 o 2-a-1, oppure una **PLA**), tradurlo in espressioni booleane, trasformarle con i teoremi, compilare la tavola di verità e trovare la forma minima. Saper leggere porte e MUX ti servirà poi anche per i circuiti sequenziali di E3.

> **In breve.** Dai un nome a ogni filo intermedio, scrivi l'equazione di ogni blocco **da sinistra a destra**, sostituisci, poi controlla tutto con la tavola di verità: è la tavola, calcolata colonna per colonna, che ti protegge dagli errori di lettura.

## Partiamo da zero: riconoscere i blocchi nello schema {#da-zero}

1. **Porte logiche**:
   - **AND**: lato sinistro piatto e destro curvo (simbolo IEC `&`), uscita `b:ab`. Con il pallino in uscita è un **NAND**: `b:(ab)'`.
   - **OR**: lato sinistro concavo e punta a destra (simbolo IEC `≥1`), uscita `b:a + b`. Con il pallino è un **NOR**: `b:(a + b)'`.
   - **XOR**: come l'OR con una seconda curva a sinistra (simbolo `=1`), uscita `b:a^b` = `b:a'b + ab'`. Con il pallino è uno **XNOR**: `b:ab + a'b'`.
   - **NOT**: triangolo con il pallino, uscita `b:a'`. Un pallino disegnato su un **ingresso** di una porta è anch'esso un NOT.
2. **Multiplexer 2<sup>k</sup>-a-1**: un deviatore comandato dai selettori. Con due selettori (S1, S0) e quattro ingressi dati d0 … d3 passa l'ingresso il cui indice è il numero binario S1 S0: `b:Y` = `b:S1'S0'd0 + S1'S0d1 + S1S0'd2 + S1S0d3`. S1 è il bit **più significativo**. Vedi [MUX](#/teoria/msi/mux).
3. **PLA**: il piano **AND** ha una riga per ogni prodotto (i letterali sono le crocette sulla riga); il piano **OR** ha una colonna per ogni uscita, che somma i prodotti segnati. Vedi [PLA](#/teoria/msi/pla).

## Come leggere la traccia nei primi 30 secondi {#leggere-traccia}

- Individua a sinistra gli **ingressi primari** (a, b, c, …) e a destra l'**uscita finale**.
- Cerca i fili collegati a una **costante 0 o 1** e i **pallini** di negazione, anche quelli piccoli sugli ingressi.
- Leggi che cosa chiede la traccia oltre all'espressione: forma canonica, tavola, SOP o POS minima.

## Struttura e punteggio all'esame {#struttura}

L'esercizio vale **3–6 punti** a seconda dell'appello. La correzione del sito pesa le parti così:

| Parte | Peso | Cosa ti chiedono |
|---|---|---|
| Espressione dal circuito (porte/PLA/MUX) | 30% | L'espressione di ogni blocco e dell'uscita |
| Trasformazione algebrica (SOP/canonica) | 30% | Passaggi con i teoremi fino alla forma richiesta |
| Tavola di verità | 20% | Tutte le 2<sup>n</sup> righe, senza errori |
| Forma minima / realizzazione a 2 livelli | 20% | SOP (o POS) minima dalla mappa |

## Procedura passo-passo {#procedura}

### Passo 1 — Ricava l'espressione da sinistra a destra {#passo-analisi}

1. Dai un nome ai fili intermedi (t1, t2, … oppure Y, Z) e scrivi l'equazione di ogni componente, livello per livello.
2. **MUX**: scrivi tutti i termini (quattro per un 4-a-1, due per un 2-a-1: `b:S'd0 + Sd1`) e cancella subito quelli con dato 0; un dato 1 lascia solo il prodotto dei selettori. Con **due livelli di MUX** calcola prima quelli di sinistra e sostituiscili nel MUX finale.
3. **NAND e NOR**: scrivi prima l'espressione con la negazione sulla parentesi, `b:(XY)'`, e applica De Morgan solo alla riga successiva, citando il teorema. Vedi [Analisi](#/teoria/comb/analisi).

### Passo 2 — Compila la tavola di verità con doppio controllo {#passo-tavola}

1. Elenca le 2<sup>n</sup> righe in ordine (da 0 a 2<sup>n</sup> − 1) e aggiungi una colonna per ogni filo intermedio prima di quella dell'uscita.
2. **Verifica sullo schema**: scegli due righe a caso e segui i valori 0/1 sulla figura, porta per porta. Se l'uscita non coincide con la tabella, ricontrolla il Passo 1.

### Passo 3 — Minimizza con la mappa di Karnaugh {#passo-min}

Porta la colonna dell'uscita in una mappa (colonne in ordine Gray 00, 01, 11, 10) e ricava la [SOP minima](#/teoria/min.kmap/sop-minima). Spesso le sottoreti si semplificano molto una volta unite: un termine di un ramo può assorbire quelli dell'altro.

> **Attenzione:** se una funzione ha **più coperture minime** (stesso numero di termini e di letterali), qualsiasi di esse è corretta: scrivine una sola.

## Esempio base guidato: MUX 2-a-1 {#esempio-base}

Un MUX 2-a-1 ha selettore a, ingressi d0 = b e d1 = `b:b'`, uscita Y.

```netlist
{"inputs":["a","b"],"outputs":["y"],"components":[{"kind":"gate","id":"N1","type":"not","inputs":["b"],"output":"nb"},{"kind":"mux","id":"M1","select":["a"],"data":["b","nb"],"output":"y"}]}
```

1. Formula del MUX: `b:Y` = `b:a'd0 + ad1` = `b:a'b + ab'`, cioè proprio `b:a^b`.
2. Tavola su (a, b): 00 → 0, 01 → 1, 10 → 1, 11 → 0.

## Esempio svolto livello esame: MUX 4-a-1 + AND su f = Y + Z {#esempio-svolto}

**Traccia**: rete su a, b, c formata da un MUX 4-a-1 (S1 = a, S0 = b, d0 = 0, d1 = c, d2 = `b:c'`, d3 = 1, uscita Y), una porta AND con uscita Z = `b:a'c` e una OR finale f = `b:Y + Z`.

```netlist
{"inputs":["a","b","c"],"outputs":["f"],"components":[{"kind":"gate","id":"N1","type":"not","inputs":["c"],"output":"nc"},{"kind":"mux","id":"M1","select":["a","b"],"data":["0","c","nc","1"],"output":"y"},{"kind":"gate","id":"N2","type":"not","inputs":["a"],"output":"na"},{"kind":"gate","id":"G1","type":"and","inputs":["na","c"],"output":"z"},{"kind":"gate","id":"G2","type":"or","inputs":["y","z"],"output":"f"}]}
```

### 1. Equazioni dallo schema

- Dal MUX: `b:Y` = `b:a'b'0 + a'bc + ab'c' + ab1` = `b:a'bc + ab'c' + ab` (il termine con d0 = 0 sparisce).
- Dalla AND: `b:Z` = `b:a'c`.
- Dall'OR finale: `b:f` = `b:a'bc + ab'c' + ab + a'c`.

### 2. Trasformazione algebrica

1. Assorbimento: `b:a'c + a'bc` = `b:a'c`, quindi f = `b:a'c + ab'c' + ab`.
2. Raccolgo a: `b:ab'c' + ab` = `b:a(b'c' + b)` = `b:a(b + c')` (assorbimento del complemento) = `b:ab + ac'`.
3. Risultato: f = `b:a'c + ac' + ab`.

### 3. Tavola di verità

| # | a b c | Y | Z | f = Y + Z |
|---|---|---|---|---|
| 0 | 0 0 0 | 0 | 0 | 0 |
| 1 | 0 0 1 | 0 | 1 | 1 |
| 2 | 0 1 0 | 0 | 0 | 0 |
| 3 | 0 1 1 | 1 | 1 | 1 |
| 4 | 1 0 0 | 1 | 0 | 1 |
| 5 | 1 0 1 | 0 | 0 | 0 |
| 6 | 1 1 0 | 1 | 0 | 1 |
| 7 | 1 1 1 | 1 | 0 | 1 |

### 4. SOP minima dalla mappa (f = Σm(1, 3, 4, 6, 7))

- Celle 1 e 3 → `b:a'c`; celle 4 e 6 → `b:ac'`: sono entrambi **essenziali**.
- Resta la cella 7: si copre con le celle 6 e 7 → `b:ab`, oppure con le celle 3 e 7 → `b:bc`.
- SOP minima: `b:a'c + ac' + ab` (oppure `b:a'c + ac' + bc`), 3 termini e 6 letterali.

## Prova tu {#prova-tu}

````prova
Scrivi l'uscita di questa rete e la sua tavola di verità.

```netlist
{"inputs":["a","b","c"],"outputs":["f"],"components":[{"kind":"gate","id":"G1","type":"nand","inputs":["a","b"],"output":"t"},{"kind":"gate","id":"G2","type":"nor","inputs":["t","c"],"output":"f"}]}
```
---
- `b:t` = `b:(ab)'` e f = `b:(t + c)'` = `b:((ab)' + c)'`.
- De Morgan: `b:((ab)')'c'` = **`b:abc'`**.
- f vale 1 solo nella riga 110 (indice 6): f = Σm(6).
````

```prova
Leggi la PLA: piano AND con i prodotti P0 = `b:ab`, P1 = `b:a'c`, P2 = `b:b'c'`; piano OR con f = P0 + P1 e g = P1 + P2. Scrivi f e g in forma canonica.
---
- f = `b:ab + a'c`: vale 1 nelle righe 110, 111 (da `b:ab`) e 001, 011 (da `b:a'c`), quindi **f = Σm(1, 3, 6, 7)**.
- g = `b:a'c + b'c'`: righe 001, 011 e 000, 100, quindi **g = Σm(0, 1, 3, 4)**.
- Il prodotto P1 è **condiviso** dalle due uscite: è la ragione per cui si usa una PLA.
```

```prova
Due MUX 2-a-1 in cascata: M1 ha selettore b, d0 = c, d1 = `b:c'` e uscita t; M2 ha selettore a, d0 = t, d1 = b e uscita f. Trova la SOP minima di f.
---
1. M1: t = `b:b'c + bc'` (cioè `b:b^c`). M2: f = `b:a't + ab` = `b:a'b'c + a'bc' + ab`.
2. Tavola: con a = 0 vale t (righe 1 e 2), con a = 1 vale b (righe 6 e 7): **f = Σm(1, 2, 6, 7)**.
3. Mappa: la cella 1 è isolata (`b:a'b'c`), le celle 2 e 6 danno `b:bc'`, le celle 6 e 7 danno `b:ab`.
4. SOP minima: **`b:a'b'c + bc' + ab`** (3 termini, 7 letterali).
```

## Errori tipici {#errori-tipici}

Penalità: stime del progetto (non ufficiali), in percentuale dei punti dell'esercizio.

- **Porta letta male** (−10% per occorrenza): NAND e NOR scambiati con AND e OR, oppure pallini sugli ingressi ignorati.
- **Uscita MUX/PLA letta male** (−15%): S1 e S0 scambiati (S1 distingue d0, d1 da d2, d3) o una crocetta della PLA saltata.
- **Teorema applicato male** (−10%), **passaggi saltati senza giustificazione** (−5%) e **forma richiesta non raggiunta** (−10%).
- **Riga errata nella tavola** (−5% per riga): verifica sempre almeno due righe seguendo i valori sullo schema.
- **Forma minima non equivalente** (−15%) o **non minima** (−5%).

## Checklist prima di consegnare {#checklist}

- Hai controllato l'ordine dei selettori di ogni MUX e tutte le crocette dei piani della PLA?
- Nella colonna dell'uscita hai unito tutti i rami (ad esempio Y + Z, non solo Y)?
- Ogni riga della trasformazione algebrica cita il teorema usato?
- La SOP minima vale 1 esattamente sulle righe in cui la tavola vale 1?
