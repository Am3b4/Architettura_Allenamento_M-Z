# Allenamento Architettura M-Z

[![Build & Deploy](https://github.com/Am3b4/Architettura_Allenamento_M-Z/actions/workflows/deploy.yml/badge.svg)](https://github.com/Am3b4/Architettura_Allenamento_M-Z/actions/workflows/deploy.yml)
[![License: MIT](https://img.shields.io/badge/Licenza-MIT-1f5fa8.svg)](./LICENSE)

Applicazione web statica (SPA / PWA offline) per prepararsi alla prova scritta di **Architettura degli Elaboratori 1 (canale M-Z)** con esercizi generati deterministicamente, correzione automatica dettagliata, simulazione completa d'esame, guide passo-passo e laboratorio interattivo.

> **Nota**: progetto di studio **non ufficiale**. Tutti i testi, le schede teoriche e gli esercizi sono originali e verificati da test automatici sul motore matematico; nessun materiale coperto da copyright viene redistribuito.

👉 **Apri l'app online:** [https://am3b4.github.io/Architettura_Allenamento_M-Z/](https://am3b4.github.io/Architettura_Allenamento_M-Z/)

---

## Funzionalità principali

### 1. Allenamento mirato e Sprint lampo
- **Tutte le tipologie d'esame (`E1`–`E6`, `E6-bis`)** più gli argomenti del programma esteso **P2** etichettati come *fuori esame* (`COD` codici/Hamming, `ARIT` sommatori/comparatori a $n$ bit, `REG` registri a scorrimento/universali, `CNT` contatori sincroni/asincroni, `BUS` interconnessione).
- **Correzione automatica approfondita**: non si limita a «giusto/sbagliato», ma riconosce gli **errori tipici** (bias errato, troncamento invece di RNE, inversione MSB/LSB, equazioni caratteristiche sbagliate su `E3`, passaggi intermedi `stepChain` su `E6`) e gestisce l'**errore propagato** su `E1`, registri e contatori senza penalizzare due volte errori coerenti nei passi successivi.
- **Diff visivo cella per cella** dopo la correzione per tavole di verità, tabelle triangolari e sequenze, più **tastierino booleano rapido** per inserire `'`, `+`, `·`, `^`, `NAND(,)`, `NOR(,)`.
- **Aiuti progressivi a 3 livelli** (metodo, avvio e controllo formato) prima di svelare la soluzione, **filtri richiudibili** su mobile con **Azzera filtri**, **cronometro discreto opzionale**, **Preferiti** locali con pagina dedicata (`#/preferiti`), pulsante **Rifai con nuovi dati**, **Svuota risposte**, **Copia link** e **Stampa**.
- **Sprint lampo (5 domande)**: sessione rapida focalizzata automaticamente sugli argomenti con punteggio medio più basso.
- **Trova l'errore (`#/allenamento/trova-errore`)**: svolgimenti già pronti contenenti esattamente un errore tipico reale (IEEE 754, Ca2, Boole, mappe K, FF/automi, registri/contatori) per allenare il colpo d'occhio da correzione d'esame.

### 2. Simulazione d'esame cronometrata
- Compone una prova completa da **30 punti** (`E1…E6`) con le distribuzioni reali osservate, evitando gli esercizi della banca già visti nelle simulazioni recenti.
- **Modalità DSA** (primi 3 o 4 esercizi, voto riscalato su 30) e timer configurabile (default 2 h 30 m) che continua a scorrere anche ricaricando la pagina.
- **Autosalvataggio continuo** di risposte, esercizio attivo e **foglio di brutta** per ciascun quesito, più pulsante **Abbandona** (con conferma) per annullare la prova in corso.
- **Condivisione deterministica via seed** (`#/simulazione/condivisa/<seed>`) per svolgere la stessa identica prova in gruppo.
- **Stampa fascicolo PDF (`@media print`)** pulito su carta (con opzione per includere le soluzioni solo dopo la consegna).

### 3. Teoria, Guide passo-passo E1–E6 e Formulario rapido
- **7 Guide approfondite passo-passo (`E1`–`E6` e `E6-bis`)**: per ogni tipologia d'esame spiegano la distribuzione dei punti (allineata alle parti della correzione automatica), la procedura passo per passo collegata alla teoria completa, un esempio svolto verificato, gli errori tipici con la penalità stimata e la checklist pre-consegna.
- **14 schede di teoria** con riquadro «In breve», esempi numerici verificati da test automatici, **ricerca full-text istantanea** e apertura in `<dialog>` laterale (`TheoryDrawer`) direttamente dall'esercizio senza perdere le risposte.
- **Pagine di studio**: indice «In questa pagina» con evidenziazione della sezione corrente, tempo di lettura, esercizi **«Prova tu»** con soluzione a scomparsa (anche questi ricalcolati dal motore nei test), pannello «Mettiti alla prova» con allenamento mirato e Laboratorio, e segno «studiata» con avanzamento nell'elenco.
- **Formulario rapido («Bigino»)** apribile dall'header (nascosto automaticamente durante una simulazione d'esame in corso).

### 4. Laboratorio interattivo (`#/laboratorio`)
Sette strumenti visivi collegati direttamente ai motori di calcolo:
1. **IEEE 754 Half (`binary16`)**: bit interattivi segno/esponente/mantissa, dettaglio dei bit di arrotondamento `G / R / S` (RNE vs troncamento) e somma/sottrazione passo-passo.
2. **Mappa di Karnaugh (2–4 variabili)**: griglia Gray interattiva `0 / 1 / –` con rettangoli toroidali degli implicanti per SOP e POS minime (integrata anche come helper richiudibile nelle tavole di verità).
3. **Analizzatore Boole**: tavola di verità fino a 5 variabili, forme canoniche `Σm` / `ΠM`, SOP/POS minime, conversione all-NAND / all-NOR e **confronto di equivalenza** con una seconda espressione.
4. **Basi, Ca2 & Codici**: conversioni base 2/8/10/16 con passaggi, somma/sottrazione ripple-carry bit a bit (`c_in`, `c_out`, overflow su MSB), parità, Gray e codifica/correzione **Hamming**.
5. **Simulatore Automi (Mealy / Moore)**: diagramma SVG con evidenziazione di stato e transizione attiva al variare degli ingressi.
6. **Diagrammi temporali (Waveform SVG)**: andamento di `CLK`, flip-flop `D/T/JK/SR`, registri a 4 bit e contatori sincroni/asincroni (con evidenza degli stati transitori di reset).
7. **Circuiti live su schemi SVG**: commutazione diretta degli ingressi `0/1` e del clock (`CLK`) con propagazione e colorazione in tempo reale dei fili (attivo anche nelle soluzioni degli esercizi).

### 5. Ripasso spaziato, Statistiche, Piano studio e PWA Offline
- **Ripasso (Leitner a 4 box)**: gli errori commessi tornano in coda con cadenza progressiva (`1 → 3 → 7 → 14` giorni), con possibilità di rimuovere singole voci dalla coda.
- **Statistiche & Piano di studio locale**: prontezza d'esame, andamento dei voti, medie `E1–E6` e `P2`, eliminazione singola simulazione, filtri e paginazione sullo storico, **countdown alla data dell'appello** (visibile anche in Home), **heatmap delle ultime 8 settimane**, backup JSON con anteprima di conferma all'import e **reset selettivo** (statistiche, ripasso o tutto).
- **Laboratorio con copia rapida & Toast accessibili**: ogni calcolatore nel `#/laboratorio` include **Copia risultato** negli appunti con notifica `role="status"`.
- **PWA Offline & Accessibilità avanzata**: Service Worker generato al build per l'uso 100% offline su `/Architettura_Allenamento_M-Z/`, tema **Sistema / Chiaro / Scuro**, pannello **Accessibilità** (scala testo `100% / 112% / 125%`, modalità **Alto contrasto WCAG AAA ≥ 7:1**, **Lettura facilitata DSA**, supporto `prefers-contrast: more`, `forced-colors` e `prefers-reduced-motion`), navigazione 2D a frecce nelle griglie (tavole di verità, tabelle triangolari e mappe K), menu mobile responsive e scorciatoie da tastiera (`?`, `Ctrl+Invio`, `Alt+←/→`).

---

## Architettura del progetto

I motori di calcolo, i generatori e i renderer SVG sono scritti in **TypeScript puro** (nessuna dipendenza da DOM, Preact o storage — vincolo verificato in CI da ESLint).

```text
Architettura/
├── content/
│   ├── bank/           # Banca esercizi curata E1 / E2-MSI (caricamento lazy)
│   ├── theory/         # 14 schede di teoria + 7 guide passo-passo E1–E6 (.md + test)
│   ├── exam.ts         # Distribuzioni reali e configurazione simulazione
│   ├── rubric.ts       # Rubriche di valutazione e penalità
│   └── topics.ts       # Tassonomia stabile argomenti / ancore
├── src/
│   ├── engine/         # Motori puri: bool, minimize, circuit, fsm, ieee754, numbers, codes, registers, hints, correct, spot-error
│   ├── figures/        # Renderer SVG puri: netlist, fsm, kmap, waveform
│   ├── generators/     # Generatori deterministici per (seed, difficulty) + validatore
│   ├── storage/        # Persistenza locale IndexedDB, migrazioni, stats, Leitner
│   └── ui/             # Preact SPA con code splitting per rotta, temi e PWA
├── scripts/            # Plugin SW zero-dipendenze, verifica bundle size, copyright e contrasto WCAG AA/AAA
└── LICENSE             # Licenza MIT
```

Il caricamento lazy delle pagine, del Markdown parser, dei generatori e della banca esercizi mantiene il **bundle iniziale intorno a ~20 KB gzip** (limite CI: `300 KB`).

---

## Sviluppo locale e comandi

Requisiti: **Node.js 20+** e **npm**.

```bash
# Installa le dipendenze
npm install

# Avvia il server di sviluppo (disponibile su /Architettura_Allenamento_M-Z/)
npm run dev

# Build di produzione (tsc --noEmit + vite build + generazione dist/sw.js)
npm run build

# Anteprima locale della build di produzione (utile per testare il Service Worker offline)
npm run preview
```

### Controlli di qualità

| Comando | Descrizione |
|---|---|
| `npm test` | Esegue l'intera suite Vitest (motori, generatori, banca, teoria, storage, contrasto WCAG, plugin SW) |
| `npm run lint` | Controllo statico ESLint (incluso isolamento motori puri) + verifica formattazione Prettier |
| `npm run format` | Formatta automaticamente i file con Prettier (line ending `LF`) |
| `npm run check:copyright` | Verifica assenza di asset binari non autorizzati o file di lezione/PDF nel repo |
| `npm run check:size` | Verifica peso del bundle iniziale (< 300 KB gzip) e assenza di URL esterni |

---

## Sicurezza, Privacy e Licenza

- **Zero telemetria e zero richieste di rete esterne**: tutti i dati restano esclusivamente nel browser dell'utente (IndexedDB / `localStorage`), protetti da `Content-Security-Policy` restrittiva e validazione rigorosa degli import JSON.
- **Licenza**: codice sorgente distribuito sotto [Licenza MIT](./LICENSE). Vedi [THIRD_PARTY_LICENSES.md](./THIRD_PARTY_LICENSES.md) per le dipendenze runtime e dev.
