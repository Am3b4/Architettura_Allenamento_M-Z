# Guida E6-bis — Complemento a 2 e operazioni binarie

> Fonti: procedura completa per gli esercizi di tipo E6-bis (appelli 2025–2026); vedi [Interi con segno: Ca2](#/teoria/num.interi/ca2) e [Somma e overflow](#/teoria/num.interi/overflow).

In alternativa all'esercizio algebrico E6, la prova può proporre **E6-bis**: rappresentazione di interi relativi in **complemento a 2 (Ca2)** su un numero fissato `n` di bit, **estensione del segno**, **somma/sottrazione in colonna** e **individuazione dell'overflow**.

## Struttura e punteggio all'esame {#struttura}

1. **Conversione e rappresentazione** in Ca2 su `n` bit (inclusa eventuale diagnosi "non rappresentabile"): ~35%.
2. **Somma o sottrazione** bit a bit in Ca2 (trasformando `A − B` in `A + (−B)`): ~40%.
3. **Verifica dell'overflow** (sia tramite i riporti sul MSB sia controllando il segno): ~25%.

## Procedura passo-passo {#procedura}

### Passo 1 — Controlla l'intervallo rappresentabile su `n` bit {#passo-intervallo}

Con `n` bit in Ca2 si rappresentano esattamente gli interi nell'intervallo asimmetrico:

**`−2^(n−1)  ≤  X  ≤  2^(n−1) − 1`**

- `4 bit`: `[-8, +7]`
- `5 bit`: `[-16, +15]`
- `6 bit`: `[-32, +31]`
- `8 bit`: `[-128, +127]`

Se il numero cade fuori dall'intervallo (es. `+32` su 6 bit), segnalalo subito: **non è rappresentabile su `n` bit**!

### Passo 2 — Converti `X` in Ca2 su `n` bit {#passo-conversione}

- **Se `X ≥ 0`**: scrivi `X` in binario puro e aggiungi `0` a sinistra fino a raggiungere `n` bit. Il MSB deve essere **`0`**.
- **Se `X < 0`** (es. `-20`): usa uno dei due metodi equivalenti:
  1. **Inverti i bit + 1**: scrivi `|X|` su `n` bit, complementa ogni bit (`0↔1`) e somma `1`.
  2. **Trucco veloce da destra**: copia tutti gli zeri finali fino al **primo `1` incluso**, poi inverti tutti i bit più a sinistra!
  3. **Estremo minimo `−2^(n−1)`** (es. `−32` su 6 bit): è sempre `100…0` (un `1` seguito da `n − 1` zeri).
- Per **allargare** da `n` a `m > n` bit ([estensione del segno](#/teoria/num.interi/estensione)), replica il MSB: zeri se `MSB = 0`, tutti `1` se `MSB = 1`.

### Passo 3 — Esegui `A + B` o `A − B` {#passo-operazioni}

1. Se l'operazione è una **sottrazione `A − B`**, prima calcola **`−B`** in Ca2 su `n` bit (inverti tutti i bit di `B` e aggiungi `1`), poi somma **`A + (−B)`**. Vedi [Opposto](#/teoria/num.interi/opposto).
2. Esegui la somma binaria bit a bit su **`n` bit**, annotando i riporti `c_in` che entrano nel bit più significativo (MSB) e `c_out` che esce fuori dal registro (e viene **scartato** dal risultato su `n` bit!).

### Passo 4 — Riconosci l'overflow (due controlli equivalenti) {#passo-overflow}

L'**overflow** si verifica se e solo se il risultato matematico esce dall'intervallo `[-2^(n−1), +2^(n−1) − 1]`:

- **Regola dei riporti**: **`overflow = c_in(MSB) ⊕ c_out(MSB)`** (cioè i due riporti attorno al bit di segno sono **diversi**!). Nota bene: un riporto uscente `c_out(MSB) = 1` da solo **non** indica overflow in Ca2! Vedi [Overflow](#/teoria/num.interi/overflow).
- **Regola dei segni**: sommare due numeri di segno *discorde* non dà **mai** overflow; due **positivi** che danno segno `1` → overflow; due **negativi** che danno segno `0` → overflow!

## Esempio svolto: rappresentazione, somma e sottrazione su 6 bit {#esempio-svolto}

**Traccia**: Rappresentare su **`n = 6` bit** in Ca2 i numeri `A = −20` e `B = +15`. Calcolare **`A + B`** e **`A − B`** e indicare se si verifica overflow.

### 1. Intervallo e rappresentazioni su 6 bit

- Intervallo rappresentabile su 6 bit: `[−32, +31]` (entrambi rappresentabili).
- **`+20`** in binario su 6 bit = `010100`.
- **`A = −20`**: applicando "copia fino al primo `1`, poi inverti": ultimi tre bit `100` copiati, i primi tre `010` invertiti in `101` ⇒ **`101100`**. Verifica: `−32 + 8 + 4 = −20`.
- **`B = +15`** su 6 bit = **`001111`**.
- **`−B = −15`**: inverti `001111` → `110000`, aggiungi `1` ⇒ **`110001`**. Verifica: `−32 + 16 + 1 = −15`.

### 2. Calcolo di `A + B = (−20) + (+15)`

```text
Riporti:   0 0 1 1 0 0   (c_out(MSB) = 0, c_in(MSB) = 0)
A (-20):     1 0 1 1 0 0
B (+15):   + 0 0 1 1 1 1
           -------------
Risultato:   1 1 1 0 1 1  (= -32 + 16 + 8 + 2 + 1 = -5)
```

- `c_in(MSB) = 0`, `c_out(MSB) = 0` → uguali ⇒ **nessun overflow** (risultato esatto `−5`).

### 3. Calcolo di `A − B = (−20) − (+15) = (−20) + (−15)`

```text
Riporti:   1 0 0 0 0 0   (c_out(MSB) = 1, c_in(MSB) = 0)
A (-20):     1 0 1 1 0 0
-B (-15):  + 1 1 0 0 0 1
           -------------
Risultato:   0 1 1 1 0 1  (scartando c_out = 1 → valore apparente +29)
```

- `c_in(MSB) = 0 ≠ c_out(MSB) = 1` (e somma di due negativi con segno risultante `0`) ⇒ **OVERFLOW!** (infatti `−35 < −32` non entra in 6 bit).

## Errori tipici {#errori-tipici}

- **Usare modulo e segno o Ca1 invece del Ca2** (`ca2.mode`): ricordati sempre il `+1` dopo aver invertito i bit!
- **Scambiare il riporto uscente (`c_out = 1`) con l'overflow** (`ca2.ovf.carry`): ad esempio `(−1) + (+2) = 111111 + 000010 = (1)000001` ha `c_out = 1`, ma anche `c_in = 1`, quindi *nessun* overflow!
- **Estendere un numero negativo aggiungendo `0` a sinistra** (`ca2.ext`): `1011` (`−5` su 4 bit) su 6 bit diventa `111011`, mai `001011` (`+11`).
- **Dimenticare che nella sottrazione l'overflow va controllato su `A + (−B)`**, non sui segni di `A` e `B` originali (`ca2.ovf`).

## Checklist rapida prima di consegnare {#checklist}

- Ogni numero ha esattamente `n` bit e il bit più a sinistra concorda col segno (`0` positivo, `1` negativo)?
- Hai ricontrollato la somma in decimale per verificare che il risultato (se senza overflow) coincida col valore atteso?
- Nei casi di overflow hai verificato `c_in(MSB) ≠ c_out(MSB)`?
