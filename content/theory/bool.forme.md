# Forme normali e canoniche

> Fonti: Slide del corso (Lez. 8 e 10); appelli recenti, tipologie E6 (forma canonica SOP/POS) ed E4 (espressione dal circuito).

> **In breve.** Una funzione si scrive in **forma normale** quando è una somma di prodotti (SOP) o un prodotto di somme (POS). Si dice **canonica** quando ogni termine contiene tutte le variabili: i prodotti sono i **mintermini**, le somme i **maxtermini**. La forma canonica è unica e si legge direttamente dalla tavola di verità: la SOP canonica elenca gli 1, la POS canonica elenca gli 0. In esame la lista `Σm(...)` o `ΠM(...)` va sempre accompagnata dall'ordine delle variabili.

## Forme normali SOP e POS {#forme-normali}

- **SOP** (somma di prodotti): OR di termini prodotto, ciascuno AND di letterali. Esempio: `b:a'b + ac' + bc`.
- **POS** (prodotto di somme): AND di termini somma, ciascuno OR di letterali. Esempio: `b:(a + b')(a' + c)`.
- Un **letterale** è una variabile o il suo complemento. Un termine con un solo letterale è sia prodotto sia somma.
- Non sono forme normali: `b:(ab + c)(a' + d)` (tre livelli) e `b:(ab)'` (negazione su un prodotto); vanno prima trasformate con De Morgan e distributiva (vedi [teoremi](#/teoria/bool.alg/teoremi)).

Per passare da SOP a POS (o viceversa) senza passare dalla tavola si usa la distributiva; di solito è più rapido costruire la tavola e leggere la forma richiesta.

Per il **costo** si contano i termini e, a parità di termini, i letterali (è anche l'ordine usato dal sito).

## Forme canoniche {#canoniche}

Con variabili ordinate (es. `a` più significativa, poi `b`, `c`), la combinazione di ingresso con indice `i` in binario individua:

- il **mintermine** `m_i`: prodotto di tutte le variabili, non complementata se il bit vale 1, complementata se vale 0 (vale 1 solo in quella riga);
- il **maxtermine** `M_i`: somma di tutte le variabili, non complementata se il bit vale 0, complementata se vale 1 (vale 0 solo in quella riga). Cioè `M_i` è il complemento di `m_i`.

| i | abc | mintermine | maxtermine |
|---|---|---|---|
| 0 | 000 | `b:a'b'c'` | `b:a + b + c` |
| 1 | 001 | `b:a'b'c` | `b:a + b + c'` |
| 2 | 010 | `b:a'bc'` | `b:a + b' + c` |
| 3 | 011 | `b:a'bc` | `b:a + b' + c'` |
| 4 | 100 | `b:ab'c'` | `b:a' + b + c` |
| 5 | 101 | `b:ab'c` | `b:a' + b + c'` |
| 6 | 110 | `b:abc'` | `b:a' + b' + c` |
| 7 | 111 | `b:abc` | `b:a' + b' + c'` |

**Notazione.**

- `Σm(1,2,5)` = somma dei mintermini di indice 1, 2, 5 (SOP canonica: sono le righe in cui la funzione vale 1).
- `ΠM(0,3,4)` = prodotto dei maxtermini (POS canonica: sono le righe in cui la funzione vale 0).
- Le due liste sono **complementari** rispetto a `0..2`<sup>n</sup>`−1`: gli indici che non sono in `Σm` sono quelli di `ΠM`. Con i don't care si scrive `Σm(...) + d(...)`.

### Da tavola di verità a forma canonica

1. Numera le righe da 0 con le variabili nell'ordine richiesto (la prima variabile è il bit più significativo).
2. Raccogli gli indici delle righe con uscita 1: sono i mintermini.
3. Raccogli gli indici delle righe con uscita 0: sono i maxtermini.
4. Scrivi ciascun termine con le regole sopra e uniscili con `+` (SOP) o con il prodotto (POS).

### Da espressione a forma canonica

1. Porta l'espressione in SOP (o POS) con i teoremi.
2. Per ogni termine prodotto che non contiene una variabile `x`, moltiplicalo per `b:x + x'` (che vale 1) e sviluppa; per la POS, aggiungi `b:xx'` (che vale 0) al termine somma e sviluppa con la distributiva duale.
3. Elimina i termini ripetuti (idempotenza).
4. Se serve l'altra forma, ricava gli indici mancanti da `0..2`<sup>n</sup>`−1`.

## Esempi svolti {#esempio-canoniche}

### Da espressione: `b:a'b + c` su a, b, c {#esempio-espressione}

1. `b:a'b` manca di `c`: `b:a'b(c + c')` dà `b:a'bc + a'bc'`, mintermini 3 e 2.
2. `c` manca di `a` e `b`: `b:c(a + a')(b + b')` dà `b:abc + ab'c + a'bc + a'b'c`, mintermini 7, 5, 3, 1.
3. Unendo ed eliminando il doppione `a'bc` (idempotenza): `Σm(1,2,3,5,7)`, cioè `b:a'b'c + a'bc' + a'bc + ab'c + abc`.
4. Gli indici restanti sono 0, 4, 6: `ΠM(0,4,6)`, cioè `b:(a + b + c)(a' + b + c)(a' + b' + c)`.

### Da tavola di verità {#esempio-tavola}

| a | b | c | f |
|---|---|---|---|
| 0 | 0 | 0 | 1 |
| 0 | 0 | 1 | 0 |
| 0 | 1 | 0 | 0 |
| 0 | 1 | 1 | 1 |
| 1 | 0 | 0 | 1 |
| 1 | 0 | 1 | 1 |
| 1 | 1 | 0 | 0 |
| 1 | 1 | 1 | 0 |

Righe con `f = 1`: 0, 3, 4, 5, quindi `Σm(0,3,4,5)`, cioè `b:a'b'c' + a'bc + ab'c' + ab'c`.
Righe con `f = 0`: 1, 2, 6, 7, quindi `ΠM(1,2,6,7)`, cioè `b:(a + b + c')(a + b' + c)(a' + b' + c)(a' + b' + c')`.

## Prova tu {#prova-tu}

```prova
Scrivi Σm e ΠM di `b:a'b' + bc'` (variabili a, b, c).
---
- `b:a'b'` vale 1 nelle righe 000 e 001 (0 e 1); `b:bc'` nelle righe 010 e 110 (2 e 6).
- **Σm(0,1,2,6)**; gli indici rimasti danno **ΠM(3,4,5,7)**.
```

```prova
Su a, b, c scrivi il mintermine m<sub>6</sub> e il maxtermine M<sub>5</sub>.
---
- 6 = 110: nel mintermine 1 → variabile vera, 0 → negata: **`b:abc'`**.
- 5 = 101: nel maxtermine la regola è opposta: **`b:a' + b + c'`** (vale 0 solo nella riga 101).
```

```prova
Una funzione di a, b, c vale Σm(1,3,5,6). Scrivi la POS canonica.
---
Gli zeri sono le righe 0, 2, 4, 7: **ΠM(0,2,4,7)**, cioè `b:(a + b + c)(a + b' + c)(a' + b + c)(a' + b' + c')`.
```

## Errori tipici {#errori-tipici}

- **Mintermine/maxtermine mancante o in più** (E6, stima −5% per occorrenza): dopo l'espansione conta i termini; devono essere esattamente tanti quanti gli indici elencati, senza doppioni. Nell'esempio sono 5 mintermini e 3 maxtermini, in totale 8.
- **Confusione SOP/POS** (E6, stima −15%): nei maxtermini la variabile **non** è complementata quando il bit vale 0 (all'opposto dei mintermini). Verifica sempre che un maxtermine valga 0 nella sua riga.
- Scambiare l'ordine delle variabili: se l'ordine è `a, b, c` l'indice 1 è `a'b'c`, non `ab'c'`.
- Scrivere `Σm` con gli indici degli zeri (o `ΠM` con quelli degli uni).
- Dimenticare i **don't care**: non appartengono né ai mintermini né ai maxtermini (vedi [don't care](#/teoria/min.kmap/dont-care)).
