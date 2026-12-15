# Guida E6-bis — Complemento a 2 e operazioni binarie (da zero)

> Fonti: guida completa da zero per la tipologia E6-bis (appelli 2025–2026); teoria di riferimento: [Basi binarie](#/teoria/num.basi/conversioni), [Interi con segno: Ca2](#/teoria/num.interi/ca2), [Opposto](#/teoria/num.interi/opposto) e [Somma e overflow](#/teoria/num.interi/overflow).

Questa guida ti porta da zero a risolvere la variante **E6-bis** dell'esercizio E6: leggere una stringa di bit sia come naturale sia in **complemento a 2 (Ca2)**, rappresentare un numero su *n* bit (accorgendoti quando non entra), calcolare **X + Y** e **X − Y** in colonna e dire se c'è **overflow**. Le conversioni binarie che userai qui servono anche per E5 e per numerare le righe delle tavole di verità in E2, E3 ed E4.

> **In breve.** In Ca2 il bit più a sinistra pesa **−2<sup>n−1</sup>**; l'opposto si fa con **inverti e somma 1**; la sottrazione è sempre **X + (−Y)**; l'overflow si decide **dai segni** degli addendi e del risultato, mai dal solo riporto uscente.

## Partiamo da zero: cosa ti serve sapere {#da-zero}

1. **Contare in binario**: da destra verso sinistra ogni posizione pesa una potenza di 2 (1, 2, 4, 8, 16, 32, …). Ad esempio `010101` = 16 + 4 + 1 = 21. Vedi [Conversioni](#/teoria/num.basi/conversioni).
2. **L'idea del complemento a 2**: per avere anche i negativi su *n* bit, il bit più a sinistra (MSB) prende peso **negativo**, −2<sup>n−1</sup>. Se l'MSB vale 0 il numero è ≥ 0, se vale 1 è < 0. Su 4 bit i pesi sono −8, 4, 2, 1: `1101` vale −8 + 4 + 1 = **−3**.
3. **L'opposto (−X)**: non basta cambiare il primo bit. Si **invertono tutti i bit e si somma 1**. Scorciatoia equivalente: partendo da destra copia i bit fino al primo `1` compreso, poi inverti tutti quelli a sinistra. Vedi [Opposto](#/teoria/num.interi/opposto).

> **Trucco.** Per controllare un opposto, somma il numero e il suo opposto su *n* bit: devi ottenere `00…0` (con un riporto uscente che si scarta).

## Come leggere la traccia nei primi 30 secondi {#leggere-traccia}

- **Quanti bit (*n*)?** Tutto si fa esattamente su *n* bit (di solito 5, 6 o 8). Un riporto che esce a sinistra si **scarta**.
- **Ti chiede di interpretare una stringa?** Scrivi **due** valori: quello senza segno e quello in Ca2, dichiarando quale è quale.
- **Ti chiede di rappresentare un numero?** Prima di convertire controlla che stia in [−2<sup>n−1</sup>, 2<sup>n−1</sup> − 1].
- **C'è una sottrazione X − Y?** Trasformala subito in X + (−Y).

## Struttura e punteggio all'esame {#struttura}

L'esercizio vale **4–5 punti** (di solito 4): è la variante Ca2 dell'E6. La correzione del sito usa queste parti:

| Parte | Punti | Cosa ti chiedono |
|---|---|---|
| Interpretazione senza segno / Ca2 | 1 | Valore di una stringa come naturale e come Ca2 |
| Rappresentazione di Y su n bit | 1 | Scrivere un numero (anche negativo) su *n* bit o dire che non entra |
| Somma e differenza | 1,5 | X + Y e X − Y in colonna, con i riporti |
| Overflow | 0,5 | Dire per ciascuna operazione se il risultato è valido |

## Procedura passo-passo {#procedura}

### Passo 1 — Interpreta la stringa {#passo-interpretazione}

1. **Senza segno**: somma i pesi dei bit a 1, tutti positivi.
2. **In Ca2**: se l'MSB è 0 il valore è lo stesso; se è 1 somma i pesi con l'MSB **negativo** (−2<sup>n−1</sup>).
3. Controllo rapido: per una stringa con MSB = 1 vale sempre *Ca2 = naturale − 2<sup>n</sup>* (su 8 bit: naturale − 256).

### Passo 2 — Verifica l'intervallo e rappresenta {#passo-intervallo}

Con *n* bit in Ca2 si rappresentano i valori da **−2<sup>n−1</sup>** a **2<sup>n−1</sup> − 1**:

| n | 4 | 5 | 6 | 8 |
|---|---|---|---|---|
| Intervallo | −8 … +7 | −16 … +15 | −32 … +31 | −128 … +127 |

- Se il valore è **fuori intervallo** (es. +16 su 5 bit), scrivilo esplicitamente: non è rappresentabile, servono almeno *n* + 1 bit.
- **X ≥ 0**: binario naturale, completato con zeri a sinistra fino a *n* cifre.
- **X < 0**: scrivi |X| su *n* bit, poi inverti e somma 1.

### Passo 3 — Estendi il segno se servono più bit {#passo-estensione}

Per passare da *n* a *m* > *n* bit si **ripete il bit di segno** a sinistra. Da 4 a 6 bit: `0101` (+5) → `000101`, ma `1011` (−5) → `111011`. Aggiungere zeri davanti a un negativo cambia il valore. Vedi [Estensione](#/teoria/num.interi/estensione).

### Passo 4 — Calcola X + Y e X − Y in colonna {#passo-operazioni}

1. Per X − Y ricava prima **−Y** su *n* bit, poi somma X + (−Y). Non esiste una sottrazione "a prestiti" separata.
2. Somma da destra (colonna 0) a sinistra (colonna *n* − 1), scrivendo sopra ogni colonna il riporto che vi entra.
3. Il riporto che esce dalla colonna più a sinistra si **scarta**: il risultato ha sempre *n* bit.

### Passo 5 — Controlla l'overflow {#passo-overflow}

1. **Addendi di segno diverso**: l'overflow è impossibile.
2. **Addendi dello stesso segno**: c'è overflow se il risultato ha segno **diverso** (due positivi danno un negativo, o due negativi danno un positivo).
3. Nella sottrazione X − Y gli addendi da guardare sono **X e −Y**, cioè quelli che hai davvero sommato.
4. Verifica equivalente: overflow se e solo se il riporto che **entra** nella colonna del segno è diverso da quello che ne **esce**.

> **Attenzione:** un riporto uscente uguale a 1, da solo, **non** significa overflow. La rubrica penalizza chi decide l'overflow guardando solo quel riporto.

## Esempio base guidato (4 bit) {#esempio-base}

Rappresentare −5 su 4 bit e sommarlo a +6.

1. +5 su 4 bit è `0101`. Invertendo: `1010`. Sommando 1: **`1011`** = −5 (controllo: −8 + 2 + 1).
2. +6 su 4 bit è **`0110`**.
3. `1011` + `0110`, da destra: 1 + 0 = 1; 1 + 1 = 0 con riporto 1; 0 + 1 + 1 = 0 con riporto 1; 1 + 0 + 1 = 0 con riporto 1, che esce e si scarta.
4. Risultato **`0001`** = +1. Gli addendi hanno segno diverso: **nessun overflow**, anche se è uscito un riporto (infatti −5 + 6 = 1).

## Esempio svolto livello esame (6 bit) {#esempio-svolto}

**Traccia**: interpretare `101100` su 6 bit senza segno e in Ca2; rappresentare *B* = +15 su 6 bit; con *A* = `101100` calcolare **A + B** e **A − B**, indicando i riporti e l'eventuale overflow.

### 1. Interpretazione di A = `101100`

- Senza segno: 32 + 8 + 4 = **44**.
- In Ca2: −32 + 8 + 4 = **−20** (controllo: 44 − 64 = −20).

### 2. Rappresentazioni su 6 bit

- Intervallo su 6 bit: −32 … +31, quindi *B* = +15 è rappresentabile: **`001111`**.
- −B = −15: inverti `001111` → `110000`, somma 1 → **`110001`** (controllo: −32 + 16 + 1 = −15).

### 3. A + B = (−20) + (+15)

```text
Riporti:   0 0 1 1 0 0   (uscente dal segno = 0, entrante nel segno = 0)
A (-20):     1 0 1 1 0 0
B (+15):   + 0 0 1 1 1 1
           -------------
Risultato:   1 1 1 0 1 1  (= -32 + 16 + 8 + 2 + 1 = -5)
```

Addendi di segno diverso: **nessun overflow**. Il risultato `111011` vale −5, come −20 + 15.

### 4. A − B = (−20) + (−15)

```text
Riporti:   1 0 0 0 0 0   (uscente dal segno = 1, entrante nel segno = 0)
A (-20):     1 0 1 1 0 0
-B (-15):  + 1 1 0 0 0 1
           -------------
Risultato:   0 1 1 1 0 1  (valore apparente +29; il riporto uscente si scarta)
```

Due addendi negativi danno un risultato positivo: **overflow**. Infatti −35 non sta in −32 … +31; anche la verifica sui riporti conferma (entrante 0, uscente 1).

## Prova tu {#prova-tu}

```prova
Interpreta la stringa `11010110` su 8 bit **senza segno** e **in complemento a 2**.
---
- Senza segno: 128 + 64 + 16 + 4 + 2 = **214**.
- In Ca2 l'MSB pesa −128: −128 + 64 + 16 + 4 + 2 = **−42**.
- Controllo: 214 − 256 = −42.
```

```prova
Rappresenta su **6 bit** in Ca2 i numeri −27 e +40.
---
- −27: 27 su 6 bit è `011011`; invertendo `100100`, sommando 1 **`100101`** (controllo: −32 + 4 + 1 = −27).
- +40 **non è rappresentabile**: su 6 bit il massimo è +31. Servono almeno 7 bit (`0101000`).
```

```prova
Su **5 bit**, con A = `01011` e B = `11010`, calcola A + B e A − B e di' se c'è overflow.
---
- A = +11, B = −6 (−16 + 8 + 2). Intervallo su 5 bit: −16 … +15.
- **A + B**: `01011` + `11010` = **`00101`** (+5), riporto uscente 1. Segni diversi: **nessun overflow**.
- **A − B** = A + (−B), con −B = `00110` (+6): `01011` + `00110` = **`10001`**. Due positivi danno un negativo: **overflow** (il valore vero, +17, supera +15).
```

## Errori tipici {#errori-tipici}

Penalità: stime del progetto (non ufficiali), su 4 punti.

- **Segno ignorato** (−0,5): dare un solo valore senza dire se è senza segno o in Ca2.
- **Peso del bit più significativo errato** (−0,5): usare +2<sup>n−1</sup> invece di −2<sup>n−1</sup>.
- **Opposto calcolato male, solo inversione senza +1** (−0,5): si ottiene il complemento a 1, sbagliato di un'unità.
- **Numero di bit errato o fuori intervallo non segnalato** (−0,5): scrivere +40 "su 6 bit" senza dire che non entra.
- **Errore di riporto** (−0,25 per occorrenza): un riporto dimenticato si propaga a sinistra.
- **Sottrazione non fatta come somma dell'opposto** (−0,25).
- **Overflow non rilevato o deciso dal riporto uscente** (−0,5): guarda i segni degli addendi effettivi.
- **Estendere un negativo con zeri** invece che con copie del bit di segno.

## Checklist prima di consegnare {#checklist}

- Ogni risultato ha esattamente *n* bit?
- Per le stringhe da interpretare hai scritto sia il valore senza segno sia quello in Ca2?
- Hai trasformato X − Y in X + (−Y) prima di sommare?
- Per ogni operazione hai scritto esplicitamente "overflow" o "nessun overflow", controllando in decimale se il risultato vero sta nell'intervallo?
