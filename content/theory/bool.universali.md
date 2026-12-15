# NAND, NOR e XOR

> Fonti: Slide del corso (Lez. 9); appelli recenti, tipologia E6 (forme all-NAND e all-NOR) ed E2 (realizzazione con sole NAND).

> **In breve.** NAND e NOR sono **universali**: con una sola delle due si realizzano NOT, AND e OR, quindi qualunque funzione. Negli esercizi si parte da una forma minima (SOP per il NAND, POS per il NOR) e si applicano doppia negazione e De Morgan fino ad avere solo porte dello stesso tipo (anche a più ingressi nella sintesi a due livelli, salvo che il testo imponga porte a 2 ingressi), **compresi i NOT**, che vanno realizzati come porte a ingressi collegati insieme. Lo XOR è utile per riconoscere parità, somme e confronti.

## Forma all-NAND {#nand}

Porta NAND: `b:NAND(x,y)` vale `b:(xy)'`. Le tre operazioni di base:

| Operazione | Con soli NAND | Porte |
|---|---|---|
| NOT `b:x'` | `b:NAND(x,x)` | 1 |
| AND `b:xy` | `b:NAND(NAND(x,y),NAND(x,y))` | 2 |
| OR `b:x + y` | `b:NAND(NAND(x,x),NAND(y,y))` | 3 |

**Procedura (da SOP minima a all-NAND).**

1. Ricava la **SOP minima** (vedi [SOP minima](#/teoria/min.kmap/sop-minima)). Se l'esercizio la chiede "tramite teoremi" usa [assorbimento e consenso](#/teoria/bool.alg/teoremi).
2. Applica la **doppia negazione** all'intera somma: `f = (f')'`.
3. Con De Morgan, `f'` è un prodotto dei complementi dei termini: `b:(T1 + T2)'`, quindi `f = (T1' T2')'`, cioè un NAND i cui ingressi sono i complementi `Ti'`.
4. Ogni `Ti'` è un NAND dei letterali di `Ti` (per un termine con un solo letterale `x`, `Ti'` è `b:NAND(x,x)`, un NOT).
5. I letterali complementati (come `a'`) si ottengono con un NAND a ingressi uniti.
6. Controlla: solo NAND, nessuna AND/OR/NOT residua. Conta le porte (porte del primo livello + NAND finale + NOT necessari).

### Esempio svolto: `b:a'b + c` {#esempio-nand}

La forma `b:a'b + c` è già una SOP minima (2 termini, 3 letterali).

1. Doppia negazione: `b:a'b + c` equivale a `b:((a'b + c)')'`; con De Morgan diventa `b:((a'b)'c')'`.
2. `b:(a'b)'` è `b:NAND(a',b)` e `a'` è `b:NAND(a,a)`; `c'` è `b:NAND(c,c)`.
3. Risultato: `b:NAND(NAND(NAND(a,a),b),NAND(c,c))`, con 4 porte NAND (due NOT, un NAND di primo livello, il NAND finale).

## Forma all-NOR {#nor}

Porta NOR: `b:NOR(x,y)` vale `b:(x + y)'`. È la duale del NAND:

| Operazione | Con soli NOR | Porte |
|---|---|---|
| NOT `b:x'` | `b:NOR(x,x)` | 1 |
| OR `b:x + y` | `b:NOR(NOR(x,y),NOR(x,y))` | 2 |
| AND `b:xy` | `b:NOR(NOR(x,x),NOR(y,y))` | 3 |

**Procedura (da POS minima a all-NOR).**

1. Ricava la **POS minima** (raggruppando gli zeri, vedi [POS minima](#/teoria/min.kmap/pos-minima)).
2. Applica la doppia negazione all'intero prodotto: `f = (f')'`.
3. Con De Morgan, `f'` è la somma dei complementi dei termini somma: `f = (S1' + S2' + …)'`, cioè un NOR.
4. Ogni `Si'` è un NOR dei letterali di `Si` (un solo letterale `x` dà `b:NOR(x,x)`).
5. I letterali complementati si ottengono con `b:NOR(x,x)`.
6. Controlla che compaiano solo porte NOR.

### Esempio svolto: `b:(a + b')(c + d)(a + c')` {#esempio-nor}

La POS ha 3 termini e 6 letterali ed è minima.

1. `f = ((a + b')' + (c + d)' + (a + c')')'`.
2. Ogni `b:(S)'` è un NOR: `b:NOR(a,b')`, `b:NOR(c,d)`, `b:NOR(a,c')`; i letterali complementati `b'` e `c'` sono `b:NOR(b,b)` e `b:NOR(c,c)`.
3. Risultato: `b:NOR(NOR(a,NOR(b,b)),NOR(c,d),NOR(a,NOR(c,c)))`, con 6 porte NOR (due NOT, tre di primo livello e il NOR finale).

## XOR e XNOR {#xor}

`b:a^b` vale 1 quando i due ingressi **sono diversi**; `b:XNOR(a,b)` vale 1 quando sono uguali, quindi è il complemento dello XOR.

| Proprietà | Identità |
|---|---|
| Definizione | `b:a^b` = `b:a'b + ab'` |
| XNOR | `b:XNOR(a,b)` = `b:ab + a'b'` |
| Complemento | `b:(a^b)'` = `b:a'^b` |
| Con una costante | `b:a^0` = `b:a` e `b:a^1` = `b:a'` |
| Con sé stesso | `b:a^a` = `b:0` e `b:a^a'` = `b:1` |
| Complementare entrambi | `b:a'^b'` = `b:a^b` |
| Distributiva su AND | `b:a(b^c)` = `b:ab^ac` |
| Associativa | `b:(a^b)^c` = `b:a^(b^c)` |

- Lo XOR a più variabili vale 1 quando il numero di ingressi a 1 è **dispari**: ad esempio `b:a^b^c` è `Σm(1,2,4,7)`; è la funzione "parità" e la somma di un full adder (vedi [sommatori](#/teoria/comb/sommatori)).
- La sua forma minima SOP e POS ha 4 termini da 3 letterali: le mappe non permettono raggruppamenti (nessun mintermine adiacente a un altro).
- Con soli NAND, lo XOR a due ingressi si realizza con 4 porte (costruzione classica, presente anche nelle Slide Lez. 9): `b:NAND(NAND(a,NAND(a,b)),NAND(b,NAND(a,b)))`.

## Prova tu {#prova-tu}

```prova
Realizza `b:ab' + c` con sole porte NAND.
---
1. Doppia negazione e De Morgan: `b:ab' + c` = `b:((ab')'c')'`.
2. `b:(ab')'` = `b:NAND(a,NAND(b,b))`; `b:c'` = `b:NAND(c,c)`.
3. Risultato **`b:NAND(NAND(a,NAND(b,b)),NAND(c,c))`**, 4 porte NAND.
```

```prova
Realizza la POS `b:(a + b)(a' + c)` con sole porte NOR.
---
1. f = `b:((a + b)' + (a' + c)')'`: un NOR finale che riceve i complementi delle due somme.
2. `b:(a + b)'` = `b:NOR(a,b)`; `b:(a' + c)'` = `b:NOR(NOR(a,a),c)`.
3. Risultato **`b:NOR(NOR(a,b),NOR(NOR(a,a),c))`**, 4 porte NOR.
```

```prova
Semplifica `b:(a^b)'` in SOP e `b:a^a'^b`.
---
- `b:(a^b)'` è lo XNOR: **`b:a'b' + ab`** (vale 1 quando a e b sono uguali).
- `b:a^a'` = 1, quindi `b:a^a'^b` = `b:1^b` = **`b:b'`**.
```

## Errori tipici {#errori-tipici}

- **Porte non ammesse (AND/OR/NOT residui)** (E6, stima −10%): dopo la trasformazione ricontrolla ogni porta; un `b:x'` scritto con l'apice non è ammesso nella forma all-NAND o all-NOR.
- **NOT non realizzato con NAND** (E6, stima −5%; per il NOR: "NOT non realizzato con NOR", stima −5%): il complemento di una variabile va disegnato come porta a ingressi uniti.
- **Non equivalente** (E6, stima −10%): spesso per aver applicato De Morgan al termine sbagliato. Verifica con una riga della tavola.
- **Forma non minima** (E6, stima −5%): partire da una SOP/POS non minima fa avere più porte del necessario.
- Usare la SOP per costruire una rete all-NOR (o la POS per una all-NAND): funziona ma di solito richiede più porte.
- Dimenticare il NOT quando un termine ha un solo letterale (il suo complemento va comunque fornito all'ultimo NAND).
