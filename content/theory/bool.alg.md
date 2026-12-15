# Algebra di Boole: assiomi e teoremi

> Fonti: Slide del corso (Lez. 8–9); appelli recenti, tipologia E6 (e passaggi algebrici in E4).

> **In breve.** Negli esercizi E6 si chiede di semplificare un'espressione **usando assiomi e teoremi**, non la mappa di Karnaugh: ogni passaggio deve avere un teorema che lo giustifica, e l'ultimo deve essere la forma minima. Servono quindi pochi teoremi imparati bene (assorbimento, combinazione, De Morgan, consenso) e un metodo ordinato. Ogni identità ha una forma **duale**, ottenuta scambiando AND con OR e 0 con 1: conoscerne una significa conoscere anche l'altra.

## Assiomi e teoremi {#teoremi}

Nella tabella `x`, `y`, `z` sono variabili o sotto-espressioni qualsiasi. Il prodotto `xy` indica AND, la somma `x+y` indica OR, l'apice `'` indica il complemento.

| Nome | Forma | Forma duale |
|---|---|---|
| Elemento neutro | `b:x + 0` = `b:x` | `b:x*1` = `b:x` |
| Elemento assorbente | `b:x + 1` = `b:1` | `b:x*0` = `b:0` |
| Idempotenza | `b:x + x` = `b:x` | `b:x*x` = `b:x` |
| Complemento | `b:x + x'` = `b:1` | `b:x*x'` = `b:0` |
| Involuzione | `b:x''` = `b:x` | (autoduale) |
| Commutativa | `b:x + y` = `b:y + x` | `b:x*y` = `b:y*x` |
| Associativa | `b:(x + y) + z` = `b:x + (y + z)` | `b:(xy)z` = `b:x(yz)` |
| Distributiva | `b:x(y + z)` = `b:xy + xz` | `b:x + yz` = `b:(x + y)(x + z)` |
| Assorbimento | `b:x + xy` = `b:x` | `b:x(x + y)` = `b:x` |
| Assorbimento del complemento | `b:x + x'y` = `b:x + y` | `b:x(x' + y)` = `b:xy` |
| Combinazione (adiacenza) | `b:xy + xy'` = `b:x` | `b:(x + y)(x + y')` = `b:x` |
| De Morgan | `b:(x + y)'` = `b:x'y'` | `b:(xy)'` = `b:x' + y'` |
| Consenso | `b:xy + x'z + yz` = `b:xy + x'z` | `b:(x + y)(x' + z)(y + z)` = `b:(x + y)(x' + z)` |

Nota sull'uso: la distributiva "classica" (AND su OR) è familiare, quella duale (OR su AND) invece serve spesso per **raccogliere** un fattore comune a rovescio: `b:b + aa'` è un caso particolare di `b:x + yz` e vale `b:(b + a)(b + a')`; letta al contrario, la stessa identità trasforma un prodotto di somme in una somma.

## Dualità e complemento {#dualita}

**Principio di dualità.** Se un'identità è vera, resta vera quella ottenuta scambiando `+` con `·` e `0` con `1` (le variabili e i complementi restano così). Per questo la tabella ha due colonne e in un esame basta ricordare una sola forma.

**Complemento di un'espressione (De Morgan generalizzato).** Per complementare un'espressione intera:

1. complementa ogni variabile (`x` diventa `x'`, `x'` diventa `x`);
2. scambia ogni AND con OR e viceversa, mantenendo l'ordine di precedenza (aggiungi le parentesi dove servono);
3. scambia le costanti 0 e 1.

Attenzione: **il complemento non è la dualità**. Il duale non complementa i letterali; il complemento sì. Il complemento di una SOP è una POS dei letterali complementati, e viceversa.

## Consenso {#consenso}

Il **termine di consenso** di `b:xy` e `b:x'z` è `b:yz`: si ottiene dai due termini che contengono una variabile in forma opposta (`x` e `x'`), togliendo quella variabile e unendo i letterali rimasti. Il consenso è **ridondante**: si può eliminare (teorema) oppure aggiungere. Aggiungerlo è utile quando serve per far scomparire altri termini con assorbimento.

Si usa in due modi:

1. **Eliminazione**: se in una SOP compaiono `xy`, `x'z` e `yz`, cancella `yz`.
2. **Introduzione mirata**: aggiungi il consenso di due termini solo se, dopo, un altro termine viene assorbito e la somma complessiva diminuisce.

Nella forma duale (POS) il consenso di `b:(x + y)` e `b:(x' + z)` è `b:(y + z)`.

### Esempio con il consenso {#esempio-consenso}

Da `b:ab + a'c + bc`: i primi due termini hanno `a` e `a'`, il loro consenso è `b:bc`, che è già presente. Per il teorema del consenso si elimina e resta `b:ab + a'c`.

## Procedura di semplificazione {#semplificazione}

1. **Riscrivi** l'espressione eliminando operatori derivati (XOR, NAND, NOR) con la loro definizione, se non servono.
2. **Porta i complementi sulle variabili** con De Morgan (nessun apice su una parentesi).
3. **Cerca semplificazioni "gratis"**: `x + x'`, `x*x'`, idempotenze, costanti.
4. **Moltiplica** (distributiva) solo se necessario, per arrivare a una SOP. Se invece l'esercizio chiede una POS, usa la distributiva duale.
5. **Assorbimento, combinazione e consenso**: sono i teoremi che riducono davvero i termini.
6. **Controlla** di essere arrivato alla forma minima: nessun letterale può essere tolto e nessun termine eliminato. Per sicurezza, confronta mentalmente con la mappa (ma in esame la mappa non vale come giustificazione).
7. **Scrivi accanto a ogni riga il teorema usato**: è ciò che il correttore cerca.

### Esempio svolto {#esempio-semplificazione}

Semplificare `b:(a + b)(a' + b)(b + c) + a'c` fino alla forma minima.

| Passo | Espressione | Teorema |
|---|---|---|
| 0 | `b:(a + b)(a' + b)(b + c) + a'c` | partenza |
| 1 | `b:(b + aa')(b + c) + a'c` | distributiva duale (`x + yz = (x+y)(x+z)` letta al contrario) con commutativa |
| 2 | `b:(b + 0)(b + c) + a'c` | complemento: `aa' = 0` |
| 3 | `b:b(b + c) + a'c` | elemento neutro: `b + 0 = b` |
| 4 | `b:b + a'c` | assorbimento duale: `x(x + y) = x` |

Risultato: `b:b + a'c`, con 2 termini e 3 letterali, che è la SOP minima.

### Esempio svolto con De Morgan {#esempio-demorgan}

Portare `b:((a + b')c')'` in SOP.

| Passo | Espressione | Teorema |
|---|---|---|
| 0 | `b:((a + b')c')'` | partenza |
| 1 | `b:(a + b')' + c` | De Morgan sul prodotto, poi involuzione `c'' = c` |
| 2 | `b:a'b + c` | De Morgan sulla somma, poi involuzione `b'' = b` |

Un errore tipico è fermarsi a `b:(a + b')' + c'`, dimenticando di complementare la variabile `c'`: il complemento di `c'` è `c`.

## Prova tu {#prova-tu}

```prova
Semplifica `b:ab + ab' + a'b` indicando i teoremi.
---
1. `b:ab + ab'` = `b:a` (combinazione), quindi l'espressione diventa `b:a + a'b`.
2. `b:a + a'b` = **`b:a + b`** (assorbimento del complemento).
```

```prova
Scrivi il **duale** e il **complemento** di `b:a + b'c`.
---
- Duale (scambio + e ·, letterali invariati): **`b:a(b' + c)`**.
- Complemento (De Morgan, letterali complementati): **`b:a'(b + c')`**.
- Il duale non è il complemento: per a = 1, b = 0, c = 0 il duale vale 1 e il complemento vale 0.
```

```prova
Semplifica `b:a'b + bc + ac` fino alla forma minima.
---
- `b:a'b` e `b:ac` contengono a e `b:a'`: il loro consenso è `b:bc`.
- Per il teorema del consenso `b:bc` è ridondante: **`b:a'b + ac`** (2 termini, 4 letterali).
```

## Errori tipici {#errori-tipici}

- **Teorema applicato in modo scorretto (es. De Morgan)** (E6, stima −10% per occorrenza; E4 "Teorema applicato male", stima −10%): scrivere `b:(a + b)'` uguale a `b:a' + b'` è falso, perché De Morgan scambia anche l'operatore (il risultato giusto è `b:a'b'`). Controlla ogni passaggio provando due o tre valori delle variabili.
- **Risultato non equivalente** (E6, stima −20%): dopo ogni passo riscrivi l'espressione senza saltare termini; spesso si perde un fattore nel raccoglimento.
- **Non semplificato fino alla forma minima** (E6, stima −10%): fermarsi dopo un solo assorbimento. Dopo ogni passo riguarda se si possono applicare combinazione o consenso.
- **Uso della K-map quando sono richiesti i teoremi** (E6, stima −15%): se il testo dice "usando i teoremi", ogni riga deve essere una trasformazione algebrica. Vedi comunque la [mappa di Karnaugh](#/teoria/min.kmap/mappe) per verificare il risultato.
- **Passaggi saltati senza giustificazione** (E4, stima −5%): scrivi il teorema a lato di ogni riga.
- Confondere **dualità e complemento**: la dualità non complementa i letterali.
