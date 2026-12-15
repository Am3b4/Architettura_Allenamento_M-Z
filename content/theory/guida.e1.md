# Guida E1 — Sintesi di reti sequenziali (da zero)

> Fonti: guida completa da zero per la tipologia E1 (appelli 2025–2026); teoria di riferimento: [Automi Mealy/Moore](#/teoria/fsm/mealy), [Riconoscitori](#/teoria/fsm/riconoscitori), [Eccitazione flip-flop](#/teoria/ff/eccitazione), [Mappe di Karnaugh](#/teoria/min.kmap/mappe) e [Sintesi sequenziale](#/teoria/seq/sintesi).

L'esercizio **E1** è il cuore dello scritto: vale **7 punti su 30** in tutti gli appelli osservati e chiede di **progettare da zero** una rete sequenziale a partire da una specifica a parole, costruendo prima l'automa e arrivando fino alle equazioni minime e al circuito. Usa quasi tutti gli strumenti degli altri esercizi: mappe di Karnaugh, tabelle, flip-flop e porte logiche.

> **In breve.** L'automa vale **3 punti su 7**: è la parte su cui spendere più tempo. Il resto è una catena meccanica (codifica → tabella → eccitazioni → mappe → circuito) in cui un errore a monte non ti fa perdere i punti dei passi successivi, se li ricavi in modo coerente.

## Partiamo da zero: il filo logico in 5 tappe {#da-zero}

Non partire dalle porte. La sintesi sequenziale segue sempre la stessa catena, e ogni tappa trasforma il risultato della precedente:

1. **Parole → automa**: traduci la specifica ("riconosci 101", "z = 1 quando…") in stati e archi. Uno **stato** è la memoria minima di ciò che è successo finora (ad esempio "ho appena visto 10").
2. **Stati → codici binari**: dai a ogni stato un codice (00, 01, 10, …), perché i flip-flop memorizzano bit, non nomi.
3. **Tabella degli stati → tabella di eccitazione**: per ogni riga (stato attuale, ingresso) → stato futuro, scrivi che cosa deve arrivare sui pin del FF richiesto perché passi da y a Y:
   - **D**: D = Y (basta il bit futuro);
   - **T**: T = 0 se y = Y, T = 1 se y ≠ Y;
   - **JK**: 0 → 0 dà J K = 0 –; 0 → 1 dà 1 –; 1 → 0 dà – 1; 1 → 1 dà – 0. Vedi [Eccitazione](#/teoria/ff/eccitazione).
4. **Colonne dei pin → mappe di Karnaugh**: minimizza ogni pin (D1, D0, oppure J1, K1, …) e l'uscita z, sfruttando tutti i **don't care**.
5. **Equazioni → circuito**: disegna i FF con il clock comune e le porte che calcolano le equazioni (oppure una ROM, se richiesta).

## Come leggere la traccia nei primi 30 secondi {#leggere-traccia}

- **Mealy o Moore?** Se il testo lo impone è vincolante. Se è libero, nei riconoscitori Mealy di solito usa uno stato in meno.
- **Sovrapposizioni?** "Le sequenze possono sovrapporsi" significa che la parte finale di una sequenza riconosciuta può essere l'inizio della successiva; "dopo il riconoscimento si riparte da capo" riporta allo stato iniziale.
- **Realizzazione**: quali FF (D, T, JK) oppure ROM più registro.

## Struttura e punteggio all'esame {#struttura}

La correzione del sito usa le stesse parti della prova, su 7 punti:

| Parte | Punti | Cosa ti chiedono |
|---|---|---|
| Automa (diagramma) | 3 | Stati, archi e uscite corretti, sovrapposizioni gestite |
| Codifica degli stati e tabella degli stati futuri | 1 | Codici coerenti e tabella completa |
| Tabella di eccitazione dei FF | 1 | Pin dei FF richiesti, riga per riga |
| Minimizzazione ed equazioni | 1 | Equazioni minime che sfruttano i don't care |
| Circuito | 1 | FF con clock comune, retroazione e porte coerenti |

> **Ricorda:** vale l'**errore propagato**. Se sbagli un arco dell'automa ma ricavi codifica, tabelle, mappe e circuito in modo coerente con il tuo automa, i passi successivi prendono comunque i loro punti.

## Procedura passo-passo {#procedura}

### Passo 1 — Costruisci e collauda l'automa {#passo-automa}

1. Parti da **S0** = "niente di utile visto". Prima di disegnare gli archi scrivi a parole il significato di ogni stato (S1 = "ultimo bit 1", S2 = "ultimi bit 10", …).
2. Completa **tutti** gli archi uscenti da ogni stato: due per un ingresso a 1 bit (0 e 1), quattro per due ingressi (00, 01, 10, 11).
3. Per ogni arco chiediti: "dopo questo bit, qual è il **prefisso più lungo** della sequenza che ho appena visto?". È lo stato in cui devi andare.
4. **Collaudo obbligatorio**: simula l'automa su due sequenze inventate, una con un falso inizio (ad esempio 1101) e una con sovrapposizione (ad esempio 10101). Vedi [Riconoscitori](#/teoria/fsm/riconoscitori).

### Passo 2 — Minimizza (se serve) e codifica {#passo-codifica}

Con *S* stati servono ⌈log<sub>2</sub> *S*⌉ flip-flop (3–4 stati → 2 FF; 5–8 stati → 3 FF). Assegna **S0 = 00…0**, così il reset porta nello stato iniziale. I codici non usati diventano **don't care** in tutte le colonne. Vedi [Minimizzazione automi](#/teoria/fsm/minimizzazione).

### Passo 3 — Tabella codificata ed eccitazioni {#passo-tabelle}

1. Elenca le 2<sup>n+m</sup> righe (n bit di stato, m bit d'ingresso) in ordine binario.
2. Scrivi stato futuro e uscita sulle righe degli stati usati e **–** su tutte le righe dei codici inutilizzati.
3. Aggiungi le colonne dei pin dei FF richiesti, applicando la tabella di eccitazione riga per riga.

> **Nota.** Con una **ROM** salti le mappe: gli indirizzi sono (stato, ingresso) e ogni parola contiene i bit di stato futuro e uscita. Vedi [ROM](#/teoria/msi/rom).

### Passo 4 — Minimizza con le mappe sfruttando i – {#passo-equazioni}

Ogni pin e ogni uscita ha la sua mappa. Usa sia i – dei codici inutilizzati sia quelli della tabella di eccitazione JK: con i JK le equazioni diventano spesso cortissime. Vedi [SOP minima](#/teoria/min.kmap/sop-minima).

### Passo 5 — Disegna il circuito {#passo-circuito}

Disegna i FF con il **clock comune** e il reset verso lo stato 00, poi collega le porte delle equazioni ai pin dei FF e all'uscita z. Le uscite dei FF tornano indietro come ingressi delle porte (retroazione). Vedi [Sintesi](#/teoria/seq/sintesi).

## Esempio base guidato: riconoscitore di due 1 consecutivi {#esempio-base}

Automa di Mealy con sovrapposizione (in 111 la seconda coppia di 1 vale di nuovo), un FF di tipo D, codifica S0 = 0 e S1 = 1:

- S0 (y = 0, "ultimo bit 0 o nessun bit"): x = 0 → S0 / 0; x = 1 → S1 / 0.
- S1 (y = 1, "ultimo bit 1"): x = 0 → S0 / 0; x = 1 → S1 / **1**.
- Lo stato futuro vale 1 esattamente quando x = 1, da qualsiasi stato: **D = x**. L'uscita vale 1 solo da S1 con x = 1: **z = `b:yx`**. Bastano un FF e una porta AND.

## Esempio svolto livello esame: riconoscitore di 101 con sovrapposizione (Mealy, FF D) {#esempio-svolto}

**Traccia**: rete sequenziale sincrona con ingresso x e uscita z; z = 1 quando si completa la sequenza **101**, **con sovrapposizione** (sull'ingresso 10101 l'uscita è 00101). Usare flip-flop di tipo **D**.

### 1. Automa di Mealy (3 stati)

- **S0**: nessun prefisso utile.
- **S1**: ultimo bit visto 1.
- **S2**: ultimi due bit visti 10.

```fsm
{"kind":"mealy","states":["S0","S1","S2"],"inputs":["0","1"],"initial":"S0","next":{"S0":{"0":"S0","1":"S1"},"S1":{"0":"S2","1":"S1"},"S2":{"0":"S0","1":"S1"}},"output":{"S0":{"0":"0","1":"0"},"S1":{"0":"0","1":"0"},"S2":{"0":"0","1":"1"}}}
```

| Stato | x = 0 → futuro / z | x = 1 → futuro / z |
|---|---|---|
| S0 | S0 / 0 | S1 / 0 |
| S1 | S2 / 0 | S1 / 0 (l'ultimo 1 resta un inizio valido) |
| S2 | S0 / 0 | S1 / 1 (101 completato; l'ultimo 1 avvia la prossima) |

### 2. Codifica

S0 = 00, S1 = 01, S2 = 10; il codice 11 non è usato e diventa don't care.

### 3. Tabella codificata ed eccitazioni (D1 = Y1, D0 = Y0)

| # | y1 y0 x | Stato | Y1 Y0 | z | D1 | D0 |
|---|---|---|---|---|---|---|
| 0 | 0 0 0 | S0 | 0 0 | 0 | 0 | 0 |
| 1 | 0 0 1 | S0 | 0 1 | 0 | 0 | 1 |
| 2 | 0 1 0 | S1 | 1 0 | 0 | 1 | 0 |
| 3 | 0 1 1 | S1 | 0 1 | 0 | 0 | 1 |
| 4 | 1 0 0 | S2 | 0 0 | 0 | 0 | 0 |
| 5 | 1 0 1 | S2 | 0 1 | 1 | 0 | 1 |
| 6 | 1 1 0 | — | – – | – | – | – |
| 7 | 1 1 1 | — | – – | – | – | – |

### 4. Mappe ed equazioni minime

- **D1**: 1 nella riga 2, don't care 6 e 7 → gruppo con le celle 2 e 6 → D1 = `b:y0x'`.
- **D0**: 1 nelle righe 1, 3, 5, don't care 7 → gruppo con le celle 1, 3, 5, 7 → D0 = `b:x`.
- **z**: 1 nella riga 5, don't care 7 → gruppo con le celle 5 e 7 → z = `b:y1x`.

### 5. Circuito finale

Due FF D con clock comune e reset su 00; un NOT e una AND per D1, un filo diretto per D0 e una AND per z.

```netlist
{"inputs":["x"],"outputs":["z"],"components":[{"kind":"gate","id":"N1","type":"not","inputs":["x"],"output":"nx"},{"kind":"gate","id":"G1","type":"and","inputs":["y0","nx"],"output":"d1"},{"kind":"gate","id":"G2","type":"and","inputs":["y1","x"],"output":"z"},{"kind":"ff","id":"FF1","type":"D","inputs":{"D":"d1"},"q":"y1"},{"kind":"ff","id":"FF0","type":"D","inputs":{"D":"x"},"q":"y0"}]}
```

## Prova tu {#prova-tu}

```prova
Disegna l'automa di **Mealy** che riconosce la sequenza **110** con sovrapposizione. Che uscita produce sull'ingresso 0110110?
---
- **S0** nessun prefisso, **S1** ultimo bit 1, **S2** ultimi bit 11.
- S0: 0 → S0 / 0, 1 → S1 / 0. S1: 0 → S0 / 0, 1 → S2 / 0. S2: 0 → S0 / **1**, 1 → S2 / 0 (in 111 gli ultimi due bit sono ancora 11).
- Sull'ingresso 0110110 l'uscita è **0001001**.
```

```prova
Rifai il passo 3 dell'esempio d'esame con flip-flop **JK** invece che D: trova le equazioni minime di J1, K1, J0, K0.
---
1. Dalle transizioni y → Y di ogni riga (righe 6 e 7 tutte –):
   - FF1: riga 2 è 0 → 1 (J1 K1 = 1 –), righe 4 e 5 sono 1 → 0 (– 1), le altre 0 → 0 (0 –).
   - FF0: righe 1 e 5 sono 0 → 1 (1 –), riga 2 è 1 → 0 (– 1), riga 3 è 1 → 1 (– 0), righe 0 e 4 sono 0 → 0 (0 –).
2. Equazioni minime: **J1 = `b:y0x'`**, **K1 = 1**, **J0 = `b:x`**, **K0 = `b:x'`**.
```

```prova
Quanti stati servono per lo stesso riconoscitore di 101 (con sovrapposizione) nel modello di **Moore**? Scrivi la tabella.
---
Servono **4 stati**: in Moore l'uscita sta nello stato, quindi serve uno stato in più che significa "ho appena completato 101".

| Stato (z) | x = 0 | x = 1 |
|---|---|---|
| S0 (0) | S0 | S1 |
| S1 (0) | S2 | S1 |
| S2 (0) | S0 | S3 |
| S3 (1) | S2 | S1 |

Da S3 con x = 0 si va in S2, perché la parte finale "10" di 1010 è un prefisso valido.
```

## Errori tipici {#errori-tipici}

Penalità: stime del progetto (non ufficiali), su 7 punti.

- **Condizione interpretata male** (−1,5): ad esempio "pari" e "dispari" scambiati, o "consecutivi" letto come "in qualsiasi ordine".
- **Sovrapposizioni non gestite** (−1) e **transizione errata** (−0,5 per arco, fino a −2): da uno stato devi andare nel prefisso più lungo ancora valido.
- **Modello Mealy/Moore incoerente** (−1): in Moore z dipende solo dallo stato, quindi arriva un ciclo dopo rispetto a Mealy.
- **Tabella di eccitazione del FF sbagliata** (−0,5): per un JK la transizione 0 → 1 è 1 –, non – 1.
- **Equazione non minima** (−0,25) e **don't care non sfruttati** (−0,25): i codici di stato non usati vanno a – in tutte le mappe.
- **Retroazione o clock mancanti** (−0,5) e **collegamenti incoerenti con le equazioni** (−0,5).

## Checklist prima di consegnare {#checklist}

- Hai simulato almeno una sequenza lunga sull'automa prima di codificarlo?
- Ogni stato ha un arco per ogni valore dell'ingresso, con l'uscita scritta?
- Hai messo – su tutte le righe dei codici di stato non usati?
- Nel circuito ci sono il clock su tutti i FF, il reset coerente con S0 e le uscite dei FF riportate alle porte?
