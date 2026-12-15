# Guida E3 — Analisi di circuiti sequenziali (da zero)

> Fonti: guida completa da zero per la tipologia E3 (appelli 2025–2026); teoria di riferimento: [Tabelle caratteristiche FF](#/teoria/ff/caratteristiche), [Mealy e Moore](#/teoria/fsm/mealy), [Analisi sequenziale](#/teoria/seq/analisi) e [Sequenza più breve](#/teoria/seq/sequenza-piu-breve).

Questa guida ti insegna da zero ad affrontare **E3**: hai davanti lo schema di un circuito sequenziale con 2 o 3 flip-flop (D, T o JK) e devi capire **che cosa fa**, ricavando equazioni, tabella degli stati futuri, automa e infine la sequenza d'ingresso più corta per raggiungere uno stato. È l'operazione inversa di E1 e si appoggia sulla lettura delle porte vista in E4.

> **In breve.** Lo stato è la stringa delle uscite dei FF. Per ogni riga (stato, ingresso) calcola **prima i pin** dei FF con le porte, **poi** lo stato futuro con l'equazione caratteristica di ciascun FF. Se l'uscita dipende dall'ingresso l'automa è di Mealy, altrimenti di Moore.

## Partiamo da zero: capire i flip-flop per l'analisi {#da-zero}

A ogni fronte di clock lo stato attuale **y** diventa **y⁺** in base ai valori presenti sui pin un attimo **prima** del fronte. Le regole da sapere a memoria (vedi [Caratteristiche FF](#/teoria/ff/caratteristiche)):

| FF | Comportamento | Equazione caratteristica |
|---|---|---|
| **D** | copia l'ingresso | y⁺ = D |
| **T** | T = 0 mantiene, T = 1 ribalta | y⁺ = `b:T^y` |
| **JK** | 00 mantiene, 01 azzera, 10 porta a 1, 11 commuta | y⁺ = `b:Jy' + K'y` |

**Set e reset asincroni**: un FF "con reset" (o clear) parte da **0**, uno "con set" (o preset) parte da **1**. Lo stato iniziale della rete si legge dai FF uno per uno.

## Come leggere la traccia nei primi 30 secondi {#leggere-traccia}

- Conta i flip-flop (2 o 3 bit di stato) e annota accanto a ciascuno il **tipo** (D, T o JK).
- Cerca set e reset sui FF, oppure uno stato iniziale scritto nel testo.
- Conta gli ingressi primari (A, oppure A e B) e guarda da quali fili dipende l'uscita z.

## Struttura e punteggio all'esame {#struttura}

L'esercizio vale **5–6 punti**. La correzione del sito pesa le parti così:

| Parte | Peso | Cosa ti chiedono |
|---|---|---|
| Equazioni d'eccitazione e d'uscita | 25% | L'espressione di ogni pin dei FF e di z |
| Tabella degli stati futuri | 35% | Tutte le righe (stato, ingresso) con stato futuro e uscita |
| Automa | 25% | Diagramma o tabella di transizione, Mealy o Moore |
| Domanda aggiuntiva (sequenza più breve, stato iniziale, set/reset) | 15% | Stato di partenza e sequenza minima verso lo stato richiesto |

## Procedura passo-passo {#procedura}

### Passo 1 — Leggi le equazioni dal circuito {#passo-equazioni}

Segui i fili da sinistra (ingressi primari e uscite y<sub>i</sub> dei FF, che tornano indietro) fino ai pin D, T, J, K di ogni FF e fino a z. Attenzione alle uscite **negate** dei FF (`b:y'`) e ai pallini di NAND e NOR.

### Passo 2 — Compila la tabella con le colonne dei pin {#passo-stato-futuro}

1. Elenca le righe (y1, y0, ingresso) in ordine binario.
2. Per ogni riga calcola **prima** i valori dei pin (T1, J0, K0, D0, …) in colonne separate.
3. Poi applica l'equazione caratteristica di ciascun FF per ottenere y1⁺ e y0⁺, e calcola z. Vedi [Analisi sequenziale](#/teoria/seq/analisi).

> **Trucco.** Le colonne intermedie dei pin sembrano tempo perso, ma su T e JK evitano quasi tutti gli errori: l'errore più costoso della rubrica è proprio l'equazione caratteristica sbagliata.

### Passo 3 — Costruisci l'automa e distingui Mealy da Moore {#passo-automa}

1. Gli stati dell'automa sono i codici binari (y1 y0).
2. **Mealy**: nell'equazione di z compare un **ingresso** (ad esempio z = `b:Ay1`). In tabella scrivi stato futuro / uscita su ogni arco, ad esempio 10 / 1.
3. **Moore**: z dipende **solo dallo stato**. L'uscita si scrive dentro lo stato. Vedi [Mealy e Moore](#/teoria/fsm/mealy).

### Passo 4 — Trova la sequenza più breve (ricerca per livelli) {#passo-sequenza}

1. Fissa lo stato iniziale dai set e reset (FF con reset → 0, con set → 1).
2. Cerca **per distanza crescente**, senza andare a tentativi:
   - **livello 1**: gli stati raggiungibili con un solo simbolo d'ingresso;
   - **livello 2**: da ciascuno stato **nuovo** del livello 1 prova tutti gli ingressi, ignorando gli stati già visti;
   - continua finché compare lo stato cercato, poi ripercorri all'indietro i simboli usati. Vedi [Sequenza più breve](#/teoria/seq/sequenza-piu-breve).

## Esempio base guidato: un FF T e un FF D, passo per passo {#esempio-base}

FF1 è di tipo **T** con T1 = 1 fisso, FF0 è di tipo **D** con D0 = y1. Si parte da 00.

- **Clock 1**: T1 = 1, quindi y1 passa da 0 a 1; D0 vale il y1 **attuale**, cioè 0, quindi y0 resta 0. Nuovo stato **10**.
- **Clock 2**: T1 = 1, quindi y1 torna a 0; D0 = y1 attuale = 1, quindi y0 diventa 1. Nuovo stato **01**.

Il punto chiave: tutti i FF leggono i pin **nello stesso istante**, con i valori di prima del fronte.

## Esempio svolto livello esame: FF T + FF D con ingresso A {#esempio-svolto}

**Traccia**: circuito con ingresso A, FF1 di tipo **T** (uscita y1, con reset), FF0 di tipo **D** (uscita y0, con reset) e uscita z. Ricavare equazioni, tabella, automa e la sequenza più breve dal reset allo stato 10.

```netlist
{"inputs":["A"],"outputs":["z"],"components":[{"kind":"gate","id":"X1","type":"xor","inputs":["A","y0"],"output":"t1"},{"kind":"gate","id":"N1","type":"not","inputs":["y1"],"output":"d0"},{"kind":"gate","id":"G1","type":"and","inputs":["A","y1"],"output":"z"},{"kind":"ff","id":"FF1","type":"T","inputs":{"T":"t1"},"q":"y1"},{"kind":"ff","id":"FF0","type":"D","inputs":{"D":"d0"},"q":"y0"}]}
```

### 1. Equazioni

- Eccitazioni: T1 = `b:A^y0`, D0 = `b:y1'`. Uscita: z = `b:Ay1`.
- Stato futuro: y1⁺ = `b:T1^y1` = `b:(A^y0)^y1`, y0⁺ = D0 = `b:y1'`.
- z dipende da A: l'automa è di **Mealy**.

### 2. Tabella completa (con le colonne dei pin)

| y1 y0 | A | T1 = A ⊕ y0 | D0 = y1' | y1⁺ = T1 ⊕ y1 | y0⁺ = D0 | z |
|---|---|---|---|---|---|---|
| 0 0 | 0 | 0 | 1 | 0 | 1 | 0 |
| 0 0 | 1 | 1 | 1 | 1 | 1 | 0 |
| 0 1 | 0 | 1 | 1 | 1 | 1 | 0 |
| 0 1 | 1 | 0 | 1 | 0 | 1 | 0 |
| 1 0 | 0 | 0 | 0 | 1 | 0 | 0 |
| 1 0 | 1 | 1 | 0 | 0 | 0 | 1 |
| 1 1 | 0 | 1 | 0 | 0 | 0 | 0 |
| 1 1 | 1 | 0 | 0 | 1 | 0 | 1 |

### 3. Tabella di transizione (Mealy)

| Stato | A = 0 | A = 1 |
|---|---|---|
| 00 | 01 / 0 | 11 / 0 |
| 01 | 11 / 0 | 01 / 0 |
| 10 | 10 / 0 | 00 / 1 |
| 11 | 00 / 0 | 10 / 1 |

### 4. Stato iniziale e sequenza più breve verso 10

- Entrambi i FF hanno il reset: si parte da **00**.
- Livello 1: da 00 si raggiunge 01 (A = 0) e 11 (A = 1).
- Livello 2: da 11 con A = 1 si arriva a **10**.
- Risposta: **A = 1, 1** (percorso 00 → 11 → 10), lunghezza 2.

## Prova tu {#prova-tu}

```prova
Un FF JK ha J = 1 e K = A. Scrivi y⁺ in funzione di y e A e la tabella dei quattro casi.
---
- Dall'equazione caratteristica: y⁺ = `b:Jy' + K'y` = `b:y' + A'y` = **`b:y' + A'`**.
- Tabella: y = 0 → y⁺ = 1 (qualunque A); y = 1, A = 0 → y⁺ = 1 (mantiene); y = 1, A = 1 → y⁺ = **0** (commuta).
```

````prova
Analizza questa rete (FF D con reset): scrivi le equazioni, di' se l'automa è di Mealy o di Moore e trova la sequenza più breve dal reset allo stato 11.

```netlist
{"inputs":["A"],"outputs":["z"],"components":[{"kind":"gate","id":"N1","type":"not","inputs":["y1"],"output":"ny1"},{"kind":"gate","id":"G1","type":"and","inputs":["A","ny1"],"output":"d0"},{"kind":"gate","id":"G2","type":"and","inputs":["y1","y0"],"output":"z"},{"kind":"ff","id":"FF1","type":"D","inputs":{"D":"y0"},"q":"y1"},{"kind":"ff","id":"FF0","type":"D","inputs":{"D":"d0"},"q":"y0"}]}
```
---
- Equazioni: D1 = y0, D0 = `b:Ay1'`, quindi y1⁺ = y0 e y0⁺ = `b:Ay1'`. Uscita z = `b:y1y0`: dipende solo dallo stato, automa di **Moore** (z = 1 solo nello stato 11).
- Transizioni: 00 → 00 (A = 0) / 01 (A = 1); 01 → 10 / 11; 10 → 00 / 00; 11 → 10 / 10.
- Dal reset (00): livello 1 → 01 con A = 1; livello 2 → 11 con A = 1. Sequenza più breve: **A = 1, 1**.
````

```prova
Nell'automa dell'esempio d'esame, qual è la sequenza più breve che porta dallo stato **01** allo stato **00**?
---
- Livello 1: da 01 si va in 11 (A = 0) oppure si resta in 01 (A = 1, stato già visto).
- Livello 2: da 11 con A = 0 si arriva in **00**.
- Risposta: **A = 0, 0** (01 → 11 → 00), unica di lunghezza 2.
```

## Errori tipici {#errori-tipici}

Penalità: stime del progetto (non ufficiali), in percentuale dei punti dell'esercizio.

- **Equazione caratteristica del FF errata** (−15%): scrivere y⁺ = T dimenticando lo XOR con y, oppure scambiare J e K.
- **Equazione errata** (−10%): un NOT o un'uscita negata persi nella lettura dello schema.
- **Riga errata** (−5% per riga) e **transizione o uscita errata** (−5%).
- **Mealy e Moore confusi** (−10%): guarda se nell'equazione di z compare un ingresso.
- **Stato iniziale dopo set/reset sbagliato** (−10%), **sequenza non minima** (−5%) o **che non raggiunge lo stato** (−15%).

## Checklist prima di consegnare {#checklist}

- Hai scritto le colonne intermedie dei pin T, J, K, D prima di calcolare y⁺?
- Ogni stato ha un arco uscente per ogni valore dell'ingresso?
- Hai dichiarato se l'automa è di Mealy o di Moore e perché?
- Hai simulato la sequenza finale partendo dallo stato iniziale e verificato di arrivare allo stato richiesto?
