# Mappe di Karnaugh e forme minime

> Fonti: Slide del corso (Lez. 11); appelli recenti, tipologie E2 (SOP e POS minime con eventuali don't care) ed E4 (forma minima del circuito analizzato).

> **In breve.** La mappa di Karnaugh è la tavola di verità disposta in modo che celle vicine differiscano per **una sola variabile**. Raggruppando celle adiacenti (a potenze di 2) si eliminano le variabili che cambiano. Raggruppando gli **1** si ottiene la SOP minima; raggruppando gli **0** si ottiene la POS minima, ma ogni gruppo si legge al contrario: la variabile che vale 1 va **complementata**. I don't care (`-` o `X`) si usano come 0 o come 1, a convenienza, ma non vanno mai coperti da soli. Il costo si misura prima in termini, poi in letterali.

## Le mappe {#mappe}

Le righe e le colonne seguono l'**ordine di Gray** (00, 01, 11, 10), non l'ordine binario, così celle vicine (anche ai bordi, perché la mappa è "avvolta" come un toro) differiscono di un solo bit.

- **2 variabili**: 2 × 2.
- **3 variabili**: 2 righe (la prima variabile) × 4 colonne (le altre due, in ordine Gray).
- **4 variabili**: 4 × 4, righe `ab` e colonne `cd` in ordine Gray.

L'indice del mintermine è dato dai bit letti riga-colonna: per 4 variabili la cella con riga `ab = 11` e colonna `cd = 01` è il mintermine 13.

Un gruppo rettangolare di `2`<sup>k</sup> celle adiacenti vale **un termine con k variabili in meno**: 2 celle tolgono una variabile, 4 celle ne tolgono due, 8 celle ne tolgono tre.

Procedura per compilare la mappa:

1. Scrivi la tavola di verità (o la lista `Σm`) e numera le righe con le variabili nell'ordine dato.
2. Per ogni cella calcola l'indice e riporta 1, 0 oppure `-` (don't care).
3. Controlla di avere tanti 1 quanti mintermini.

## SOP minima {#sop-minima}

Definizioni:

- **Implicante**: gruppo di soli 1 (e `-`) a potenza di 2 celle adiacenti.
- **Implicante primo**: non contenuto in un gruppo più grande.
- **Implicante primo essenziale**: copre un 1 che nessun altro primo copre.

Procedura:

1. Individua **tutti** gli implicanti primi (gruppi massimi, anche ai bordi, anche sovrapposti).
2. Scegli gli **essenziali**: ogni 1 coperto da un solo primo lo rende obbligatorio.
3. Copri gli 1 rimasti con il minor numero di primi non essenziali (a parità, con meno letterali).
4. Leggi ogni gruppo: le variabili che non cambiano diventano letterali (1 → non complementata, 0 → complementata); le altre spariscono.
5. Somma i termini e controlla il costo.

## POS minima {#pos-minima}

La POS minima si ottiene raggruppando gli **0** della mappa (i `-` possono servire):

1. Individua i gruppi di zeri massimi e scegli la copertura minima (stesse regole dell'SOP).
2. Ogni gruppo diventa un **termine somma**: le variabili costanti nel gruppo compaiono come letterali, ma con la regola **invertita**: se la variabile vale **0** nel gruppo si scrive `x`, se vale **1** si scrive `x'`.
3. Il prodotto dei termini somma è la POS minima.

Motivo: raggruppare gli zeri dà una SOP di `f'`, e il complemento (De Morgan) di `b:ab'` è `b:a' + b`.

La POS minima e la SOP minima di una funzione possono avere costo diverso: l'esercizio chiede di scegliere la forma richiesta, non quella che sembra più comoda.

## Don't care {#dont-care}

Un **don't care** è una combinazione di ingresso che non può verificarsi (o di cui non importa l'uscita). Nella mappa si segna `-`. Regole:

1. Un `-` si può contare come 1 per allargare un gruppo di 1, oppure come 0 per allargare un gruppo di 0: la scelta è libera, caso per caso.
2. Un gruppo composto solo da `-` non serve.
3. I `-` che nessun gruppo copre restano indeterminati **nella specifica** e non vanno elencati né tra i mintermini né tra i maxtermini richiesti; nella **funzione realizzata** dal circuito, invece, ogni combinazione produce un valore fisso (0 se non coperta in SOP, 1 se non coperta dai gruppi di zeri in POS).
4. Per verificare un risultato si confronta con la tavola **solo sulle righe non don't care**.

Se la specifica testuale ha ingressi che non possono mai verificarsi (es. un codice con combinazioni non usate), le relative righe sono don't care: vedi [sintesi da specifica](#/teoria/comb/sintesi).

## Esempio svolto {#esempio-kmap}

Funzione `g(a,b,c,d)` con `Σm(0,2,5,7,8,10,13) + d(1,15)`.

| ab \ cd | 00 | 01 | 11 | 10 |
|---|---|---|---|---|
| 00 | 1 | - | 0 | 1 |
| 01 | 0 | 1 | 1 | 0 |
| 11 | 0 | 1 | - | 0 |
| 10 | 1 | 0 | 0 | 1 |

**SOP.** Gli implicanti primi sono 4: `b:b'd'` (celle 0, 2, 8, 10: i quattro angoli, adiacenti per avvolgimento), `b:bd` (celle 5, 7, 13, 15, usando il don't care 15), `b:a'c'd` (celle 1 e 5) e `b:a'b'c'` (celle 0 e 1). Gli ultimi due non sono essenziali: gli 1 che coprirebbero (0 e 5) sono già coperti dai primi due. Essenziali: `b:b'd'` (copre 2, 8, 10 che nessun altro copre) e `b:bd` (copre 7 e 13). Copertura: tutti gli 1 sono coperti, quindi la SOP minima è

`b:b'd' + bd` (2 termini, 4 letterali).

**POS.** Gruppi di zeri: le celle 4, 6, 12, 14 (variabili costanti `b = 1`, `d = 0`) danno `b:b' + d`; le celle 1, 3, 9, 11 (con il don't care 1; `b = 0`, `d = 1`) danno `b:b + d'`. Quindi la POS minima è

`b:(b + d')(b' + d)` (2 termini, 4 letterali).

Si noti che la funzione è `b:b` XNOR `d`: la forma XNOR non è però né SOP né POS.

### Esempio con più coperture: `Σm(3,4,5) + d(6,7)` su x, y, z {#esempio-dc}

| x \ yz | 00 | 01 | 11 | 10 |
|---|---|---|---|---|
| 0 | 0 | 0 | 1 | 0 |
| 1 | 1 | 1 | - | - |

SOP: `b:x + yz` (2 termini, 3 letterali): il gruppo `x = 1` usa i due don't care, `yz` usa il don't care della cella 7. POS: ci sono **due** coperture minime equivalenti sulle righe non don't care, `b:(x + y)(y' + z)` e `b:(x + y)(x + z)`, entrambe di 2 termini e 4 letterali. In esame è valida qualsiasi copertura minima.

## Prova tu {#prova-tu}

```prova
Trova la SOP minima di g(a,b,c,d) = Σm(1,3,5,7,9,11).
---
- Celle 1, 3, 5, 7 (a = 0, d = 1) → `b:a'd`.
- Celle 1, 3, 9, 11 (b = 0, d = 1) → `b:b'd`.
- SOP minima: **`b:a'd + b'd`** (2 termini, 4 letterali).
```

```prova
Trova la POS minima della stessa funzione g = Σm(1,3,5,7,9,11).
---
- Tutte le celle con d = 0 sono zeri: gruppo da 8 → `b:d`.
- Le celle 13 e 15 (a = 1, b = 1, d = 1) sono zeri: con 12 e 14 formano il gruppo `b:a' + b'`.
- POS minima: **`b:d(a' + b')`** (2 termini, 3 letterali): qui la POS costa meno della SOP.
```

```prova
Minimizza h(x,y,z) = Σm(0,4,5) + d(1,7).
---
- Usando il don't care 1, le celle 0, 1, 4, 5 formano la riga y = 0 della mappa: un gruppo da 4 → `b:y'`.
- Il don't care 7 resta a 0 (non serve). SOP minima **`b:y'`**, che è anche la POS minima.
```

## Errori tipici {#errori-tipici}

- **SOP non equivalente** / **POS non equivalente** (E2, stima −15% ciascuna; E4 "Non equivalente", stima −15%): spesso dovuto a una mappa riempita male (indici nell'ordine binario invece che Gray). Rileggi 2–3 celle sulla tavola.
- **Implicante non primo o ridondante** (E2, stima −5%): un gruppo poteva allargarsi di più, oppure un gruppo copre solo celle già coperte.
- **Copertura non minima** (E2, stima −10%): troppi gruppi. Parti sempre dagli essenziali.
- **Letterali non complementati nella lettura degli zeri** (E2, stima −10%): nella POS la variabile che vale 1 nel gruppo va scritta complementata.
- **POS non minima** (E2, stima −5%) e **Non minima** (E4, stima −5%): gruppi non massimi o non sfruttamento dei don't care.
- **Don't care non individuati** (E2, stima −5%): righe con combinazioni impossibili da segnare `-`.
- Tenere un gruppo con 3 o 6 celle (non è potenza di 2) o a forma non rettangolare.
