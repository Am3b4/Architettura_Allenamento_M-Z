# Guida E6-bis — Complemento a 2 e operazioni binarie (da zero)

> Fonti: guida completa da zero per la tipologia E6-bis (appelli 2025–2026); teoria di riferimento: [Basi binarie](#/teoria/num.basi/conversioni), [Interi con segno: Ca2](#/teoria/num.interi/ca2) e [Somma e overflow](#/teoria/num.interi/overflow).

Questa guida ti insegna a risolvere l'esercizio **E6-bis** partendo completamente da zero: come rappresentare numeri positivi e negativi su `n` bit in **complemento a 2 (Ca2)**, come sommare e sottrarre bit a bit e come riconoscere senza dubbi quando c'è **overflow**. *(Le conversioni binarie viste qui ti servono anche per E5 e per leggere le tavole di verità in E2, E3, E4, E6.)*

## Partiamo da zero: cosa ti serve sapere {#da-zero}

1. **Contare in binario puro (base 2)**: ogni posizione da destra a sinistra vale una potenza di 2 (`1, 2, 4, 8, 16, 32, …`). Ad esempio `010101` = `16 + 4 + 1 = 21`. Vedi [Conversioni](#/teoria/num.basi/conversioni).
2. **L'idea del Complemento a 2**: per rappresentare anche i numeri **negativi** su `n` bit, il bit più a sinistra (MSB, Most Significant Bit) diventa il **bit di segno** con peso **negativo** `−2^(n−1)`:
   - Se `MSB = 0`, il numero è **≥ 0**.
   - Se `MSB = 1`, il numero è **< 0**.
   - Esempio su 4 bit (`−8, +4, +2, +1`): `1101` vale `−8 + 4 + 0 + 1 = −3`.
3. **Fare l'opposto (`−X`)**: con il Ca2 non basta cambiare il primo bit! Devi **invertire tutti i bit (`0↔1`) e aggiungere `1`** (oppure: partendo da destra copia tutti gli zeri fino al primo `1` incluso, e inverti tutto ciò che sta a sinistra). Vedi [Opposto](#/teoria/num.interi/opposto).

## Come leggere la traccia nei primi 30 secondi {#leggere-traccia}

- **Quanti bit (`n`) sono fissati?** Tutto si fa esattamente su `n` bit (es. 5, 6 o 8 bit). Se una somma genera un bit in più a sinistra (`c_out`), quel bit extra esce dal registro e **si scarta**.
- **Chiede rappresentabilità / intervallo?** Controlla subito se `X` rientra in `[−2^(n−1), +2^(n−1) − 1]`.
- **Chiede sottrazione `A − B`?** Trasformala subito in somma `A + (−B)`.

## Struttura e punteggio all'esame {#struttura}

1. **Rappresentazione in Ca2 su `n` bit** (e segnalazione di eventuale fuori intervallo): ~35%.
2. **Operazioni in colonna (`A + B`, `A − B`, o estensione del segno)**: ~40%.
3. **Analisi dell'overflow**: ~25%.

## Procedura passo-passo {#procedura}

### Passo 1 — Verifica l'intervallo su `n` bit {#passo-intervallo}

Con `n` bit in Ca2 l'intervallo rappresentabile è **`−2^(n−1)  ≤  X  ≤  2^(n−1) − 1`**:

- `4 bit`: `[−8, +7]` · `5 bit`: `[−16, +15]` · `6 bit`: `[−32, +31]` · `8 bit`: `[−128, +127]`.

Se `X` è fuori intervallo (es. `+16` su 5 bit, perché il massimo è `+15`), non si può rappresentare su `n` bit: servirebbero almeno `n + 1` bit!

### Passo 2 — Scrivi i numeri in Ca2 su `n` bit {#passo-conversione}

- **Se `X ≥ 0`**: converti `X` in binario e aggiungi `0` a sinistra fino a raggiungere `n` cifre.
- **Se `X < 0`**: scrivi `|X|` su `n` bit, inverti ogni bit (`0↔1`) e somma `1`. *(Verifica rapida: se somma `|X| + (−|X|)` deve uscire `00…0` con riporto finale 1!)*
- **Estensione del segno** (portare da `n` a `m > n` bit): copia sempre a sinistra il **bit di segno (MSB)**! Esempio da 4 a 6 bit: `0101` (`+5`) → `000101`; `1011` (`−5`) → `111011`. Vedi [Estensione](#/teoria/num.interi/estensione).

### Passo 3 — Calcola `A + B` o `A − B` in colonna {#passo-operazioni}

1. Per `A − B`, ricava prima **`−B`** su `n` bit, poi somma `A + (−B)`.
2. Somma bit a bit partendo da destra (`colonna 0` fino a `colonna n−1`), annotando sopra ogni colonna il riporto entrante. In particolare segnati **due riporti**:
   - **`c_in(MSB)`**: il riporto che entra nell'ultima colonna a sinistra (quella del segno).
   - **`c_out(MSB)`**: il riporto che esce fuori a sinistra dopo aver sommato l'ultima colonna.

### Passo 4 — Controlla l'overflow {#passo-overflow}

Due test che danno sempre la stessa risposta:

1. **Test dei riporti**: c'è overflow **se e solo se `c_in(MSB) ≠ c_out(MSB)`**. *(Attenzione: `c_out(MSB) = 1` da solo **non** significa overflow!)*
2. **Test dei segni**:
   - Segni **discordi** (`+` sommato a `−`) → **MAI overflow**.
   - Due **positivi** (`MSB = 0`) che danno risultato **negativo** (`MSB = 1`) → **OVERFLOW**.
   - Due **negativi** (`MSB = 1`) che danno risultato **positivo** (`MSB = 0`) → **OVERFLOW**.

## Esempio base guidato (4 bit) {#esempio-base}

Rappresentare `−5` su `4` bit e sommarlo a `+6`:

1. `+5` su 4 bit = `0101`. Invertiamo: `1010`. Aggiungiamo `1`: **`1011`** (`−5`).
2. `+6` su 4 bit = **`0110`**.
3. Sommiamo `1011 + 0110`:
   - da destra: `1+0=1`, `1+1=0 (r=1)`, `0+1+1=0 (r=1 = c_in MSB)`, `1+0+1=0 (c_out MSB = 1)`.
   - Risultato su 4 bit: **`0001`** (`+1`). Poiché `c_in(MSB) = 1` e `c_out(MSB) = 1` (uguali!), **nessun overflow** (ed effettivamente `−5 + 6 = +1`!).

## Esempio svolto livello esame (6 bit) {#esempio-svolto}

**Traccia**: Rappresentare su **`n = 6` bit** in Ca2 i numeri `A = −20` e `B = +15`. Calcolare **`A + B`** e **`A − B`** indicando i riporti sul MSB e l'eventuale overflow.

### 1. Controllo intervallo e rappresentazioni su 6 bit

- Intervallo su 6 bit: `[−32, +31]`. Entrambi sono rappresentabili.
- **`+20`** su 6 bit = `010100` → applicando "copia fino al primo `1` da destra, poi inverti" (`100` copiato, `010` invertito in `101`) ⇒ **`A = −20 = 101100`**. Controllo coi pesi: `−32 + 8 + 4 = −20`.
- **`B = +15`** su 6 bit = **`001111`**.
- **`−B = −15`**: inverti `001111` → `110000`, aggiungi `1` ⇒ **`110001`**. Controllo: `−32 + 16 + 1 = −15`.

### 2. Calcolo di `A + B = (−20) + (+15)`

```text
Riporti:   0 0 1 1 0 0   (c_out(MSB) = 0, c_in(MSB) = 0)
A (-20):     1 0 1 1 0 0
B (+15):   + 0 0 1 1 1 1
           -------------
Risultato:   1 1 1 0 1 1  (= -32 + 16 + 8 + 2 + 1 = -5)
```

`c_in(MSB) = 0 = c_out(MSB)` ⇒ **nessun overflow** (risultato esatto `−5`).

### 3. Calcolo di `A − B = (−20) − (+15) = (−20) + (−15)`

```text
Riporti:   1 0 0 0 0 0   (c_out(MSB) = 1, c_in(MSB) = 0)
A (-20):     1 0 1 1 0 0
-B (-15):  + 1 1 0 0 0 1
           -------------
Risultato:   0 1 1 1 0 1  (valore apparente +29; c_out=1 scartato)
```

`c_in(MSB) = 0 ≠ c_out(MSB) = 1` (somma di due negativi con risultato positivo!) ⇒ **OVERFLOW** (infatti `−35` esce da `[−32, +31]`).

## Errori tipici {#errori-tipici}

- **Dimenticare il `+1` dopo l'inversione bit a bit** (`ca2.mode`): otterresti il complemento a 1, non il Ca2 (`−15` sarebbe sbagliato di 1 unità).
- **Credere che `c_out(MSB) = 1` significhi overflow** (`ca2.ovf.carry`): in Ca2 il riporto uscente si scarta; conta solo `c_in(MSB) ≠ c_out(MSB)`.
- **Estendere i negativi con zeri a sinistra** (`ca2.ext`): aggiungi sempre copie del bit di segno (`1` se negativo).
- **Controllare l'overflow di `A − B` usando il segno di `B` originale** (`ca2.ovf`): l'operazione effettivamente sommata dal circuito è `A + (−B)`.

## Checklist prima di consegnare {#checklist}

- Ogni risultato ha esattamente `n` bit (MSB `0` per positivi/zero, `1` per negativi)?
- Hai controllato in decimale se `A + B` rientra in `[−2^(n−1), +2^(n−1) − 1]` per confermare il test di overflow?
- Hai trasformato `A − B` in `A + (−B)` prima di eseguire la somma in colonna?
