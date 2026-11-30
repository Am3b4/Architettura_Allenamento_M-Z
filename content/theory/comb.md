# Analisi e sintesi di reti combinatorie

> Fonti: Slide Lez. 9–11 (Gorla 2014); esami Massini 2025–2026, tipologie E2 (sintesi da specifica testuale) ed E4 (analisi di un circuito).

Sintesi: una rete combinatoria non ha memoria, l'uscita dipende solo dagli ingressi del momento. Gli esercizi sono di due tipi opposti. **Analisi (E4)**: dato il circuito, ricavare l'espressione, la tavola di verità e una forma minima. **Sintesi (E2)**: data una specifica a parole, fissare la codifica degli ingressi, costruire la tavola (con i don't care), minimizzare in SOP e POS e, se richiesto, realizzare con porte specifiche. Moduli come sommatori e comparatori sono esempi ricorrenti di sintesi.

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

## Errori tipici {#errori-tipici}

- **Porta letta male** (E4, stima −10 per occorrenza): NAND e NOR scambiati con AND e OR, oppure ingressi con pallino non complementati. Verifica con la tavola colonna per colonna.
- **Riga errata** (E2 e E4, stima −5 per riga): più spesso per ordine delle variabili scambiato o una riga saltata.
- **Codifica degli ingressi errata** (E2, stima −20): modulo e segno trattato come complemento a 2, oppure bit nell'ordine opposto.
- **Don't care non individuati** (E2, stima −5): combinazioni escluse dalla specifica che restano 0 o 1 e fanno perdere raggruppamenti.
- **Passaggi saltati senza giustificazione** (E4, stima −5) e **Forma richiesta non raggiunta** (E4, stima −10): nell'analisi indica ogni teorema usato e arriva alla forma chiesta (SOP, POS, canonica).
- **Non equivalente** (E4, stima −15) / **Non minima** (E4, stima −5): controlla il risultato sulla tavola e minimizza per davvero.
