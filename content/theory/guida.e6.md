# Guida E6 — Algebra di Boole: canoniche, semplificazione, NAND/NOR (da zero)

> Fonti: guida completa da zero per la tipologia E6 (appelli 2025–2026); teoria di riferimento: [Assiomi e teoremi](#/teoria/bool.alg/teoremi), [Procedura di semplificazione](#/teoria/bool.alg/semplificazione), [Forme canoniche](#/teoria/bool.forme/canoniche) e [NAND e NOR](#/teoria/bool.universali/nand).

Questa guida ti insegna da zero ad affrontare **E6**: semplificare un'espressione **con i teoremi** fino alla forma minima, scrivere le **forme canoniche Σm e ΠM** e realizzare la funzione con sole porte **NAND** o sole porte **NOR**. Tavole di verità e algebra di Boole sono i mattoni che userai anche in E2, E4, E3 ed E1.

> **In breve.** Ogni riga della semplificazione deve citare il teorema usato. Σm elenca le righe in cui f vale 1, ΠM quelle in cui vale 0. All-NAND si costruisce dalla **SOP** minima, all-NOR dalla **POS** minima, e ogni NOT diventa una porta con gli ingressi uniti.

## Partiamo da zero: cosa ti serve sapere {#da-zero}

1. **I tre operatori**: NOT `b:a'` inverte 0 e 1; AND `b:ab` vale 1 solo se entrambi valgono 1 e ha **precedenza** sull'OR (come la moltiplicazione sull'addizione); OR `b:a + b` vale 1 se almeno uno vale 1.
2. **De Morgan**, la regola da usare quando una negazione sta fuori da una parentesi: `b:(A + B)'` = `b:A'B'` e `b:(AB)'` = `b:A' + B'`. La negazione passa dentro e **scambia** + con ·.
3. **I teoremi che accorciano davvero**:
   - assorbimento: `b:X + XY` = `b:X`;
   - assorbimento del complemento: `b:X + X'Y` = `b:X + Y`;
   - combinazione (adiacenza): `b:XY + XY'` = `b:X`;
   - consenso: `b:XY + X'Z + YZ` = `b:XY + X'Z`. Vedi [Consenso](#/teoria/bool.alg/consenso).

## Come leggere la traccia nei primi 30 secondi {#leggere-traccia}

- Annota quante **variabili** compaiono e in che **ordine** (di solito a, b, c, d): l'ordine decide gli indici di Σm e ΠM.
- Individua le quattro richieste: **semplificazione con i teoremi**, **forma canonica**, **all-NAND**, **all-NOR**.
- Se il testo dice "usando i teoremi", la mappa di Karnaugh puoi usarla solo in brutta, per sapere dove arrivare.

## Struttura e punteggio all'esame {#struttura}

L'esercizio vale di solito **4–5 punti**. La correzione del sito pesa le parti così:

| Parte | Peso | Cosa ti chiedono |
|---|---|---|
| Semplificazione con assiomi e teoremi | 40% | Passaggi giustificati fino alla forma minima |
| Forma canonica SOP/POS | 20% | Σm e ΠM, o i termini scritti per esteso |
| All-NAND | 20% | Realizzazione con sole NAND, NOT compresi |
| All-NOR | 20% | Realizzazione con sole NOR, NOT compresi |

## Procedura passo-passo {#procedura}

### Parte 1 — Semplificazione algebrica senza errori {#passo-semplificazione}

1. **Togli le negazioni sulle parentesi con De Morgan**, dall'esterno verso l'interno, scrivendo ogni passaggio.
2. **Sviluppa i prodotti** con la distributiva, elimina `b:xx'` = 0 e i termini doppi (idempotenza).
3. Applica **combinazione**, **assorbimento** e **consenso** finché nessun termine o letterale si può togliere.
4. Scrivi a destra di ogni riga il teorema usato: è ciò che la rubrica controlla.

> **Trucco.** Prima di iniziare fai in brutta la mappa di Karnaugh dell'espressione di partenza: sai subito qual è la forma minima a cui devi arrivare con i teoremi.

### Parte 2 — Forme canoniche Σm e ΠM {#passo-canoniche}

- **Σm (mintermini)**: le combinazioni in cui f vale **1**. Nel mintermine la variabile vera corrisponde a 1, quella negata a 0: `b:a'bc` → 011 → m<sub>3</sub>.
- **ΠM (maxtermini)**: le combinazioni in cui f vale **0**, con la regola **opposta**: variabile vera = 0, negata = 1: `b:a + b' + c` → 010 → M<sub>2</sub>.
- Gli indici di Σm e di ΠM insieme danno esattamente 0 … 2<sup>n</sup> − 1, senza ripetizioni. Vedi [Canoniche](#/teoria/bool.forme/canoniche).

### Parte 3 — Conversione meccanica in all-NAND e all-NOR {#passo-universali}

**All-NAND** (parti dalla SOP minima P<sub>1</sub> + P<sub>2</sub> + …):

1. Doppia negazione: f = ((P<sub>1</sub> + P<sub>2</sub> + …)')'.
2. De Morgan sulla negazione interna: f = (P<sub>1</sub>' · P<sub>2</sub>' · …)', cioè un NAND che riceve i P<sub>i</sub>'.
3. Ogni P<sub>i</sub>' è il NAND dei letterali di P<sub>i</sub>; un termine di un solo letterale *x* entra nel NAND finale come *x*' (ma se il letterale è già negato, *x*'' = *x* e il filo arriva diretto).
4. Ogni variabile negata rimasta si realizza con `b:NAND(x,x)`. Vedi [All-NAND](#/teoria/bool.universali/nand).

**All-NOR** (parti dalla POS minima S<sub>1</sub> · S<sub>2</sub> · …): stessa procedura con i ruoli scambiati. f = (S<sub>1</sub>' + S<sub>2</sub>' + …)' è un NOR dei S<sub>i</sub>', ogni S<sub>i</sub>' è il NOR dei letterali di S<sub>i</sub> e ogni variabile negata è `b:NOR(x,x)`. Vedi [All-NOR](#/teoria/bool.universali/nor).

> **Attenzione:** un apice `'` rimasto nella forma finale è una porta NOT, che non è ammessa. Contalo come porta NAND (o NOR) a ingressi uniti.

## Esempio base guidato: Σm e all-NAND {#esempio-base}

Sia *g*(a, b) = `b:a + a'b`.

1. Semplificazione con l'assorbimento del complemento: `b:a + a'b` = `b:a + b`.
2. Tavola su (a, b): vale 0 solo in 00, quindi **Σm(1, 2, 3)** e **ΠM(0)**.
3. All-NAND di `b:a + b`: doppia negazione e De Morgan danno `b:(a'b')'`, cioè `b:NAND(NAND(a,a),NAND(b,b))` (3 porte).

## Esempio svolto livello esame {#esempio-svolto}

**Traccia**: semplificare `b:(a' + b)' + a'b' + bc + a'c`, scrivere Σm e ΠM e ricavare le forme minime **all-NAND** e **all-NOR**.

### 1. Semplificazione passo-passo

| Passo | Espressione | Teorema |
|---|---|---|
| 0 | `b:(a' + b)' + a'b' + bc + a'c` | partenza |
| 1 | `b:ab' + a'b' + bc + a'c` | De Morgan e involuzione: `b:(a' + b)'` = `b:a''b'` = `b:ab'` |
| 2 | `b:b' + bc + a'c` | combinazione: `b:ab' + a'b'` = `b:b'` |
| 3 | `b:b' + c + a'c` | assorbimento del complemento: `b:b' + bc` = `b:b' + c` |
| 4 | `b:b' + c` | assorbimento: `b:c + a'c` = `b:c` |

Risultato: `b:b' + c`, con 2 letterali. È una SOP minima e insieme una POS minima (un solo termine somma).

### 2. Forme canoniche

- `b:b'` vale 1 nelle righe con b = 0: 000 (0), 001 (1), 100 (4), 101 (5).
- `b:c` vale 1 nelle righe con c = 1: 001 (1), 011 (3), 101 (5), 111 (7).
- Quindi **f = Σm(0, 1, 3, 4, 5, 7)** e **f = ΠM(2, 6)**: in 010 e 110 si ha b = 1 e c = 0.

### 3. Forme all-NAND e all-NOR

- **All-NAND** dalla SOP `b:b' + c`: f = `b:(b c')'` = `b:NAND(b,NAND(c,c))`, con **2 porte** (il termine `b:b'` entra nel NAND finale come b, senza inversione).
- **All-NOR** dalla POS `b:(b' + c)`: f = `b:((b' + c)')'`. La somma interna è `b:NOR(NOR(b,b),c)` e la negazione esterna è un NOR a ingressi uniti: `b:NOR(NOR(NOR(b,b),c),NOR(NOR(b,b),c))`, con **3 porte** distinte.

## Prova tu {#prova-tu}

```prova
Semplifica con i teoremi `b:a'b'c + a'bc + ab'c` fino alla SOP minima, indicando il teorema di ogni passaggio.
---
| Passo | Espressione | Teorema |
|---|---|---|
| 1 | `b:a'c + ab'c` | combinazione: `b:a'b'c + a'bc` = `b:a'c` |
| 2 | `b:c(a' + ab')` | distributiva (raccolgo c) |
| 3 | `b:c(a' + b')` | assorbimento del complemento: `b:a' + ab'` = `b:a' + b'` |
| 4 | `b:a'c + b'c` | distributiva |

SOP minima: **`b:a'c + b'c`** (2 termini, 4 letterali).
```

```prova
Scrivi Σm e ΠM di *g*(a, b, c) = `b:a + b'c` (ordine a, b, c).
---
- `b:a` vale 1 nelle righe 4, 5, 6, 7; `b:b'c` nelle righe 001 (1) e 101 (5).
- **Σm(1, 4, 5, 6, 7)**; gli indici rimasti danno **ΠM(0, 2, 3)**.
- Controllo: 5 mintermini + 3 maxtermini = 8 = 2<sup>3</sup>.
```

```prova
Realizza *h* = `b:ab + c'` con sole NAND e con sole NOR, usando il minimo numero di porte.
---
- **All-NAND** dalla SOP `b:ab + c'`: h = `b:((ab)' c)'` = **`b:NAND(NAND(a,b),c)`**, solo 2 porte (`b:c'` negato due volte torna c).
- **All-NOR** dalla POS minima `b:(a + c')(b + c')`: h = `b:((a + c')' + (b + c')')'` = **`b:NOR(NOR(a,NOR(c,c)),NOR(b,NOR(c,c)))`**, 4 porte (una è il NOT di c, condiviso).
```

## Errori tipici {#errori-tipici}

Penalità: stime del progetto (non ufficiali), in percentuale dei punti dell'esercizio.

- **Teorema applicato in modo scorretto, ad esempio De Morgan** (−10%): `b:(a + b)'` vale `b:a'b'`, non `b:a' + b'`.
- **Risultato non equivalente** (−20%): spesso per un fattore perso nel raccoglimento. Prova due o tre combinazioni nell'espressione iniziale e in quella finale.
- **Non semplificato fino alla forma minima** (−10%) e **uso della K-map quando sono richiesti i teoremi** (−15%).
- **Confusione SOP/POS nella forma canonica** (−15%) e **mintermine o maxtermine mancante o in più** (−5%).
- **Porte non ammesse, AND/OR/NOT residui** (−10%) e **NOT non realizzato con NAND o NOR** (−5%).
- **Forma universale non minima** (−5%): partire da una SOP o POS non minima aggiunge porte.

## Checklist prima di consegnare {#checklist}

- Ogni riga della semplificazione ha il suo teorema scritto a lato?
- Il numero di mintermini più quello dei maxtermini fa 2<sup>n</sup>, senza indici ripetuti?
- Nella forma all-NAND compaiono solo NAND (e nella all-NOR solo NOR), NOT compresi?
- Hai valutato almeno due combinazioni di ingresso sull'espressione iniziale e su quelle finali?
