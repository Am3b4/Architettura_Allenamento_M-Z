# Latch e flip-flop

> Fonti: Slide del corso (Lez. 16); appelli recenti, tipologie E1 (sintesi sequenziale, tabella di eccitazione) ed E3 (analisi sequenziale, equazioni caratteristiche, stato di reset).

> **In breve.** I flip-flop (FF) sono gli elementi di memoria delle reti sequenziali. Per lo scritto servono tre cose: (1) le **equazioni caratteristiche** dei quattro tipi D, T, JK, SR, che si usano nell'analisi per calcolare lo stato futuro; (2) le **tabelle di eccitazione**, che si usano nella sintesi per sapere quali valori mettere sugli ingressi del FF per ottenere una certa transizione, con i don't care da sfruttare in minimizzazione; (3) la lettura dello **stato di reset** dalla scritta "FF con reset" / "FF con set". Il latch SR a porte NOR è la cellula di base da cui nascono tutti gli altri.

## Latch SR {#latch}

Un **latch SR** è formato da due porte NOR collegate in retroazione: l'uscita di ciascuna è un ingresso dell'altra. Gli ingressi sono `S` (set) ed `R` (reset), le uscite `Q` e `Q'`.

- `Q = ` `b:NOR(R,Q')` e `Q' = ` `b:NOR(S,Q)`.
- **S = 0, R = 0**: il latch **mantiene** il valore memorizzato (la retroazione richiude l'anello).
- **S = 1, R = 0**: `Q` va a 1 (set).
- **S = 0, R = 1**: `Q` va a 0 (reset).
- **S = 1, R = 1**: **combinazione vietata**. Entrambe le uscite vanno a 0, quindi `Q'` non è più il complemento di `Q`; se poi si torna a `S = R = 0` l'esito dipende da quale porta è più veloce ed è imprevedibile.

Il latch è **trasparente**: finché è abilitato, l'uscita segue gli ingressi in qualsiasi istante. È questo che lo distingue dal flip-flop.

## Latch, flip-flop e fronte di clock {#flip-flop}

- Un **latch con enable** cambia stato per tutto il tempo in cui il segnale di abilitazione è al livello attivo (sensibile al **livello**).
- Un **flip-flop** campiona gli ingressi **solo in un istante**, il **fronte** del clock (salita o discesa a seconda del componente) e li mantiene per tutto il resto del periodo (sensibile al **fronte**). Negli esercizi si assume sempre che tutti i FF condividano lo stesso clock e che lo stato futuro `Q⁺` si calcoli dagli ingressi presenti **subito prima** del fronte.
- Conseguenza: in una rete sequenziale la retroazione (l'uscita di un FF che rientra negli ingressi di altri FF o dello stesso) è sicura, perché lo stato cambia una sola volta per ciclo.

## Tabelle ed equazioni caratteristiche {#caratteristiche}

La **tabella caratteristica** dice qual è lo stato futuro `Q⁺` dati gli ingressi del FF e lo stato presente `Q`. Serve nell'**analisi**: dai valori che le equazioni di eccitazione assumono su ogni riga si ricava `Q⁺`.

**FF D**: `Q⁺ = D`. Memorizza il valore dell'ingresso.

| D | Q | Q+ |
|---|---|---|
| 0 | 0 | 0 |
| 0 | 1 | 0 |
| 1 | 0 | 1 |
| 1 | 1 | 1 |

**FF T**: `Q⁺ = ` `b:T^Q` (con T = 1 il FF **commuta**, con T = 0 mantiene). Equazione: `Q⁺ = ` `b:TQ' + T'Q`.

| T | Q | Q+ |
|---|---|---|
| 0 | 0 | 0 |
| 0 | 1 | 1 |
| 1 | 0 | 1 |
| 1 | 1 | 0 |

**FF JK**: `J` mette a 1, `K` mette a 0, `J = K = 1` commuta. Equazione: `Q⁺ = ` `b:JQ' + K'Q`.

| J | K | Q | Q+ |
|---|---|---|---|
| 0 | 0 | 0 | 0 |
| 0 | 0 | 1 | 1 |
| 0 | 1 | 0 | 0 |
| 0 | 1 | 1 | 0 |
| 1 | 0 | 0 | 1 |
| 1 | 0 | 1 | 1 |
| 1 | 1 | 0 | 1 |
| 1 | 1 | 1 | 0 |

**FF SR**: come il latch, ma con il clock. Equazione: `Q⁺ = ` `b:S + R'Q`, valida **solo se `SR = 0`**. La riga `S = R = 1` è vietata (nella tabella: `-`).

| S | R | Q | Q+ |
|---|---|---|---|
| 0 | 0 | 0 | 0 |
| 0 | 0 | 1 | 1 |
| 0 | 1 | 0 | 0 |
| 0 | 1 | 1 | 0 |
| 1 | 0 | 0 | 1 |
| 1 | 0 | 1 | 1 |
| 1 | 1 | 0 | - |
| 1 | 1 | 1 | - |

Nell'analisi di una rete con FF SR, se una riga della tabella degli stati produce `S = R = 1` si segna lo stato futuro come non definito (e la riga si tratta come don't care nella minimizzazione): vedi [analisi sequenziale](#/teoria/seq/analisi).

## Tabelle di eccitazione {#eccitazione}

La **tabella di eccitazione** è la tabella caratteristica "letta al contrario": per ciascuna delle quattro transizioni `Q → Q⁺` (0→0, 0→1, 1→0, 1→1) elenca i valori degli ingressi che la producono. Serve nella **sintesi**: dalla tabella degli stati futuri si ricava, riga per riga, che cosa devono valere gli ingressi di ogni FF, e poi si minimizzano le equazioni ([sintesi sequenziale](#/teoria/seq/sintesi)). Il simbolo `-` è un **don't care** e va sfruttato nelle mappe.

**D**: `D = Q⁺`.

| Q | Q+ | D |
|---|----|---|
| 0 | 0 | 0 |
| 0 | 1 | 1 |
| 1 | 0 | 0 |
| 1 | 1 | 1 |

**T**: `T = Q ⊕ Q⁺`.

| Q | Q+ | T |
|---|----|---|
| 0 | 0 | 0 |
| 0 | 1 | 1 |
| 1 | 0 | 1 |
| 1 | 1 | 0 |

**JK**.

| Q | Q+ | J | K |
|---|----|---|---|
| 0 | 0 | 0 | - |
| 0 | 1 | 1 | - |
| 1 | 0 | - | 1 |
| 1 | 1 | - | 0 |

**SR**.

| Q | Q+ | S | R |
|---|----|---|---|
| 0 | 0 | 0 | - |
| 0 | 1 | 1 | 0 |
| 1 | 0 | 0 | 1 |
| 1 | 1 | - | 0 |

Come ricordarle: per JK, se il FF parte da 0 conta solo `J` (K è libero), se parte da 1 conta solo `K` (J è libero). Per SR la transizione 0→1 vuole `S = 1, R = 0` e la 1→0 vuole `S = 0, R = 1`; nelle due transizioni "ferme" un ingresso è libero, ma **mai** si sceglie `S = R = 1`.

## Conversione tra tipi di FF {#conversione}

Per realizzare un FF di un tipo con un altro, si pone come "ingresso" il comportamento desiderato (D, T, …) e si ricavano gli ingressi del FF disponibile con la sua tabella di eccitazione. Risultati utili (verificati sulle tabelle sopra):

| Voglio | Ho | Collegamento |
|---|---|---|
| T | D | `D = ` `b:T^Q` (una XOR tra T e Q) |
| T | JK | `J = K = T` |
| D | JK | `J = D`, `K = ` `b:D'` |
| D | SR | `S = D`, `R = ` `b:D'` |
| JK | T | `T = ` `b:JQ' + KQ` |

Esempi di schema: un FF T ottenuto da un FF D con una XOR, e uno ottenuto da un JK con gli ingressi uniti.

```netlist
{"inputs":["t"],"outputs":["q"],"components":[{"kind":"gate","id":"x1","type":"xor","inputs":["t","q"],"output":"d"},{"kind":"ff","id":"ff1","type":"D","inputs":{"D":"d"},"q":"q"}]}
```

```netlist
{"inputs":["t"],"outputs":["q"],"components":[{"kind":"ff","id":"ff1","type":"JK","inputs":{"J":"t","K":"t"},"q":"q","qn":"qn"}]}
```

## Set e reset asincroni, stato iniziale {#set-reset}

Oltre agli ingressi sincroni, molti FF hanno ingressi **asincroni** di *set* (porta Q a 1) e *reset* (porta Q a 0): agiscono **subito**, senza aspettare il fronte di clock, e hanno priorità sugli altri ingressi. Si usano per portare la rete in uno **stato iniziale noto**.

Convenzione degli esami: il testo dice quali FF sono "con reset" e quali "con set".

- FF **con reset**: all'avvio vale **0**.
- FF **con set**: all'avvio vale **1**.
- Lo **stato di reset** della rete è la stringa dei valori iniziali dei FF, scritta nello stesso ordine usato per il codice dello stato (il FF più significativo per primo).

Esempio di lettura: tre FF `A, B, C` (A il più significativo), con A "con reset", B e C "con set": lo stato iniziale è `A B C = 0 1 1`. Questa informazione serve per rispondere a domande come "qual è la sequenza di ingresso più breve che porta dallo stato di reset a un dato stato", che si risolvono con un cammino minimo sul diagramma degli stati (vedi [analisi sequenziale](#/teoria/seq/analisi)).

### Esempio svolto: eccitazioni JK per una sequenza di transizioni {#esempio-jk}

Un FF JK deve percorrere la sequenza di stati `Q`: 0, 1, 1, 0, 1, 0, 0 (sei transizioni consecutive, una per fronte di clock). Si chiede di determinare `J` e `K` a ogni passo.

1. Si scrivono le transizioni `Q → Q⁺` in ordine: 0→1, 1→1, 1→0, 0→1, 1→0, 0→0.
2. Per ciascuna si legge la riga della tabella di eccitazione JK:

| Passo | Q | Q+ | J | K |
|---|---|---|---|---|
| 1 | 0 | 1 | 1 | - |
| 2 | 1 | 1 | - | 0 |
| 3 | 1 | 0 | - | 1 |
| 4 | 0 | 1 | 1 | - |
| 5 | 1 | 0 | - | 1 |
| 6 | 0 | 0 | 0 | - |

3. Controllo con l'equazione caratteristica `b:JQ' + K'Q`: al passo 2 (`Q = 1`, `K = 0`) si ottiene `Q⁺ = J·0 + 1·1 = 1` qualunque sia `J`, quindi il don't care su `J` è corretto. Al passo 6 (`Q = 0`, `J = 0`) si ottiene `Q⁺ = 0`, qualunque sia `K`.
4. Se la stessa sequenza fosse da realizzare con un FF SR, i passi 3 e 5 (1→0) darebbero `S = 0, R = 1`, i passi 1 e 4 (0→1) darebbero `S = 1, R = 0`, il passo 2 `S = -, R = 0` e il passo 6 `S = 0, R = -`.

## Prova tu {#prova-tu}

```prova
Un FF JK parte da Q = 0 e riceve, a ogni clock, le coppie (J, K) = 10, 11, 00, 01, 11. Scrivi i valori di Q dopo ciascun clock.
---
- 10 → porta a 1: **1**; 11 → commuta: **0**; 00 → mantiene: **0**; 01 → azzera: **0**; 11 → commuta: **1**.
- Sequenza: **1, 0, 0, 0, 1**.
```

```prova
Quali valori servono sui pin di un FF **T** e di un FF **JK** per le transizioni 0 → 1, 1 → 1 e 1 → 0?
---
| Transizione | T | J K |
|---|---|---|
| 0 → 1 | 1 | 1 – |
| 1 → 1 | 0 | – 0 |
| 1 → 0 | 1 | – 1 |
```

```prova
Hai un FF **D** e vuoi che si comporti come un JK. Che cosa colleghi all'ingresso D?
---
Basta calcolare con le porte l'equazione caratteristica del JK: **D = `b:JQ' + K'Q`**.
```

## Errori tipici {#errori-tipici}

- **Tabella di eccitazione del FF sbagliata (es. JK/SR)** (circa −0,5 punti su 7 in E1): scambiare le colonne, o mettere il don't care nella colonna sbagliata (JK: per 0→x il don't care è su `K`, per 1→x su `J`).
- **Combinazione vietata SR = 11 usata** (circa −0,5 in E1): quando si sceglie un valore per un don't care di un FF SR non si può mai arrivare a `S = R = 1`.
- **FF diverso da quello richiesto** (circa −1 in E1): usare D dove il testo chiede JK o SR; il tipo è un vincolo, spesso per un solo FF ("usare un FF SR per il bit più significativo").
- **Equazione caratteristica del FF errata (JK/T/SR)** (circa −15% in E3): dimenticare il termine `K'Q` del JK, o l'XOR del T, o la condizione `SR = 0`.
- **Stato iniziale dopo reset/set sbagliato** (circa −10% in E3): confondere "con set" (1) e "con reset" (0), o scrivere i bit in ordine inverso rispetto al codice di stato.
