# IEEE 754 half-precision

> Fonti: specifica IEEE 754 (formato binary16); appelli recenti, tipologia E5.

> **In breve.** Il formato half usa 16 bit (1 di segno, 5 di esponente con bias 15, 10 di mantissa con bit nascosto). All'esame si chiede quasi sempre la stessa sequenza: codificare un decimale (con eventuale arrotondamento), decodificare un esadecimale, sommare o sottrarre due valori nel formato e riconvertire. Il lavoro si fa sulla forma "1,mantissa × 2<sup>E</sup>": gli errori costosi nascono da bias, bit nascosto, allineamento e normalizzazione. Per le frazioni binarie vedi [virgola fissa](#/teoria/num.basi/virgola-fissa).

## Formato {#formato}

| Campo     | Bit | Posizioni (da sinistra) | Note                                    |
| --------- | --- | ----------------------- | --------------------------------------- |
| Segno S   | 1   | 15                      | 0 positivo, 1 negativo                  |
| Esponente | 5   | 14 … 10                 | memorizzato come E + 15 (bias)          |
| Mantissa  | 10  | 9 … 0                   | solo la parte dopo la virgola di 1,xxxx |

Un numero **normalizzato** (esponente memorizzato da 1 a 30) vale (−1)<sup>S</sup> × 1,M × 2<sup>E</sup>, dove 1,M è la mantissa col **bit nascosto**: l'1 davanti alla virgola non si memorizza. L'esponente reale E è quello memorizzato meno 15.

| Quantità                               | Esponente memorizzato | Valore                             |
| -------------------------------------- | --------------------- | ---------------------------------- |
| Massimo normalizzato (0x7BFF)          | 11110 (30)            | 65504                              |
| Minimo normalizzato positivo (0x0400)  | 00001 (1)             | 2<sup>−14</sup> = 0,00006103515625 |
| Massimo denormalizzato (0x03FF)        | 00000                 | 1023 × 2<sup>−24</sup>             |
| Minimo denormalizzato positivo (0x0001) | 00000                | 2<sup>−24</sup>                    |
| Zero (0x0000; −0 = 0x8000)             | 00000, M = 0          | ±0                                 |
| Infinito (0x7C00; −∞ = 0xFC00)         | 11111, M = 0          | ±∞                                 |
| NaN (es. 0x7E00)                       | 11111, M ≠ 0          | non è un numero                    |

## Codifica: decimale → IEEE {#codifica}

1. **Segno**: S = 1 se il numero è negativo; poi lavora sul modulo.
2. **Parte intera** in binario (divisioni successive) e **parte frazionaria** in binario (moltiplicazioni successive per 2, bit nell'ordine in cui escono).
3. **Normalizza**: sposta la virgola finché resta un solo 1 a sinistra: 1,xxxx × 2<sup>E</sup>. Se sposti a sinistra (numero ≥ 2) E è positivo; se sposti a destra (numero < 1) E è negativo.
4. **Esponente memorizzato** = E + 15, scritto su 5 bit.
5. **Mantissa**: i bit dopo la virgola, **senza l'1 iniziale**, completati a 10 bit con zeri a destra. Se i bit sono più di 10 si [arrotonda](#/teoria/num.ieee754/arrotondamento).
6. Concatena segno | esponente | mantissa.

### Esempio svolto: codifica esatta {#esempio-codifica}

Codificare X = −23,4375.

1. Segno 1; modulo 23,4375.
2. 23 = 10111. Frazione: 0,4375 × 2 = 0,875 → 0; 0,875 × 2 = 1,75 → 1; 0,75 × 2 = 1,5 → 1; 0,5 × 2 = 1 → 1. Quindi 0,0111 e il modulo è 10111,0111.
3. Normalizzato: 1,01110111 × 2<sup>4</sup> (virgola spostata di 4 posti a sinistra).
4. Esponente memorizzato 4 + 15 = 19 = **10011**.
5. Mantissa: 01110111 completata a 10 bit: **0111011100**.
6. Campi: 1 10011 0111011100 → a gruppi di 4 bit 1100 1101 1101 1100 → esadecimale **0xCDDC**.

### Esempio svolto: codifica con arrotondamento {#esempio-codifica-arrotondata}

Codificare X = 45,7.

1. 45 = 101101. Frazione 0,7: 0,7 × 2 = 1,4 → 1; 0,4 × 2 = 0,8 → 0; 0,8 × 2 = 1,6 → 1; 0,6 × 2 = 1,2 → 1; 0,2 × 2 = 0,4 → 0; 0,4 × 2 = 0,8 → 0; e così via (sviluppo periodico). Modulo: 101101,1011001100110011…
2. Normalizzato: 1,011011011001100110011… × 2<sup>5</sup>.
3. Esponente: 5 + 15 = 20 = **10100**.
4. Mantissa a 10 bit: **0110110110**; il bit successivo (guardia) è 0, quindi si **tronca**.
5. Campi: 0 10100 0110110110 → 0101 0001 1011 0110 → **0x51B6**. Il valore effettivamente memorizzato è 45,6875, non 45,7.

## Decodifica: IEEE → decimale {#decodifica}

1. Scrivi i 16 bit e separa segno | 5 bit | 10 bit.
2. Esponente memorizzato in decimale, poi E = memorizzato − 15.
3. Riscrivi la mantissa **con l'1 davanti**: 1,M.
4. Sposta la virgola di E posti (a destra se E > 0, a sinistra se E < 0) e converti parte intera e frazionaria.
5. Applica il segno.

### Esempio svolto: decodifica {#esempio-decodifica}

Interpretare Y = 0xC2B4.

1. Cifre in binario: C = 1100, 2 = 0010, B = 1011, 4 = 0100 → 1100001010110100.
2. Campi: **1** | **10000** | **1010110100**.
3. Esponente 10000 = 16, E = 16 − 15 = 1. Mantissa con bit nascosto 1,1010110100.
4. Valore: 1,1010110100 × 2<sup>1</sup> = 11,010110100 (binario) = 2 + 1 + 0,25 + 0,0625 + 0,03125 + 0,0078125 = 3,3515625; con il segno negativo: **−3,3515625**.

## Esadecimale {#esadecimale}

Il passaggio da campi a esadecimale è il raggruppamento a 4 bit da **destra** (16 è multiplo di 4, quindi non servono zeri di riempimento). I campi 1+5+10 **non** coincidono con i gruppi da 4 bit: quando si decodifica bisogna prima riscrivere tutti i 16 bit in binario e solo dopo separare i campi.

Esempio inverso: 0x4A30 → 0100 1010 0011 0000 → 0 | 10010 | 1000110000 → E = 18 − 15 = 3, 1,100011 × 2<sup>3</sup> = 1100,011 = **12,375**.

## Somma e sottrazione {#somma}

1. **Decodifica** i due operandi: segno, esponente reale, mantissa con bit nascosto (11 bit: 1 + 10).
2. **Allinea**: confronta gli esponenti e sposta a **destra** la mantissa dell'operando con esponente **minore**, di tanti posti quanti la differenza *d*. L'esponente del risultato provvisorio è il maggiore.
3. **Somma** le mantisse se i segni sono concordi. Se sono discordi (o se è una sottrazione, che equivale a cambiare il segno del secondo operando) **sottrai il minore dal maggiore in modulo** e dai al risultato il segno dell'operando di modulo maggiore.
4. **Normalizza**: se la somma ha un riporto in testa (10,xxx o 11,xxx) sposta a destra di 1 e incrementa l'esponente; se dopo una sottrazione l'1 iniziale è sceso a destra, sposta a sinistra di *k* e decrementa l'esponente di *k*.
5. **Arrotonda** a 10 bit di mantissa (sezione successiva).
6. **Controlla** l'esponente (overflow/underflow), riscrivi i campi e l'esadecimale. Come verifica finale riconverti in decimale e confronta con il risultato fatto sui decimali, tenendo conto dell'arrotondamento.

### Esempio svolto: somma con normalizzazione a sinistra {#esempio-somma}

Calcolare S = A + B e R = A − B con A = −23,4375 (0xCDDC) e B = 12,5 (0x4A40).

1. A: segno 1, E = 19 − 15 = 4, mantissa 1,0111011100 → 11 bit **10111011100**. B: segno 0, memorizzato 10010 = 18, E = 3, mantissa 1,1001000000 → **11001000000**.
2. Differenza d = 4 − 3 = 1: sposto B a destra di 1 e ottengo **01100100000** (bit nascosto incluso). Esponente comune 4.
3. **S = A + B**: segni discordi, |A| > |B|, quindi segno meno e sottrazione dei moduli: 10111011100 − 01100100000 = **01010111100**.
4. Normalizzo: l'1 iniziale è sceso di una posizione, quindi sposto a sinistra di 1 e E = 4 − 1 = 3: **1,0101111 × 2<sup>3</sup>**. Esponente memorizzato 3 + 15 = 18 = 10010.
5. Mantissa 0101111000 (esatta, nessun arrotondamento). Campi: 1 10010 0101111000 → **0xC978** = −10,9375 (controllo sui decimali: −23,4375 + 12,5).
6. **R = A − B** = A + (−B): ora i segni sono concordi (entrambi negativi) e si sommano i moduli allineati: 10111011100 + 01100100000 = **100011111100** (riporto in testa). Normalizzo a destra di 1: E = 4 + 1 = 5, mantissa 0001111110, esponente memorizzato 20 = 10100. Campi: 1 10100 0001111110 → **0xD07E** = −35,9375.

### Esempio svolto: somma con riporto in testa {#esempio-somma-riporto}

Calcolare 14,5 + 9,75, cioè 0x4B40 + 0x48E0.

1. Entrambi con E = 3: mantissa di 14,5 = **11101000000**, di 9,75 = **10011100000**. Nessun allineamento (d = 0).
2. Somma delle mantisse: **110000100000** (12 bit, c'è riporto in testa).
3. Normalizzo: sposto a destra di 1 e E = 3 + 1 = 4: **1,100001 × 2<sup>4</sup>**, esponente memorizzato 19 = 10011.
4. Campi: 0 10011 1000010000 → **0x4E10** = 24,25.

## Arrotondamento {#arrotondamento}

La mantissa ha solo 10 bit dopo la virgola. Il bit subito dopo (**guardia**) e l'OR di tutti i successivi (**sticky**) decidono come arrotondare. Il modo standard è **round to nearest, ties to even** (al più vicino; in caso di parità, al pari).

1. Guardia = 0: **tronca** (il resto è meno di mezzo ULP, cioè mezza unità dell'ultimo bit).
2. Guardia = 1 e sticky = 1: il resto supera la metà, **arrotonda per eccesso** (somma 1 all'ultimo bit della mantissa).
3. Guardia = 1 e sticky = 0 (esattamente a metà): scegli il risultato con l'**ultimo bit della mantissa pari (0)**. Se l'ultimo bit è 0 tronca, se è 1 somma 1.
4. Se sommando 1 la mantissa passa da 1111111111 a 0000000000 con riporto, il risultato diventa 1,0 × 2<sup>E+1</sup>: l'esponente aumenta di 1.

### Esempio svolto: arrotondamento {#esempio-arrotondamento}

- **Resto sopra metà.** 0,1 + 100 (0x2E66 + 0x5640): dopo allineamento (d = 10) e somma si ha 1,1001000001|100110011… × 2<sup>6</sup>. Guardia 1, sticky 1 → si arrotonda per eccesso: mantissa 1001000010, campi 0 10101 1001000010, **0x5642** = 100,125.
- **Parità, ultimo bit 0.** 1 + 2<sup>−11</sup> = 1,00000000001: mantissa 0000000000, guardia 1, sticky 0 → esattamente a metà; l'ultimo bit è 0 (pari), quindi **si tronca**: **0x3C00** (= 1).
- **Parità, ultimo bit 1.** 1 + 3 × 2<sup>−11</sup> = 1,00000000011: mantissa 0000000001, guardia 1, sticky 0 → a metà; l'ultimo bit è 1 (dispari), quindi si somma 1 e si ottiene la mantissa 0000000010: **0x3C02**.

## Casi speciali {#casi-speciali}

- **Zero**: esponente 00000 e mantissa 0. Esistono +0 (0x0000) e −0 (0x8000). Per un numero finito A, la differenza A − A dà +0.
- **Infinito**: esponente 11111 e mantissa 0 (0x7C00 = +∞, 0xFC00 = −∞). Si ottiene con overflow: un risultato in modulo da 65520 in su si arrotonda a ∞ (65504 è il massimo finito). Esempio: 0x7BFF + 0x7BFF dà 0x7C00.
- **NaN**: esponente 11111 e mantissa ≠ 0 (es. 0x7E00); risultato di operazioni indeterminate come ∞ − ∞.
- **Denormalizzati**: esponente 00000 e mantissa ≠ 0. Il bit nascosto è **0** (non 1) e l'esponente reale è −14 (non −15): il valore è M × 2<sup>−24</sup>, con M letto come intero a 10 bit. Servono per i numeri sotto 2<sup>−14</sup>, con perdita graduale di precisione; il più piccolo è 0x0001 = 2<sup>−24</sup>.
- **Underflow**: un risultato troppo piccolo anche per i denormalizzati si arrotonda a 0.

Se l'esponente calcolato esce da 1 … 30, dillo esplicitamente (overflow, oppure risultato denormalizzato o zero): la rubrica lo penalizza se manca.

## Prova tu {#prova-tu}

```prova
Codifica **0,1875** in IEEE 754 half.
---
1. 0,1875 = 0,0011<sub>2</sub> = 1,1 × 2<sup>−3</sup>.
2. Esponente memorizzato −3 + 15 = 12 = `01100`; mantissa `1000000000`.
3. `0 01100 1000000000` → `0011 0010 0000 0000` → **`0x3200`**.
```

```prova
Decodifica **`0x5555`**.
---
1. `0101 0101 0101 0101` → `0 | 10101 | 0101010101`.
2. E = 21 − 15 = 6; mantissa con bit nascosto 1,0101010101.
3. 1,0101010101 × 2<sup>6</sup> = 1010101,0101<sub>2</sub> = 85 + 0,25 + 0,0625 = **85,3125**.
```

```prova
Codifica **2049** con arrotondamento RNE. Che valore viene memorizzato?
---
1. 2049 = 100000000001<sub>2</sub> = 1,00000000001 × 2<sup>11</sup>; esponente 26 = `11010`.
2. Mantissa `0000000000`, guardia 1, sticky 0: esattamente a metà.
3. L'ultimo bit della mantissa è 0 (pari): **si tronca**. Risultato **`0x6800`**, che vale **2048**.
```

## Errori tipici {#errori-tipici}

Penalità: stime del progetto (non ufficiali), rubrica E5 (4 punti).

**Codifica**

- **Bias errato (≠ 15)**: usare 16, 127 o 14. Stima: −0,5 punti.
- **Bit nascosto scritto in mantissa**: copiare anche l'1 iniziale, che sposta tutti gli altri bit. Stima: −0,5 punti.
- **Conversione della parte frazionaria errata**: vedi [frazioni binarie](#/teoria/num.basi/virgola-fissa). Stima: −0,5 punti.
- **Segno errato**: dimenticare S = 1 per i negativi. Stima: −0,25 punti.
- **Arrotondamento non applicato o errato**: troncare sempre, o ignorare la regola della parità. Stima: −0,25 punti.
- **Conversione in esadecimale errata**: raggruppamento dei bit sbagliato. Stima: −0,25 punti.

**Decodifica**

- **Raggruppamento dei bit errato**: separare i campi 1+5+10 sulle cifre esadecimali invece che sui 16 bit. Stima: −0,25 punti.
- **Bias errato**: stima −0,5 punti.
- **Bit nascosto dimenticato**: leggere la mantissa come 0,M. Stima: −0,5 punti.

**Somma / differenza**

- **Esponenti non allineati o shift sul numero sbagliato**: va spostato a destra l'operando con esponente **minore**. Stima: −0,75 punti.
- **Bit nascosto non considerato nell'allineamento**: spostare la mantissa a 10 bit invece di quella a 11 bit. Stima: −0,5 punti.
- **Sottrazione di mantisse senza gestione del segno**: con segni discordi sottrarre sempre B da A, invece di sottrarre il minore dal maggiore in modulo. Stima: −0,5 punti.
- **Rinormalizzazione mancante**: lasciare 10,xxx o 0,01xxx come risultato. Stima: −0,5 punti.
- **Overflow/underflow non riconosciuto**: esponente fuori da 1 … 30 non segnalato (vedi [casi speciali](#/teoria/num.ieee754/casi-speciali)). Stima: −0,5 punti.

**Risultato**

- **Arrotondamento errato**: stima −0,25 punti.
- **Riconversione in decimale/hex errata**: stima −0,25 punti.
