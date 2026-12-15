# Interi con segno: modulo e segno, Ca1, Ca2

> Fonti: Slide del corso (Lez. 4); appelli recenti, tipologia E6 (variante complemento a 2).

> **In breve.** Con *n* bit si hanno 2<sup>n</sup> configurazioni, che si possono leggere senza segno oppure con una delle tre codifiche dei numeri relativi. All'esame la codifica che conta è il **complemento a 2 (Ca2)**: si chiede di interpretare una stringa sia come naturale sia come Ca2, di rappresentare un numero su *n* bit (segnalando se non entra), di calcolare X+Y e X−Y e di dire se c'è overflow. L'overflow si decide **dai segni**, mai dal riporto uscente.

## Modulo e segno {#modulo-e-segno}

Il bit più a sinistra è il segno (0 = positivo, 1 = negativo), gli altri *n*−1 bit sono il modulo in binario naturale.

1. Converti |valore| in binario su *n*−1 bit.
2. Anteponi il bit di segno.

Intervallo: da −(2<sup>n−1</sup>−1) a +(2<sup>n−1</sup>−1). Lo zero ha **due** rappresentazioni (+0 e −0). Le operazioni sono scomode: per questo non si usa nei calcolatori.

## Complemento a 1 {#ca1}

Un numero positivo si scrive come in binario naturale; un negativo si ottiene **invertendo tutti i bit** della rappresentazione del suo modulo. Il bit più a sinistra è ancora il segno. Intervallo identico a modulo e segno, e anche qui due zeri (00…0 e 11…1). Nella somma il riporto uscente va **riaggiunto** in colonna 0 (riporto di ritorno).

## Complemento a 2 {#ca2}

Il bit più significativo ha peso **negativo** −2<sup>n−1</sup>; gli altri hanno i pesi usuali. Quindi il valore di una stringa è −*b*<sub>n−1</sub>·2<sup>n−1</sup> + Σ *b*<sub>i</sub>·2<sup>i</sup>. Lo zero è unico (00…0) e c'è un negativo in più del positivo.

| n   | senza segno | modulo e segno / Ca1 | Ca2          |
| --- | ----------- | -------------------- | ------------ |
| 4   | 0 … 15      | −7 … +7              | −8 … +7      |
| 5   | 0 … 31      | −15 … +15            | −16 … +15    |
| 6   | 0 … 63      | −31 … +31            | −32 … +31    |
| 7   | 0 … 127     | −63 … +63            | −64 … +63    |
| 8   | 0 … 255     | −127 … +127          | −128 … +127  |

**Rappresentare un valore *v* su *n* bit in Ca2**

1. Controlla che −2<sup>n−1</sup> ≤ *v* ≤ 2<sup>n−1</sup>−1; altrimenti **non è rappresentabile** su *n* bit e va segnalato.
2. Se *v* ≥ 0: binario naturale su *n* bit (con zeri a sinistra).
3. Se *v* < 0: scrivi il modulo su *n* bit e calcola l'opposto (sezione successiva).

**Interpretare una stringa in Ca2**: se il primo bit è 0 si legge come naturale; se è 1 si può sommare i pesi con il primo bit negativo, oppure calcolare l'opposto della stringa e mettere il segno meno.

## Opposto {#opposto}

1. **Inverti** tutti i bit.
2. **Somma 1** (ignorando il riporto uscente).

Vale in entrambe le direzioni (l'opposto dell'opposto è il numero di partenza). Eccezione: l'opposto di 10…0 (il minimo, −2<sup>n−1</sup>) è se stesso, perché +2<sup>n−1</sup> non è rappresentabile.

## Estensione del segno {#estensione}

Per passare da *n* a *m* > *n* bit senza cambiare il valore, **ripeti il bit di segno** a sinistra: gli zeri davanti a un positivo, gli uni davanti a un negativo. Aggiungere sempre zeri è un errore con i negativi.

### Esempio svolto: rappresentazioni e opposto {#esempio-rappresentazioni}

**a)** Rappresentare −37 su 8 bit nelle tre codifiche. Modulo: 37 = 00100101.

- Modulo e segno: **10100101**.
- Ca1: inversione di 00100101 → **11011010**.
- Ca2: Ca1 + 1 → **11011011**.

**b)** Interpretare 10110110 su 8 bit. Senza segno vale **182**. In Ca2: −128 + 32 + 16 + 4 + 2 = **−74**. Controllo con l'opposto: 10110110 → 01001001 → +1 → 01001010 = 74, quindi −74.

**c)** Opposto di 01011010 (+90): inversione 10100101, +1 → **10100110** (−90).

**d)** Estensione del segno: −5 su 4 bit è 1011, su 8 bit è **11111011**; +6 su 4 bit è 0110, su 8 bit è **00000110**.

**e)** Il caso limite: −8 su 4 bit è 1000; il suo opposto è 0111 + 1 = **1000**, cioè sempre −8 (+8 non entra su 4 bit).

## Somma e sottrazione {#somma}

1. Scrivi i due operandi sullo **stesso numero di bit** (estendi il segno se serve).
2. Somma in colonna, bit per bit, con i riporti; scarta il riporto uscente dall'ultima colonna.
3. Per la **sottrazione** X − Y calcola l'opposto di Y (inverti e +1) e **somma** X + (−Y). Non esiste una procedura di sottrazione separata.
4. Il risultato, se non c'è overflow, si legge in Ca2.

## Overflow {#overflow}

Con operandi di segno concorde il risultato può uscire dall'intervallo.

1. **Somma** X + Y: l'overflow è possibile solo con addendi **concordi** (entrambi positivi o entrambi negativi) e si riconosce dal bit di segno della somma, che risulta **discorde** dal loro.
2. Operandi di segno diverso: nella somma non c'è mai overflow.
3. **Sottrazione** X − Y: dopo aver sommato X + (−Y) applica la stessa regola agli addendi *effettivi* X e −Y; equivalentemente, overflow se X e Y hanno segni diversi e il risultato ha segno diverso da X.
4. Il **riporto uscente non decide nulla** in Ca2: può esserci senza overflow e viceversa.

### Esempio svolto: somme su 6 bit {#esempio-somma}

Su 6 bit l'intervallo è −32 … +31.

**a)** 110111 (−9) + 010110 (+22). Colonna per colonna si ottiene **001101** (+13), con riporto uscente 1. Segni diversi: **nessun overflow**, anche se il riporto c'è.

**b)** 010110 (+22) + 001101 (+13). Risultato **100011**, riporto uscente 0. Due positivi danno un risultato con bit di segno 1: **overflow**, nonostante il riporto sia 0 (il valore vero, +35, supera 31; letto in Ca2 sarebbe −29).

**c)** 101001 (−23) + 100100 (−28). Risultato **001101**, riporto uscente 1. Due negativi danno un risultato positivo: **overflow** (il valore vero è −51 < −32).

**d)** 010110 (+22) − 101111 (−17). Opposto di 101111: 010000 + 1 = **010001** (+17). Somma 010110 + 010001 = **100111**, riporto 0. Segno di X positivo, segno del sottraendo negativo → addendi effettivi entrambi positivi, risultato negativo: **overflow** (+39 non entra in 6 bit).

## Prova tu {#prova-tu}

```prova
Rappresenta **−100** su 8 bit in modulo e segno, in Ca1 e in Ca2.
---
Modulo: 100 = `01100100`.

- Modulo e segno: **`11100100`**.
- Ca1 (inversione): **`10011011`**.
- Ca2 (Ca1 + 1): **`10011100`** (controllo: −128 + 16 + 8 + 4 = −100).
```

```prova
Interpreta `11100101` in Ca2 su 8 bit e poi estendila a 12 bit senza cambiarne il valore.
---
- −128 + 64 + 32 + 4 + 1 = **−27**.
- Estensione del segno: si ripete il bit 1 a sinistra, **`111111100101`**.
```

```prova
Su 6 bit calcola `011010` + `001100`. C'è overflow? Che cosa dice il riporto uscente?
---
- Addendi: +26 e +12 (entrambi positivi).
- Somma: **`100110`**, riporto uscente 0.
- Due positivi danno un risultato con bit di segno 1: **overflow** (+38 supera +31). Il riporto uscente 0 non lo segnala: l'overflow si decide dai segni.
```

## Errori tipici {#errori-tipici}

Penalità: stime del progetto (non ufficiali).

- **Segno ignorato**: leggere una stringa Ca2 come naturale (o viceversa) senza dichiarare quale interpretazione si sta usando. Stima: −0,5 punti.
- **Peso del bit più significativo errato**: usare +2<sup>n−1</sup> invece di −2<sup>n−1</sup> nell'interpretazione Ca2. Stima: −0,5 punti.
- **Opposto calcolato male (solo inversione, senza +1)**: si ottiene il Ca1, che è sbagliato di 1. Stima: −0,5 punti.
- **Numero di bit errato o fuori intervallo non segnalato**: rappresentare un valore che non entra su *n* bit senza dirlo, o usare un numero di bit diverso da quello richiesto. Stima: −0,5 punti.
- **Errore di riporto**: un riporto sbagliato in colonna si propaga a sinistra. Stima: −0,25 punti per ogni occorrenza.
- **Sottrazione non fatta come somma dell'opposto**: provare a sottrarre bit a bit con prestiti in Ca2. Stima: −0,25 punti.
- **Overflow non rilevato o rilevato col riporto invece che coi segni**: l'errore più frequente (vedi gli esempi svolti sopra, dove riporto e overflow sono scorrelati). Stima: −0,5 punti.
