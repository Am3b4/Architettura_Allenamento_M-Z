# Analisi e sintesi di reti combinatorie

> Fonti: Slide del corso (Lez. 12–13); appelli recenti, tipologie E2 (sintesi da specifica testuale) ed E4 (analisi di un circuito).

> **In breve.** Una rete combinatoria non ha memoria, l'uscita dipende solo dagli ingressi del momento. Gli esercizi sono di due tipi opposti. **Analisi (E4)**: dato il circuito, ricavare l'espressione, la tavola di verità e una forma minima. **Sintesi (E2)**: data una specifica a parole, fissare la codifica degli ingressi, costruire la tavola (con i don't care), minimizzare in SOP e POS e, se richiesto, realizzare con porte specifiche. Moduli come sommatori e comparatori sono esempi ricorrenti di sintesi.

## Analisi di una rete {#analisi}

Procedura:

1. **Etichetta** l'uscita di ogni porta (`g1`, `g2`, …) a partire dagli ingressi e procedendo verso l'uscita.
2. **Scrivi l'espressione** di ogni etichetta in funzione degli ingressi o delle etichette precedenti. Attenzione al tipo di porta: NAND e NOR hanno il complemento in uscita, e il pallino su un ingresso è un NOT.
3. **Sostituisci** fino ad avere l'uscita finale in funzione dei soli ingressi.
4. **Costruisci la tavola di verità** con una colonna per ogni etichetta: è il controllo più sicuro, perché ogni riga si calcola porta per porta.
5. **Semplifica** con i [teoremi](#/teoria/bool.alg/teoremi) o ricava `Σm`/`ΠM` dalla tavola ([forme canoniche](#/teoria/bool.forme/canoniche)) e minimizza con le [mappe](#/teoria/min.kmap/mappe).
6. Se il circuito contiene MUX, PLA o decoder, l'espressione di quei blocchi si legge dal loro funzionamento (vedi la scheda sui [moduli MSI](#/teoria/msi/mux)).

### Esempio svolto: analisi di una rete {#esempio-analisi}

Rete con ingressi `a, b, c`: `g1` è un NOR di `a` e `b`, `g2` è lo XOR di `b` e `c`, l'uscita `f` è un NAND di `g1` e `g2`.

1. `g1` = `b:NOR(a,b)` vale `b:(a + b)'`; `g2` vale `b:b^c`.
2. `f` = `b:NAND(NOR(a,b),b^c)`, cioè `b:((a + b)'(b^c))'`.
3. De Morgan e involuzione: `b:a + b + (b^c)'`.
4. Tavola di verità, riga per riga:

| a | b | c | g1 | g2 | f |
|---|---|---|---|---|---|
| 0 | 0 | 0 | 1 | 0 | 1 |
| 0 | 0 | 1 | 1 | 1 | 0 |
| 0 | 1 | 0 | 0 | 1 | 1 |
| 0 | 1 | 1 | 0 | 0 | 1 |
| 1 | 0 | 0 | 0 | 0 | 1 |
| 1 | 0 | 1 | 0 | 1 | 1 |
| 1 | 1 | 0 | 0 | 1 | 1 |
| 1 | 1 | 1 | 0 | 0 | 1 |

5. Una sola riga con uscita 0 (la 1): `ΠM(1)`, quindi la POS canonica è anche minima: `b:a + b + c'`. Questa è anche la SOP minima (3 termini a un letterale).

## Sintesi da specifica {#sintesi}

Procedura:

1. **Leggi la specifica** e individua ingressi e uscite. Se un ingresso è un numero (con segno, in BCD, in Gray…), scegli e dichiara la **codifica**: l'esame la dà o la ricava dal testo (es. modulo e segno, ordine dei bit). Un errore qui compromette tutte le righe.
2. **Fissa l'ordine delle variabili**: la prima è il bit più significativo dell'indice di riga.
3. **Elenca le `2`<sup>n</sup> righe** della tavola e per ciascuna applica la regola dell'uscita.
4. Segna come **don't care** (`-`) le combinazioni che la specifica esclude o non assegna (codici non usati, rappresentazioni ridondanti, ingressi incompatibili).
5. Scrivi `Σm(...) + d(...)` e `ΠM(...) + d(...)` (vedi [forme canoniche](#/teoria/bool.forme/canoniche)).
6. Minimizza **SOP** e **POS** con la mappa ([SOP minima](#/teoria/min.kmap/sop-minima), [POS minima](#/teoria/min.kmap/pos-minima)).
7. Realizza come richiesto: NAND ([forma all-NAND](#/teoria/bool.universali/nand)), NOR, MUX.

### Esempio svolto: numero negativo in modulo e segno {#esempio-sintesi}

Specifica: tre ingressi `s, p, q` formano un numero in **modulo e segno** (`s` è il segno, `pq` il modulo su 2 bit). L'uscita `f` vale 1 se il numero rappresentato è **strettamente negativo**.

1. Ordine delle variabili: `s, p, q`; indice di riga `4s + 2p + q`.
2. Se `s = 1` e `pq ≠ 00` il numero è negativo (righe 5, 6, 7). La riga 4 (`s = 1`, `pq = 00`) è "−0": l'esercizio non dice come trattarla, quindi è un **don't care**.
3. Con il don't care: `Σm(5,6,7) + d(4)`, e `ΠM(0,1,2,3)`.
4. Mappa: il gruppo `s = 1` ha 4 celle (riga 4 inclusa come don't care): SOP minima `b:s` e POS minima `b:s`, 1 termine e 1 letterale.
5. Se invece la riga 4 fosse specificata come uscita 0, si avrebbe `Σm(5,6,7)` e forme minime più grandi: SOP `b:sp + sq` (2 termini, 4 letterali), POS `b:s(p + q)` (2 termini, 3 letterali).

## Half e full adder {#sommatori}

Il **half adder** somma due bit `a`, `b` e produce somma `s` e riporto `r`:

- `s` = `b:a^b`
- `r` = `b:ab`

Il **full adder** ha anche il riporto in ingresso `c`:

| a | b | c | somma s | riporto r |
|---|---|---|---|---|
| 0 | 0 | 0 | 0 | 0 |
| 0 | 0 | 1 | 1 | 0 |
| 0 | 1 | 0 | 1 | 0 |
| 0 | 1 | 1 | 0 | 1 |
| 1 | 0 | 0 | 1 | 0 |
| 1 | 0 | 1 | 0 | 1 |
| 1 | 1 | 0 | 0 | 1 |
| 1 | 1 | 1 | 1 | 1 |

- Somma: `Σm(1,2,4,7)`, quindi `s` = `b:a^b^c` (uscita 1 se un numero **dispari** di ingressi è 1).
- Riporto: `Σm(3,5,6,7)`, SOP minima `b:ab + ac + bc` (3 termini, 6 letterali); equivalente a `b:ab + c(a^b)`, che riusa lo XOR del calcolo della somma (è la forma con due half adder e una OR).

Collegando in cascata `n` full adder (il riporto di uscita di ciascuno entra nel successivo) si ottiene un sommatore a `n` bit.

## Comparatore {#comparatore}

Il **comparatore a 2 bit** confronta `A = ab` con `B = cd` (`a` e `c` sono i bit più significativi) e produce tre uscite: `G` (A > B), `E` (A = B), `L` (A < B), mutuamente esclusive.

1. **Uguaglianza**: `E` vale 1 quando i bit corrispondenti sono uguali: `b:XNOR(a,c)XNOR(b,d)`, cioè `Σm(0,5,10,15)`.
2. **Maggiore**: `G = 1` se `a > c`, oppure se `a = c` e `b > d`. SOP minima `b:ac' + bc'd' + abd'` (3 termini, 8 letterali).
3. **Minore**: simmetrica, si ottiene scambiando i ruoli di `A` e `B`: `b:a'c + a'b'd + b'cd`.
4. Controllo: `G`, `E`, `L` non possono valere 1 insieme e almeno una deve essere 1 per ogni riga.

Per due numeri a più bit si confronta prima la coppia più significativa e, solo se uguale, si passa alla successiva.

## Sommatore a n bit (ripple carry) {#ripple-carry}

Un sommatore **ripple carry** a `n` bit è una catena di `n` full adder FA0 … FA(n−1). FA0 riceve i bit meno significativi `a0`, `b0` e il riporto entrante `c0`; ogni FAi calcola il bit di somma `si` e il riporto `c(i+1)`, che entra nel full adder successivo.

- **Riporti entranti** `c(n−1) … c0` e **riporti uscenti** `cn … c1` sono la stessa catena spostata di una posizione: il riporto uscente da FAi è quello entrante in FA(i+1). Quando un esercizio chiede i riporti "uscenti", il primo a destra è `c1`, non `c0`.
- **Ritardo**: ogni full adder deve aspettare il riporto del precedente, quindi il tempo di calcolo cresce linearmente con `n` (da qui il nome: il riporto "si propaga a onde").
- **Sottrazione con lo stesso circuito**: `A − B = A + B̄ + 1`. Si invertono i bit di `B` (una XOR per bit con il segnale "sottrai") e si pone `c0 = 1`: il +1 del complemento a 2 entra come riporto iniziale, senza un secondo sommatore.
- **Overflow in Ca2**: `V = cn ⊕ c(n−1)`, cioè si ha overflow quando il riporto che entra nel bit di segno è diverso da quello che ne esce. Il riporto uscente `cn` da solo dice solo se c'è stato riporto oltre l'ultimo bit (utile per i naturali), non se il risultato in Ca2 è sbagliato.

### Esempio svolto: somma e sottrazione a 4 bit {#esempio-ripple}

1. `A = 0111` (7), `B = 0101` (5), `c0 = 0`. Dal bit meno significativo: riporti uscenti `c4 c3 c2 c1 = 0111`, somma `S = 1100`. In Ca2 `1100` vale −4: c'è overflow, infatti `c4 ⊕ c3 = 0 ⊕ 1 = 1` (7 + 5 = 12 non sta in 4 bit con segno).
2. `A = 0110` (6) meno `B = 0011` (3): al sommatore arrivano `A`, `B̄ = 1100` e `c0 = 1`. Riporti uscenti `c4 c3 c2 c1 = 1100`, somma `S = 0011` (3). Il riporto uscente è `c4 = 1` ma **non** c'è overflow, perché `c4 ⊕ c3 = 1 ⊕ 1 = 0`.

## Comparatore a n bit {#comparatore-n-bit}

Per `A = a(n−1) … a0` e `B = b(n−1) … b0` si definisce per ogni posizione il bit di uguaglianza `ei = XNOR(ai, bi)` (vale 1 se i due bit sono uguali). Allora:

- `E` (A = B) è il prodotto di tutti gli `ei`.
- `G` (A > B) è una somma di `n` termini: il termine della posizione `i` è `ai·b̄i` moltiplicato per gli `ej` di **tutte le posizioni più significative**. Il primo bit diverso, partendo da sinistra, decide il confronto.
- `L` (A < B) si ottiene scambiando i ruoli: `āi·bi` al posto di `ai·b̄i` (oppure `L = (G + E)'`).

A 3 bit: `b:a2 b2' + XNOR(a2,b2) a1 b1' + XNOR(a2,b2) XNOR(a1,b1) a0 b0'`.

Esempio: `A = 101`, `B = 100`. Posizione 2: bit uguali (`e2 = 1`); posizione 1: uguali (`e1 = 1`); posizione 0: `a0 = 1`, `b0 = 0`, quindi il terzo termine vale 1 e `G = 1`, `E = 0`.

Lo stesso schema si realizza anche **in cascata**: un blocco per ogni bit (o gruppo di bit) riceve dal blocco più significativo l'informazione "finora uguali / già maggiore / già minore" e la aggiorna. Un errore frequente è ripartire dai bit meno significativi: un bit basso conta solo se tutti quelli più alti sono uguali.

## Prova tu {#prova-tu}

```prova
Analizza la rete `b:NAND(NAND(a,b),NAND(a',c))` e scrivila in SOP.
---
- De Morgan sul NAND finale: `b:(ab)'' + (a'c)''`, cioè **`b:ab + a'c`**.
- È la funzione di un MUX 2-a-1 con selettore a: passa b se a = 1, passa c se a = 0.
```

```prova
Progetta la funzione di **maggioranza** di tre ingressi a, b, c (vale 1 se almeno due ingressi valgono 1).
---
- Righe con almeno due 1: 011, 101, 110, 111 → **Σm(3,5,6,7)**.
- SOP minima: **`b:ab + ac + bc`** (3 termini, 6 letterali): è anche il riporto del full adder.
```

```prova
Con un sommatore ripple carry a 4 bit calcola `1011` + `0110` con c0 = 0. Indica riporti uscenti, somma e overflow in Ca2.
---
- Riporti uscenti c4 c3 c2 c1 = **`1110`**; somma **S = `0001`**.
- In Ca2: −5 + 6 = +1. Il riporto uscente c4 = 1 ma **non c'è overflow**, perché c4 ⊕ c3 = 1 ⊕ 1 = 0.
```

## Errori tipici {#errori-tipici}

- **Porta letta male** (E4, stima −10% per occorrenza): NAND e NOR scambiati con AND e OR, oppure ingressi con pallino non complementati. Verifica con la tavola colonna per colonna.
- **Riga errata** (E2 e E4, stima −5% per riga): più spesso per ordine delle variabili scambiato o una riga saltata.
- **Codifica degli ingressi errata** (E2, stima −20%): modulo e segno trattato come complemento a 2, oppure bit nell'ordine opposto.
- **Don't care non individuati** (E2, stima −5%): combinazioni escluse dalla specifica che restano 0 o 1 e fanno perdere raggruppamenti.
- **Passaggi saltati senza giustificazione** (E4, stima −5%) e **Forma richiesta non raggiunta** (E4, stima −10%): nell'analisi indica ogni teorema usato e arriva alla forma chiesta (SOP, POS, canonica).
- **Non equivalente** (E4, stima −15%) / **Non minima** (E4, stima −5%): controlla il risultato sulla tavola e minimizza per davvero.
