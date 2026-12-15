# Analisi e sintesi di reti sequenziali

> Fonti: Slide del corso (Lez. 20–21); appelli recenti, tipologie E1 (sintesi di un riconoscitore con flip-flop imposti) ed E3 (analisi di un circuito sequenziale dato in figura).

> **In breve.** Una rete sequenziale ha memoria (i flip-flop) e il suo comportamento si descrive con un automa. **Analisi (E3)**: dal circuito si ricavano le equazioni di eccitazione, si passa allo stato futuro con l'equazione caratteristica dei FF, si compila la tabella degli stati futuri, si disegna l'automa (Mealy o Moore) e si risponde a una domanda finale (stato dopo reset/set, sequenza di ingresso più breve). **Sintesi (E1)**: da una specifica a parole si disegna l'automa, si codificano gli stati, si compila la tabella degli stati futuri e quella delle eccitazioni del FF imposto, si minimizza con le mappe e si disegna il circuito (a porte o con ROM). Le due procedure sono una l'inverso dell'altra.

## Analisi di una rete sequenziale {#analisi}

Procedura (gli stessi passi che valuta la correzione di E3):

1. **Variabili di stato**: l'uscita Q di ogni FF è una variabile di stato. Fissa l'ordine (di solito quello della figura) e scrivi i codici come stringhe `q1 q2 …`.
2. **Equazioni di eccitazione**: per ogni ingresso di ogni FF (D, oppure J e K, oppure T…) scrivi l'espressione in funzione degli ingressi e delle variabili di stato, procedendo porta per porta come nell'[analisi combinatoria](#/teoria/comb/analisi). Scrivi anche l'**equazione di uscita**.
3. **Equazioni dello stato futuro**: sostituisci le eccitazioni nell'equazione caratteristica del FF (vedi [caratteristiche dei FF](#/teoria/ff/caratteristiche)). D: Q⁺ = `b:D`; T: Q⁺ = `b:T^Q`; JK: Q⁺ = `b:JQ' + K'Q`; SR: Q⁺ = `b:S + R'Q`, con S = R = 1 vietato.
4. **Tabella degli stati futuri**: una riga per ogni coppia (stato, ingresso); colonne con i valori delle eccitazioni, dello stato futuro e dell'uscita. È il controllo più sicuro: ogni riga si calcola con le sole equazioni.
5. **Automa**: ogni riga è una transizione. Se l'uscita dipende anche dall'ingresso l'automa è di **Mealy** (uscita sugli archi, [scheda Mealy](#/teoria/fsm/mealy)); se dipende solo dallo stato è di **Moore** (uscita nel nodo, [scheda Moore](#/teoria/fsm/moore)). Il tipo si legge dall'equazione di uscita, non dal disegno.
6. **Stato iniziale**: i FF con *reset* partono da 0, quelli con *set* da 1 (vedi [set e reset](#/teoria/ff/set-reset)). Lo stato iniziale è la concatenazione di questi valori nell'ordine scelto per i codici.

### Esempio svolto: analisi {#esempio-analisi}

Rete con ingresso `A`, uscita `z`, due FF: FF1 di tipo D (con reset) e FF2 di tipo JK (con **set**). Le porte: `g1` è uno XOR di `A` e `q2`; `g2` è un NOT di `q1`; `g3` è un AND di `A` e `q1'`; `g4` è un OR di `q1` e `q2`; `g5` è un AND di `A` e `q2` e produce `z`. Collegamenti: D1 = uscita di `g1`, J2 = uscita di `g3`, K2 = uscita di `g4`.

```netlist
{
  "inputs": ["A"],
  "outputs": ["z"],
  "components": [
    { "kind": "gate", "id": "g1", "type": "xor", "inputs": ["A", "q2"], "output": "d1" },
    { "kind": "gate", "id": "g2", "type": "not", "inputs": ["q1"], "output": "nq1" },
    { "kind": "gate", "id": "g3", "type": "and", "inputs": ["A", "nq1"], "output": "j2" },
    { "kind": "gate", "id": "g4", "type": "or", "inputs": ["q1", "q2"], "output": "k2" },
    { "kind": "gate", "id": "g5", "type": "and", "inputs": ["A", "q2"], "output": "z" },
    { "kind": "ff", "id": "FF1", "type": "D", "inputs": { "D": "d1" }, "q": "q1" },
    { "kind": "ff", "id": "FF2", "type": "JK", "inputs": { "J": "j2", "K": "k2" }, "q": "q2", "init": "set" }
  ]
}
```

1. Stato = `q1 q2`.
2. Eccitazioni: D1 = `b:A^q2`, J2 = `b:Aq1'`, K2 = `b:q1 + q2`. Uscita: z = `b:Aq2`.
3. Stato futuro: q1⁺ = `b:A^q2` e, dall'equazione caratteristica del JK, q2⁺ = `b:(Aq1')q2' + (q1 + q2)'q2`. Il secondo addendo è nullo (se `q2 = 1` allora `q1 + q2 = 1`), quindi q2⁺ = `b:q1'q2'A`. Le forme minime in SOP sono q1⁺ = `b:q2'A + q2A'` e q2⁺ = `b:q1'q2'A`.
4. Tabella degli stati futuri (colonne `q1 q2 A`, poi le eccitazioni, poi stato futuro e uscita):

| q1 | q2 | A | D1 | J2 | K2 | q1+ | q2+ | z |
|----|----|---|----|----|----|-----|-----|---|
| 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 0 | 0 | 1 | 1 | 1 | 0 | 1 | 1 | 0 |
| 0 | 1 | 0 | 1 | 0 | 1 | 1 | 0 | 0 |
| 0 | 1 | 1 | 0 | 1 | 1 | 0 | 0 | 1 |
| 1 | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 |
| 1 | 0 | 1 | 1 | 0 | 1 | 1 | 0 | 0 |
| 1 | 1 | 0 | 1 | 0 | 1 | 1 | 0 | 0 |
| 1 | 1 | 1 | 0 | 0 | 1 | 0 | 0 | 1 |

5. L'uscita `z = Aq2` dipende dall'ingresso: l'automa è di **Mealy**. Archi (ingresso / uscita): `00`: 0/0 → `00`, 1/0 → `11`; `01`: 0/0 → `10`, 1/1 → `00`; `10`: 0/0 → `00`, 1/0 → `10`; `11`: 0/0 → `10`, 1/1 → `00`.
6. FF2 ha il set: stato iniziale `01`.

## Sequenza di ingresso più breve {#sequenza-piu-breve}

La domanda tipica è: "partendo dallo stato iniziale, qual è la sequenza di ingresso più breve che porta l'automa nello stato X?". Procedura (visita in ampiezza):

1. Parti dallo **stato iniziale** (non da `0…0`: dipende da set e reset). Livello 0 = {stato iniziale}.
2. Per ogni stato del livello corrente scrivi i successori per ogni simbolo di ingresso; **non riscrivere** gli stati già incontrati in livelli precedenti.
3. Ferma la visita al primo livello in cui compare lo stato bersaglio: la lunghezza della sequenza è il numero del livello.
4. Risali gli archi dal bersaglio all'iniziale e leggi i simboli in ordine di tempo.
5. Se due archi diversi portano al bersaglio dallo stesso livello, ci sono **più sequenze minime**: elencale tutte, salvo che il testo ne chieda una sola.
6. Verifica simulando la sequenza dall'iniziale. Se il bersaglio non compare mai, non è raggiungibile e lo si dice.

Con ingressi a più bit (alfabeto codificato su 2 bit) i simboli sono `00`, `01`, `10`, `11`: più simboli possono avere lo stesso effetto, quindi le sequenze minime multiple sono frequenti.

### Esempio svolto: sequenza più breve {#esempio-sequenza}

Sul circuito dell'esempio di analisi, stato iniziale `01`, bersaglio `11`.

- Livello 0: `01`.
- Livello 1: con A = 0 si va in `10`, con A = 1 in `00`.
- Livello 2: da `10` con A = 0 si va in `00` (già visto), con A = 1 resta in `10` (già visto); da `00` con A = 0 resta in `00`, con A = 1 si va in `11`: **bersaglio trovato**.

La sequenza minima ha lunghezza 2 ed è A = 1, 1 (unica). Simulazione: `01` →(1/1) `00` →(1/0) `11`. L'uscita osservata è 1, 0.

Esempio con più sequenze minime: nell'automa dell'esempio di sintesi che segue, dallo stato `10` allo stato `00` bastano un simbolo con bit alto 0, cioè `00` oppure `01`: due sequenze minime di lunghezza 1.

## Sintesi di un riconoscitore {#sintesi}

Procedura (i passi valutati in E1):

1. **Specifica → automa**. Fissa il modello (Mealy o Moore, come richiesto). Ogni stato ricorda *quanta parte* della configurazione cercata è stata vista. Per ogni stato e ogni simbolo scrivi la transizione e l'uscita.
2. **Condizioni sui simboli**. Se l'ingresso è su 2 bit e rappresenta un numero in complemento a 2 (vedi [Ca2](#/teoria/num.interi/ca2)), traduci la condizione a parole in una condizione sui bit: il numero è negativo se e solo se il bit più significativo è 1; è zero se i due bit sono `00`. Spesso la condizione dipende da un solo bit e l'altro non serve.
3. **Sovrapposizioni**: dopo aver riconosciuto la configurazione, l'automa non riparte da zero ma dallo stato che corrisponde al *più lungo suffisso* ancora utile.
4. **Stati minimi**: verifica che non esistano due stati con lo stesso comportamento futuro.
5. **Codifica degli stati** con ⌈log₂ n⌉ FF; i codici non usati sono *don't care*.
6. **Tabella degli stati futuri**: righe = (codice, simbolo), colonne = stato futuro e uscita.
7. **Tabella delle eccitazioni** del FF imposto (vedi [eccitazione](#/teoria/ff/eccitazione)): per ogni riga, dalla coppia (Q, Q⁺) si ricavano gli ingressi del FF. D: D = Q⁺; T: T = Q ⊕ Q⁺; JK: 0→0 J=0 K=−, 0→1 J=1 K=−, 1→0 J=− K=1, 1→1 J=− K=0; SR: 0→0 S=0 R=−, 0→1 S=1 R=0, 1→0 S=0 R=1, 1→1 S=− R=0 (S = R = 1 non si usa mai).
8. **Mappe di Karnaugh** per ogni ingresso di FF e per l'uscita, sfruttando i don't care ([mappe](#/teoria/min.kmap/mappe)). Le variabili sono stato + ingresso.
9. **Circuito**: un FF per bit di stato, porte che realizzano le equazioni, retroazione degli Q verso la rete combinatoria, ingressi e uscita. Tutti i FF ricevono lo stesso clock; se serve uno stato iniziale, si usa il reset.

**Variante con ROM.** La rete combinatoria (ingressi dei FF e uscita) si sostituisce con una ROM ([moduli ROM](#/teoria/msi/rom)): l'indirizzo è formato da stato e ingresso, ogni parola contiene gli ingressi dei FF e l'uscita. Con n bit di stato e m bit di ingresso la ROM ha 2<sup>n+m</sup> parole. Le righe dei codici non usati si riempiono a piacere (di solito con 0). Non servono mappe: il contenuto della ROM è la tabella delle eccitazioni letta riga per riga.

### Esempio svolto: sintesi con FF T {#esempio-sintesi}

**Specifica.** Un automa di Mealy riceve simboli di 2 bit `x1 x0`, interpretati come numeri in complemento a 2 (`00` = 0, `01` = +1, `10` = −2, `11` = −1). L'uscita `z` vale 1 quando il simbolo corrente è non negativo e i **due** simboli immediatamente precedenti erano entrambi negativi. Usare FF di tipo T.

**1–4. Automa.** Un simbolo è negativo se e solo se `x1 = 1`: il bit `x0` non influisce. Stati: `S0` (l'ultimo simbolo non era negativo, oppure siamo all'inizio), `S1` (ultimo simbolo negativo, quello prima no), `S2` (gli ultimi due simboli erano negativi). Con simbolo negativo (N): `S0`→`S1`, `S1`→`S2`, `S2`→`S2` (sovrapposizione: gli ultimi due restano negativi), uscita 0. Con simbolo non negativo (P): `S0`→`S0` e `S1`→`S0` con uscita 0, `S2`→`S0` con uscita 1. I tre stati non sono equivalenti (le uscite future differiscono).

**5. Codifica.** `S0` = `00`, `S1` = `01`, `S2` = `10` (variabili `q1 q0`); `11` non usato (don't care).

**6–7. Tabella degli stati futuri e delle eccitazioni** (T = Q ⊕ Q⁺ per ogni bit):

| q1 | q0 | x1 | x0 | q1+ | q0+ | z | T1 | T0 |
|----|----|----|----|-----|-----|---|----|----|
| 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 |
| 0 | 0 | 1 | 0 | 0 | 1 | 0 | 0 | 1 |
| 0 | 0 | 1 | 1 | 0 | 1 | 0 | 0 | 1 |
| 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 1 |
| 0 | 1 | 0 | 1 | 0 | 0 | 0 | 0 | 1 |
| 0 | 1 | 1 | 0 | 1 | 0 | 0 | 1 | 1 |
| 0 | 1 | 1 | 1 | 1 | 0 | 0 | 1 | 1 |
| 1 | 0 | 0 | 0 | 0 | 0 | 1 | 1 | 0 |
| 1 | 0 | 0 | 1 | 0 | 0 | 1 | 1 | 0 |
| 1 | 0 | 1 | 0 | 1 | 0 | 0 | 0 | 0 |
| 1 | 0 | 1 | 1 | 1 | 0 | 0 | 0 | 0 |
| 1 | 1 | 0 | 0 | - | - | - | - | - |
| 1 | 1 | 0 | 1 | - | - | - | - | - |
| 1 | 1 | 1 | 0 | - | - | - | - | - |
| 1 | 1 | 1 | 1 | - | - | - | - | - |

**8. Mappe** (variabili `q1 q0 x1 x0`, don't care sulle 4 righe di `11`):

- T1: mintermini 6, 7, 8, 9, don't care 12–15. Due gruppi: `b:q0x1` (6, 7, 14, 15) e `b:q1x1'` (8, 9, 12, 13). Equazione: T1 = `b:q0x1 + q1x1'`.
- T0: mintermini 2–7, don't care 12–15. Gruppi `b:q0` (4–7, 12–15) e `b:q1'x1` (2, 3, 6, 7). Equazione: T0 = `b:q0 + q1'x1`.
- z: mintermini 8, 9, don't care 12–15: un solo gruppo. Equazione: z = `b:q1x1'`. Il termine `b:q1x1'` compare anche in T1: la porta AND si condivide.

**9. Circuito.** Due FF T con reset (stato iniziale `S0` = `00`); l'ingresso `x0` non viene usato.

```netlist
{
  "inputs": ["x1", "x0"],
  "outputs": ["z"],
  "components": [
    { "kind": "gate", "id": "g1", "type": "not", "inputs": ["x1"], "output": "nx1" },
    { "kind": "gate", "id": "g2", "type": "and", "inputs": ["q0", "x1"], "output": "p1" },
    { "kind": "gate", "id": "g3", "type": "and", "inputs": ["q1", "nx1"], "output": "z" },
    { "kind": "gate", "id": "g4", "type": "or", "inputs": ["p1", "z"], "output": "t1" },
    { "kind": "gate", "id": "g5", "type": "not", "inputs": ["q1"], "output": "nq1" },
    { "kind": "gate", "id": "g6", "type": "and", "inputs": ["nq1", "x1"], "output": "p2" },
    { "kind": "gate", "id": "g7", "type": "or", "inputs": ["q0", "p2"], "output": "t0" },
    { "kind": "ff", "id": "FF1", "type": "T", "inputs": { "T": "t1" }, "q": "q1" },
    { "kind": "ff", "id": "FF0", "type": "T", "inputs": { "T": "t0" }, "q": "q0" }
  ]
}
```

**Variante con ROM.** Indirizzo `q1 q0 x1 x0` (16 parole), parola `T1 T0 z`; le righe `11xx` sono riempite con `000`. Contenuto, dall'indirizzo 0 al 15: `000`, `000`, `010`, `010`, `010`, `010`, `110`, `110`, `101`, `101`, `000`, `000`, `000`, `000`, `000`, `000`.

```netlist
{
  "inputs": ["x1", "x0"],
  "outputs": ["z"],
  "components": [
    {
      "kind": "rom",
      "id": "ROM",
      "address": ["q1", "q0", "x1", "x0"],
      "words": ["000", "000", "010", "010", "010", "010", "110", "110", "101", "101", "000", "000", "000", "000", "000", "000"],
      "outputs": ["t1", "t0", "z"]
    },
    { "kind": "ff", "id": "FF1", "type": "T", "inputs": { "T": "t1" }, "q": "q1" },
    { "kind": "ff", "id": "FF0", "type": "T", "inputs": { "T": "t0" }, "q": "q0" }
  ]
}
```

## Prova tu {#prova-tu}

```prova
Nella rete dell'esempio di analisi (stato iniziale 01), qual è la sequenza d'ingresso più breve per arrivare allo stato **10**?
---
- Dalla tabella: da 01 con A = 0 si va direttamente in **10**.
- Risposta: **A = 0** (lunghezza 1).
```

```prova
Un automa ha **5 stati**. Quanti flip-flop servono e quante combinazioni di stato restano libere? Che cosa ci scrivi nelle mappe?
---
- ⌈log<sub>2</sub> 5⌉ = **3 FF**, con 2<sup>3</sup> = 8 codici.
- Restano **3 codici** non usati: nelle tabelle e nelle mappe le loro righe sono **don't care**.
```

```prova
Riprendi il riconoscitore di due 1 consecutivi (Mealy, con sovrapposizione, uno stato per "ultimo bit 1"): lo stato futuro vale Y = x. Che equazione serve se usi un FF **T** al posto del D?
---
- Il FF deve commutare quando lo stato attuale y è diverso da quello futuro: T = `b:y^Y`.
- Con Y = x: **T = `b:y^x`** (z resta `b:yx`).
```

## Errori tipici {#errori-tipici}

Analisi (E3, penalità in percentuale del punteggio):

- **Equazione errata** (−10% per equazione): porta letta male (NAND/NOR, pallino di negazione), variabile di stato scambiata.
- **Equazione caratteristica del FF errata (JK/T/SR)** (−15%): per il JK ricorda `b:JQ' + K'Q`; per il T `b:T^Q`.
- **Riga errata** (−5% per riga): errore di calcolo nella tabella; ricalcola riga per riga con i valori delle eccitazioni.
- **Transizione o uscita errata** (−5% per occorrenza) e **Mealy/Moore confusi** (−10%): guarda se l'equazione di uscita contiene l'ingresso.
- **Stato iniziale dopo reset/set sbagliato** (−10%): un FF con set parte da 1.
- **Sequenza non minima** (−5%) e **La sequenza non raggiunge lo stato** (−15%): parti dallo stato iniziale giusto e simula la sequenza.

Sintesi (E1, penalità in punti su 7):

- **Condizione interpretata male** (−1,5): Ca2, pari/dispari, concordi: traduci sempre in condizione sui bit.
- **Sovrapposizioni non gestite** (−1): dopo il riconoscimento riparti dal suffisso utile.
- **Transizione errata** (−0,5 ciascuna, max 2) e **Uscita errata** (−0,5 ciascuna).
- **Stato mancante o ridondante** (−0,5) e **Modello Mealy/Moore incoerente** (−1).
- **Riga errata** (−0,25 ciascuna) e **Codifica incoerente col diagramma** (−0,5).
- **Tabella di eccitazione del FF sbagliata** (−0,5), **Combinazione vietata SR = 11 usata** (−0,5), **FF diverso da quello richiesto** (−1).
- **Equazione non equivalente** (−0,5), **Equazione non minima** (−0,25), **Don't care non sfruttati** (−0,25).
- **Retroazione o clock mancanti** (−0,5), **Componente richiesto non usato** (ROM/PLA/porte, −0,5), **Collegamenti incoerenti con le equazioni** (−0,5).
