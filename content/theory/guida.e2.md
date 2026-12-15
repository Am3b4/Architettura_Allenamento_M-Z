# Guida E2 — Sintesi combinatoria e moduli MSI (da zero)

> Fonti: guida completa da zero per la tipologia E2 (appelli 2025–2026); teoria di riferimento: [Forme canoniche](#/teoria/bool.forme/canoniche), [Mappe di Karnaugh](#/teoria/min.kmap/mappe), [Sintesi combinatoria](#/teoria/comb/sintesi) e [Moduli MSI](#/teoria/msi/mux).

Questa guida ti insegna da zero a risolvere l'esercizio **E2**: partire da un testo a parole ("progetta una rete che vale 1 quando…"), costruire la **tavola di verità** con gli eventuali **don't care** (–), trovare con le **mappe di Karnaugh** la **SOP minima** e la **POS minima** e realizzare la rete con **multiplexer, ROM, PLA** oppure sole porte NAND o NOR. Le mappe che userai qui sono le stesse di E1, E4 ed E6.

> **In breve.** La tavola vale più di un terzo del punteggio: se sbagli una riga, sbagli anche le forme minime. Fissa l'ordine delle variabili, scrivi accanto a ogni riga il valore decimale che rappresenta e segna come – ogni combinazione che la specifica esclude.

## Partiamo da zero: cosa ti serve sapere {#da-zero}

1. **Tradurre una specifica in 0, 1 e –**: per ogni combinazione d'ingresso decidi se l'uscita deve valere 1, 0 oppure **– (don't care)**. Un – è una combinazione che **non può presentarsi** (ad esempio i codici da 10 a 15 in BCD) o la cui uscita non interessa: nella mappa puoi contarla come 1 o come 0, come ti conviene. Vedi [Don't care](#/teoria/min.kmap/dont-care).
2. **Leggere una mappa di Karnaugh a 3 o 4 variabili**:
   - righe e colonne seguono il **codice Gray 00, 01, 11, 10**, così tra celle vicine cambia un solo bit;
   - la mappa si **avvolge** sui bordi: la colonna di destra tocca quella di sinistra, la riga in basso tocca quella in alto, e i quattro angoli formano un gruppo da 4;
   - i gruppi hanno 1, 2, 4 o 8 celle: più è grande il gruppo, meno letterali ha il termine. Vedi [K-map](#/teoria/min.kmap/mappe).
3. **SOP e POS**:
   - **SOP** (somma di prodotti): raggruppi gli **1**; ogni gruppo è un prodotto, con la variabile vera se nel gruppo vale 1 e negata se vale 0;
   - **POS** (prodotto di somme): raggruppi gli **0**; ogni gruppo è una somma, con la regola **al contrario**: variabile vera se nel gruppo vale 0, negata se vale 1.

## Come leggere la traccia nei primi 30 secondi {#leggere-traccia}

- Conta **ingressi** e **uscite** e fissa subito il bit più significativo (di solito a in a, b, c, d).
- Sottolinea le frasi che producono **don't care**: "i codici maggiori di 9 non si presentano", "x e y non sono mai entrambi a 1", "il valore 7 è escluso".
- Guarda qual è il **vincolo di realizzazione**: MUX 4-a-1 o 2-a-1, PLA, ROM, oppure sole NAND o NOR.

## Struttura e punteggio all'esame {#struttura}

L'esercizio vale **4–7 punti** a seconda dell'appello. La correzione del sito pesa le parti così:

| Parte | Peso | Cosa ti chiedono |
|---|---|---|
| Codifica della specifica e tavola di verità | 35% | Ordine dei bit, righe 0/1/– corrette |
| SOP minima | 25% | Copertura minima degli 1 |
| POS minima | 25% | Copertura minima degli 0, letterali complementati |
| Realizzazione richiesta (MUX, NAND…) | 15% | Ingressi dei MUX, contenuto della ROM, piani della PLA, porte ammesse |

## Procedura passo-passo {#procedura}

### Passo 1 — Compila la tavola in ordine binario {#passo-tavola}

Scrivi le combinazioni in ordine crescente (000, 001, 010, …, fino a 2<sup>n</sup> − 1). Se la specifica parla di numeri (somme, confronti, numeri primi…), aggiungi una colonna di brutta con il **valore decimale** di ogni riga: è lì che si vedono gli errori. Vedi [Sintesi](#/teoria/comb/sintesi).

### Passo 2 — Mappa di Karnaugh per SOP e POS minime {#passo-kmap}

1. Trascrivi 1, 0 e – nella mappa, controllando con attenzione le colonne 11 e 10 (sono "scambiate" rispetto all'ordine binario).
2. **SOP minima**: trova i gruppi più grandi possibili di 1 (implicanti primi), prendi prima gli **essenziali** (quelli che coprono un 1 che nessun altro gruppo copre), poi aggiungi il minor numero di gruppi per gli 1 rimasti. Usa i – solo per ingrandire un gruppo che contiene già almeno un 1. Vedi [SOP minima](#/teoria/min.kmap/sop-minima).
3. **POS minima**: stesso lavoro sugli **0**, leggendo ogni gruppo con la regola invertita. Vedi [POS minima](#/teoria/min.kmap/pos-minima).

> **Attenzione:** la stessa cella – può valere 1 per la SOP e 0 per la POS. Le due forme non devono "concordare" sui don't care, solo sulle righe specificate.

### Passo 3 — Realizza con il modulo richiesto {#passo-msi}

- **MUX 2<sup>k</sup>-a-1**: metti *k* variabili sui selettori (per un 4-a-1 di solito S1 = a, S0 = b). Per ogni valore dei selettori guarda come varia f sulle variabili rimaste: il dato è 0, 1, la variabile stessa o il suo complemento. Con un – scegli il valore che dà una costante. Vedi [Sintesi con MUX](#/teoria/msi/sintesi-mux).
- **MUX 2-a-1 a più livelli**: usa lo sviluppo di Shannon `b:f` = `b:x'f0 + xf1`, scegliendo per primo il selettore che rende più semplici f0 e f1. Vedi [Alberi di MUX](#/teoria/msi/mux-albero).
- **ROM**: una ROM 2<sup>n</sup> × m contiene l'intera tavola, una parola per riga: non serve minimizzare, ma ogni – va fissato a 0 o 1. Vedi [ROM](#/teoria/msi/rom).
- **PLA**: minimizza le uscite **insieme**, cercando prodotti utili a più uscite, così le righe del piano AND diminuiscono. Vedi [PLA](#/teoria/msi/pla).

## Esempio base guidato: K-map a 3 variabili {#esempio-base}

Sia f(a, b, c) = Σm(0, 2, 3, 7).

| a \ bc | 00 | 01 | 11 | 10 |
|---|---|---|---|---|
| 0 | 1 | 0 | 1 | 1 |
| 1 | 0 | 0 | 1 | 0 |

1. Le celle 0 e 2 sono adiacenti attraverso il bordo: a = 0 e c = 0 costanti → `b:a'c'`.
2. Le celle 3 e 7 stanno nella colonna bc = 11 → `b:bc`.
3. Entrambi i gruppi sono essenziali e coprono tutti gli 1 (la cella 2 è già coperta: il gruppo con le celle 2 e 3 non serve). **SOP minima: `b:a'c' + bc`.**

## Esempio svolto livello esame: numeri primi con don't care e MUX 4-a-1 {#esempio-svolto}

**Traccia**: tre ingressi a, b, c (a è il bit più significativo) codificano un numero N da 0 a 6; la combinazione 111 non si presenta mai. Progettare f = 1 se e solo se N è **primo** (2, 3, 5). Trovare tavola, SOP minima, POS minima e realizzazione con un MUX 4-a-1 (S1 = a, S0 = b).

### 1. Tavola di verità

| # | a b c | N | f | Note |
|---|---|---|---|---|
| 0 | 0 0 0 | 0 | 0 | non primo |
| 1 | 0 0 1 | 1 | 0 | non primo |
| 2 | 0 1 0 | 2 | 1 | primo |
| 3 | 0 1 1 | 3 | 1 | primo |
| 4 | 1 0 0 | 4 | 0 | composto |
| 5 | 1 0 1 | 5 | 1 | primo |
| 6 | 1 1 0 | 6 | 0 | composto |
| 7 | 1 1 1 | 7 | – | non si presenta (don't care) |

### 2. SOP minima e POS minima

| a \ bc | 00 | 01 | 11 | 10 |
|---|---|---|---|---|
| 0 | 0 | 0 | 1 | 1 |
| 1 | 0 | 1 | – | 0 |

- **SOP minima** (Σm(2, 3, 5) + d(7)):
  - celle 2 e 3 (010, 011) → `b:a'b`;
  - celle 5 e 7 (101, 111, usando il don't care) → `b:ac`;
  - risultato **`b:a'b + ac`** (2 termini, 4 letterali).
- **POS minima** (ΠM(0, 1, 4, 6) + d(7)):
  - celle 0 e 1 (000, 001): a = 0 e b = 0 costanti → `b:a + b`;
  - celle 4 e 6 (100, 110): a = 1 e c = 0 costanti → `b:a' + c`;
  - risultato **`b:(a + b)(a' + c)`** (2 termini, 4 letterali). Qui il don't care 7 resta a 1: non serve a nessun gruppo di zeri.

### 3. Realizzazione con MUX 4-a-1 (S1 = a, S0 = b)

| a b | Righe | Valori di f | Dato |
|---|---|---|---|
| 0 0 | 0, 1 | 0, 0 | d0 = 0 |
| 0 1 | 2, 3 | 1, 1 | d1 = 1 |
| 1 0 | 4, 5 | 0, 1 | d2 = c |
| 1 1 | 6, 7 | 0, – | d3 = 0 (scegliendo – = 0) |

Nessuna porta esterna: basta collegare d2 all'ingresso c.

## Prova tu {#prova-tu}

```prova
Quattro ingressi a, b, c, d (a è il bit più significativo) rappresentano una cifra **BCD** (da 0 a 9). Progetta f = 1 quando la cifra è **maggiore o uguale a 5**. Scrivi la lista dei mintermini e la SOP minima.
---
1. Uscita 1 per le cifre 5, 6, 7, 8, 9; le combinazioni da 10 a 15 non si presentano: **f = Σm(5, 6, 7, 8, 9) + d(10, 11, 12, 13, 14, 15)**.
2. Con i don't care la riga ab = 10 e la riga ab = 11 diventano tutte utilizzabili: il gruppo da 8 celle con a = 1 dà `b:a`.
3. Le celle 5, 7, 13, 15 danno `b:bd`; le celle 6, 7, 14, 15 danno `b:bc`.
4. SOP minima: **`b:a + bd + bc`** (3 termini, 5 letterali).
```

```prova
Ricava la **POS minima** di f(a, b, c) = Σm(0, 2, 3, 7), la funzione dell'esempio base.
---
1. Gli zeri sono nelle celle 1, 4, 5, 6: f = ΠM(1, 4, 5, 6).
2. Celle 1 e 5 (001, 101): b = 0 e c = 1 costanti → `b:b + c'`.
3. Celle 4 e 6 (100, 110): a = 1 e c = 0 costanti → `b:a' + c`.
4. POS minima: **`b:(b + c')(a' + c)`** (2 termini, 4 letterali).
```

```prova
Realizza f(a, b, c) = Σm(1, 2, 3, 6) con un MUX 4-a-1 con S1 = a e S0 = b.
---
| a b | Valori di f (c = 0, c = 1) | Dato |
|---|---|---|
| 0 0 | 0, 1 | **d0 = c** |
| 0 1 | 1, 1 | **d1 = 1** |
| 1 0 | 0, 0 | **d2 = 0** |
| 1 1 | 1, 0 | **d3 = `b:c'`** |

Serve un solo NOT esterno, per `b:c'`.
```

## Errori tipici {#errori-tipici}

Penalità: stime del progetto (non ufficiali), in percentuale dei punti dell'esercizio.

- **Riga errata** (−5% per riga, fino a −25%) e **codifica degli ingressi errata** (−20%): bit nell'ordine sbagliato o numero letto in un'altra codifica.
- **Don't care non individuati** (−5%): mettere 0 dove la specifica dice che la combinazione non si presenta blocca i gruppi grandi.
- **SOP o POS non equivalente** (−15%): spesso per colonne della mappa in ordine 00, 01, 10, 11 invece che Gray.
- **Letterali non complementati nella lettura degli zeri** (−10%): nella POS la variabile che vale 1 nel gruppo va scritta negata.
- **Implicante non primo o ridondante** (−5%) e **copertura non minima** (−10%): parti sempre dagli essenziali.
- **Selettori o ingressi dati del MUX errati** (−10%) e **prodotti della PLA non condivisi** (−5%).

## Checklist prima di consegnare {#checklist}

- La tavola ha 2<sup>n</sup> righe, con – su tutte le combinazioni escluse dalla specifica?
- Hai verificato SOP e POS su almeno tre righe della tavola, inclusa una con 0 e una con 1?
- Nel MUX il selettore S1 è il bit più significativo (ab = 10 seleziona d2)?
- Se la traccia impone sole NAND o NOR, nella rete non restano AND, OR o NOT?
