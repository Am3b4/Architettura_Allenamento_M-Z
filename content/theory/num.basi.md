# Basi di numerazione e conversioni

> Fonti: Slide del corso (Lez. 2, 3 e 5); appelli recenti, tipologie E5 (frazioni binarie) e E6 (conversioni iniziali).

> **In breve.** Un numero in base *b* è una somma di cifre per potenze di *b*. Per lo scritto servono quattro abilità: passare da una base qualsiasi al decimale (somma dei pesi), dal decimale a una base qualsiasi (divisioni successive per la parte intera, moltiplicazioni successive per la parte frazionaria), tra binario, ottale ed esadecimale con il raggruppamento di bit, e le operazioni in colonna sui naturali. La parte frazionaria è il punto in cui si perdono più punti, perché è la base della codifica [IEEE 754](#/teoria/num.ieee754/codifica).

## Basi e notazione posizionale {#basi}

Il valore di una stringa di cifre *c<sub>n−1</sub> … c<sub>1</sub> c<sub>0</sub>* in base *b* è Σ c<sub>i</sub> · b<sup>i</sup>. Le cifre valide vanno da 0 a *b*−1; in esadecimale A=10, B=11, C=12, D=13, E=14, F=15.

| Decimale | Binario | Ottale | Esadecimale |
| -------- | ------- | ------ | ----------- |
| 0        | 0000    | 0      | 0           |
| 5        | 0101    | 5      | 5           |
| 9        | 1001    | 11     | 9           |
| 10       | 1010    | 12     | A           |
| 15       | 1111    | 17     | F           |

Con *k* cifre in base *b* si rappresentano i naturali da 0 a *b*<sup>k</sup> − 1 (con 8 bit: da 0 a 255). Le potenze di 2 da conoscere a memoria: 1, 2, 4, 8, 16, 32, 64, 128, 256, 512, 1024.

## Conversioni {#conversioni}

### Da base *b* a decimale

1. Numera le cifre da destra, partendo da 0.
2. Moltiplica ogni cifra per *b* elevato alla sua posizione.
3. Somma tutti i prodotti.

### Da decimale a base *b* (parte intera)

1. Dividi il numero per *b*; annota quoziente e **resto**.
2. Ripeti sul quoziente finché il quoziente è 0.
3. Leggi i resti **dall'ultimo al primo** (dal basso verso l'alto): l'ultimo resto è la cifra più significativa.

### Binario ↔ ottale / esadecimale

1. Ottale = gruppi di **3** bit, esadecimale = gruppi di **4** bit.
2. Raggruppa **partendo da destra** (dal bit meno significativo), aggiungendo zeri a sinistra al gruppo incompleto.
3. Sostituisci ogni gruppo con la sua cifra. Il percorso inverso espande ogni cifra nel suo gruppo; poi si tolgono gli zeri iniziali inutili.

Per passare tra ottale ed esadecimale si passa dal binario.

### Esempio svolto: conversioni intere {#esempio-conversioni}

**a)** Convertire 357 (decimale) in binario e in esadecimale.

Divisioni per 2: 357 → 178 resto 1; 178 → 89 resto 0; 89 → 44 resto 1; 44 → 22 resto 0; 22 → 11 resto 0; 11 → 5 resto 1; 5 → 2 resto 1; 2 → 1 resto 0; 1 → 0 resto 1. Resti dal basso: **101100101**.

Divisioni per 16: 357 → 22 resto 5; 22 → 1 resto 6; 1 → 0 resto 1. Resti dal basso: **165** in esadecimale. Controllo: 1·256 + 6·16 + 5 = 357.

**b)** Convertire 5043 in base 7 in decimale: 5·7³ + 0·7² + 4·7 + 3 = 1715 + 0 + 28 + 3 = **1746**.

**c)** Convertire 1101011101 (binario) in esadecimale e ottale.

- Gruppi da 4 da destra: 0011 | 0101 | 1101 → **35D**.
- Gruppi da 3 da destra: 001 | 101 | 011 | 101 → **1535**.

**d)** Convertire 2F5 (esadecimale) in binario: 2 → 0010, F → 1111, 5 → 0101; tolti gli zeri iniziali **1011110101**, che in decimale vale **757**.

## Virgola fissa e frazioni binarie {#virgola-fissa}

Dopo la virgola le cifre hanno pesi *b*<sup>−1</sup>, *b*<sup>−2</sup>, … (in binario ½, ¼, ⅛, 1/16, …).

### Parte frazionaria: decimale → binario

1. Converti a parte la parte intera (divisioni successive).
2. Prendi la parte frazionaria *f* e moltiplicala per 2.
3. La **parte intera** del prodotto è il prossimo bit (0 o 1); riparti dalla sola parte frazionaria del prodotto.
4. Ferma quando la frazione vale 0 oppure hai raggiunto il numero di bit richiesto.
5. I bit si leggono **nell'ordine in cui escono** (dal primo all'ultimo): qui l'ordine è l'opposto di quello dei resti.

Una frazione decimale ha sviluppo binario finito solo se il suo denominatore (ridotto) è una potenza di 2. Altrimenti lo sviluppo è periodico e va troncato o arrotondato.

### Da binario a decimale

Somma i pesi dei bit a 1 dopo la virgola: ad esempio .01001 = ¼ + 1/32.

### Formato a virgola fissa *i.f*

Si fissano *i* bit per la parte intera e *f* per la frazione; il numero va scritto con esattamente quei bit (zeri a sinistra e a destra per completare). Se la parte intera non entra in *i* bit c'è fuori intervallo; se la frazione ha più di *f* bit si tronca (o si arrotonda, se la traccia lo dice) e si perde precisione.

### Esempio svolto: frazione binaria e virgola fissa {#esempio-virgola-fissa}

**a)** Rappresentare 13,6875 in virgola fissa con 6 bit interi e 4 frazionari.

- Parte intera: 13 → 1101, su 6 bit **001101**.
- Parte frazionaria: 0,6875 × 2 = 1,375 → bit 1; 0,375 × 2 = 0,75 → bit 0; 0,75 × 2 = 1,5 → bit 1; 0,5 × 2 = 1 → bit 1, frazione 0 (esatto). Bit: **1011**.
- Risultato: **001101.1011**.

**b)** Rappresentare 5,3 con 4 bit interi e 5 frazionari. Parte intera 5 → 0101. Frazione: 0,3 × 2 = 0,6 → 0; 0,6 × 2 = 1,2 → 1; 0,2 × 2 = 0,4 → 0; 0,4 × 2 = 0,8 → 0; 0,8 × 2 = 1,6 → 1. Troncando a 5 bit: **0101.01001**. Rileggendo il valore si ottiene **5.28125**, non 5,3: la frazione non è esatta e il resto (0,6) non è zero.

## Operazioni sui naturali {#operazioni}

### Somma in colonna

1. Parti dalla colonna di destra: somma i due bit più il riporto entrante.
2. Somma 0 o 1 → scrivi 0/1, riporto 0; somma 2 → scrivi 0, riporto 1; somma 3 → scrivi 1, riporto 1.
3. Se dopo l'ultima colonna resta un riporto, il risultato non entra negli *n* bit: **overflow senza segno** (riporto uscente = 1).

### Sottrazione

La sottrazione A − B si può fare con i prestiti in colonna, oppure come A + (complemento di B) + 1 sugli stessi *n* bit: se il riporto uscente è 0 significa che A < B (prestito finale) e il risultato non è un naturale valido.

### Esempio svolto: somma e sottrazione su 8 bit {#esempio-operazioni}

**a)** 10110101 + 01101110 (cioè 181 + 110).

- Riporti entranti, da sinistra: 11111000.
- Somma sugli 8 bit: **00100011**, con riporto uscente 1.
- Il valore esatto è 291, oltre 255: si legge 35 = 291 − 256. Il riporto segnala l'overflow senza segno.

**b)** 00101100 − 01010001 (cioè 44 − 81). Poiché 44 < 81 la differenza non è un naturale. Calcolando 44 + ~81 + 1 su 8 bit si ottiene **11011011** (219 = 256 − 37), con riporto uscente 0: prestito, quindi risultato negativo non rappresentabile senza segno. Per i numeri con segno vedi [Ca2](#/teoria/num.interi/ca2).

## Prova tu {#prova-tu}

```prova
Converti **2024** (decimale) in binario, in esadecimale e in ottale.
---
- Divisioni successive per 2, resti letti dal basso: **11111101000**.
- Gruppi da 4 bit da destra: 0111 | 1110 | 1000 → **7E8**.
- Gruppi da 3 bit da destra: 011 | 111 | 101 | 000 → **3750**.
- Controllo: 7 · 256 + 14 · 16 + 8 = 2024.
```

```prova
Converti in binario la parte frazionaria **0,40625** (esatta) e **0,2** troncata a 6 bit. Quanto vale davvero il secondo risultato?
---
- 0,40625: 0,8125 → 0; 1,625 → 1; 1,25 → 1; 0,5 → 0; 1 → 1. Risultato **0,01101** (esatto: 1/4 + 1/8 + 1/32).
- 0,2: 0,4 → 0; 0,8 → 0; 1,6 → 1; 1,2 → 1; 0,4 → 0; 0,8 → 0. Troncato: **0,001100**, che vale **0,1875** (lo sviluppo è periodico, si perde precisione).
```

```prova
Somma senza segno su 8 bit: `11001011` + `01011100`. Il risultato è valido?
---
- Valori: 203 + 92 = 295.
- Somma in colonna: **`00100111`** con riporto uscente 1.
- Il riporto uscente segnala l'**overflow senza segno**: 295 non sta in 8 bit e si legge 39 = 295 − 256.
```

## Errori tipici {#errori-tipici}

Penalità: stime del progetto (non ufficiali).

- **Cifre in ordine inverso (resti letti dal primo all'ultimo)**: nelle divisioni successive la cifra più significativa è l'ultimo resto. Stima: −50% sulla conversione (rubrica CONV).
- **Errore di calcolo in una cifra**: una divisione o un prodotto sbagliato si propaga a tutte le cifre successive. Verifica sempre riconvertendo in decimale. Stima: −25% per ogni occorrenza (CONV).
- **Raggruppamento dei bit errato (4 per esadecimale, 3 per ottale)**: raggruppare da sinistra invece che da destra, o scambiare 3 e 4. Stima: −25% (CONV, e −0,25 punti in E5 quando si scrive l'esadecimale della codifica).
- **Conversione della parte frazionaria errata**: dividere la frazione per 2 invece di moltiplicarla, oppure rileggere i bit al contrario, o ripartire dal prodotto intero invece che dalla sola frazione. Stima: −0,5 punti in E5.
- **Riporto finale ignorato**: nella somma senza segno il riporto uscente 1 è un overflow, non un bit in più da scartare in silenzio.
