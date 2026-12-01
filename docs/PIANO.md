# Piano di realizzazione a fasi

Riferimenti: [PRD.md](PRD.md) · [UAC.md](UAC.md)
Obiettivo temporale: **MVP completo entro il 10/01/2027**, in tempo per la sessione gen/feb 2027. Le date sono indicative e assumono lavoro continuativo con assistenza di Claude Code.

## Panoramica

| Fase | Contenuto | Periodo indicativo | Esito |
|---|---|---|---|
| 0 | Setup repo, toolchain, CI/CD, regole copyright | 01–03/12 | Sito "vuoto" online |
| 1 | Motori di dominio + test | 04–12/12 | Calcolo corretto e testato |
| 2 | Allenamento + correzione automatica (E2, E4, E5, E6) + storage + teoria P1 "numeri e Boole" | 13–21/12 | **Prima versione usabile** |
| 3 | Figure SVG, esercizi sequenziali (E1, E3) in autovalutazione, teoria sequenziale | 22/12–02/01 | Tutte le 6 tipologie allenabili |
| 4 | Simulazione d'esame, ripasso errori, statistiche | 03–10/01 | **MVP completo** |
| 5 | Input strutturato e correzione automatica per sequenziali, MUX/ROM/PLA | dopo l'MVP / durante la sessione se c'è tempo | R2 |
| 6 | Argomenti P2 (codici, registri, contatori, interconnessione) | dopo la sessione | R2 |
| 7 | Rifinitura: PWA offline, strumenti interattivi, editor circuiti (opzionale) | dopo la sessione | R2 |

Ogni fase si chiude solo quando i suoi UAC sono verificati (test automatici dove possibile, verifica manuale nel browser per la UI).

**Modalità di lavoro**: una fase per sessione. L'utente avvia con `/fase`, il modello segue `PROMPT.md` (avvio → checkpoint → subagent dove conviene) e chiude con `/handoff`, che aggiorna `handoff.md`; poi `/clear`. Subagent di progetto in `.claude/agents/`: `engine-dev`, `content-writer`, `originality-check`, `phase-verifier`.

---

## Fase 0 — Setup (UAC-PLT-1, 2, 4, 6, 7)

1. `git init`, `.gitignore` che esclude `Lezioni/`, `Libro/`, `Pagine/`, `Esami/`, `Esercizi/`, `*.pdf` (già creato).
2. Progetto Vite + TypeScript + Preact; ESLint + Prettier; Vitest.
3. Struttura cartelle:
   ```
   src/engine/      motori puri (numbers, ieee754, bool, minimize, circuit, fsm, grading)
   src/generators/  generatori parametrici con seed
   src/ui/          componenti e pagine
   src/storage/     IndexedDB, migrazioni, export/import
   content/theory/  schede Markdown
   content/bank/    esercizi curati (JSON/YAML)
   content/rubric.ts  rubrica centralizzata (PRD §7)
   docs/            PRD, UAC, piano
   ```
4. Router a hash e layout base (Home, Allenamento, Simulazione, Ripasso, Statistiche, Teoria).
5. GitHub Actions: lint → test → build → **controllo copyright** (fallisce se nel repo compaiono `.pdf` o le cartelle escluse) → deploy su Pages.
6. Creazione repo GitHub pubblico `Architettura_Allenamento_M-Z` e attivazione Pages (con conferma dell'utente prima di creare/pushare); `base` di Vite = `/Architettura_Allenamento_M-Z/`.

**Uscita**: URL Pages attivo con pagine segnaposto; pipeline verde.

## Fase 1 — Motori di dominio (UAC-ENG-1…12)

Ordine (dal più usato in esame al meno):
1. `numbers`: basi, Ca1/Ca2, overflow, virgola fissa.
2. `ieee754`: half encode/decode/hex, somma/sottrazione con passaggi, arrotondamento round-to-nearest-even (troncamento riconosciuto come errore tipico, decisione Q1), casi speciali.
3. `bool`: parser tollerante + pretty-printer con soprassegni, valutazione, tavola di verità, equivalenza con controesempi, canoniche, conversione NAND/NOR e verifica "solo NAND/NOR", costo.
4. `minimize`: Quine–McCluskey + copertura minima esatta (Petrick) fino a 6 variabili; tutte le soluzioni minime.
5. `circuit`: netlist (porte, MUX, PLA, ROM, FF D/JK/T/SR con set/reset), simulazione, estrazione espressione.
6. `fsm`: tabelle caratteristiche/eccitazione FF, analisi di rete sequenziale → tabella stati futuri → automa, BFS sequenza più breve. (Equivalenza e minimizzazione automi anticipabili se avanza tempo; obbligatorie in Fase 5.)
7. `grading` (base): applicazione rubrica, punteggio per parte, gestione errore propagato, rilevatori di errori tipici IEEE/Ca2/SOP.

Test: casi di riferimento degli UAC + test a proprietà (es. encode∘decode = identità; SOP minima ≡ funzione su tutti gli ingressi).

**Uso di subagent**: i motori sono indipendenti tra loro (salvo `bool` → `minimize` → `circuit` → `fsm`). Prima il modello principale fissa i tipi condivisi (`src/engine/types.ts`), poi 2–3 `engine-dev` in parallelo su file disgiunti: (a) `numbers`+`ieee754`, (b) `bool`+`minimize`; a seguire (c) `circuit`+`fsm`, che dipende da (b). `grading` lo scrive il modello principale (richiede le decisioni della rubrica).

## Fase 2 — Prima versione usabile (UAC-TRN-*, UAC-COR-1…8, UAC-RUB-*, UAC-STA-1/4/5/6, UAC-THE-1…6 per numeri e Boole)

1. Componenti di input: numero (bin/hex/dec), IEEE (3 campi o hex), espressione booleana con anteprima, griglia tavola di verità, lista mintermini.
2. Generatori per: conversioni, Ca2 (stile E6-bis), IEEE (stile E5), semplificazione/canoniche/NAND/NOR (stile E6), sintesi da specifica numerica (stile E2, senza MUX), analisi da espressione.
3. Pagina Allenamento (selezione argomento/tipologia/difficoltà/N) e vista esercizio con correzione, soluzione, "Criteri di valutazione", "Teoria".
4. Autovalutazione con checklist della rubrica (componente riusato da tutte le fasi successive).
5. Storage IndexedDB con `schemaVersion`, storico tentativi, export/import/azzera.
6. Teoria (schede originali): numeri (basi, Ca2, IEEE 754 — da scrivere da zero, non presente nelle slide), algebra di Boole, forme normali/canoniche, NAND/NOR/XOR, K-map.
7. Prima tranche della banca curata: ~10 esercizi originali di sintesi combinatoria da specifica (contesti nuovi: sensori, codifiche, tariffe… con dati e regole diversi da quelli degli esami).

**Uscita**: si possono allenare E2 (senza MUX), E5, E6 con correzione automatica e storico persistente.

## Fase 3 — Tipologie sequenziali e figure (UAC-FIG-*, UAC-ENG-11/12, UAC-THE-1 per sequenziali)

1. Renderer SVG da netlist: porte a 2–4 ingressi, MUX, PLA, FF con clock e set/reset; layout a livelli.
2. Generatori: analisi combinatoria da figura (E4: porte, PLA, MUX), analisi sequenziale da figura (E3: 2–3 FF D/JK/T, stato iniziale, sequenza più breve). Correzione: espressione e tabella stati futuri automatiche, automa in autovalutazione.
3. Banca curata E1 (sintesi sequenziale, **autovalutazione**): ~12 esercizi originali — riconoscitori di sequenze su alfabeti codificati, condizioni su coppie di bit in Ca2/modulo e segno, 1–2 uscite, con FF imposti (JK, SR, D, T) e parte combinatoria con porte/ROM/PLA. Ogni soluzione: automa, codifica, tabella stati futuri, eccitazione, K-map, equazioni, schema del circuito (SVG).
4. Esercizi MUX/ROM/PLA (E2/E4) in autovalutazione.
5. Teoria: MSI (decoder, MUX, ROM, PLA), flip-flop, automi Mealy/Moore e conversione, minimizzazione automi, analisi e sintesi sequenziale.

**Uso di subagent**: schede di teoria e banca esercizi con `content-writer`, uno per area (es. MSI, flip-flop/automi, sequenziali) su cartelle disgiunte; poi `originality-check` su tutti i file nuovi (UAC-PLT-3). Il renderer SVG resta al modello principale (scelte di layout). Stesso schema in Fase 2 per teoria "numeri e Boole" e banca E2.

**Uscita**: tutte le 6 tipologie d'esame allenabili.

## Fase 4 — MVP completo (UAC-EXM-*, UAC-REV-*, UAC-STA-2/3/7, UAC-THE-3/4/5)

1. Simulazione d'esame: composizione E1…E6 con distribuzione punti reale, timer (default 2 h 30 m, configurabile), opzione DSA, salvataggio automatico, consegna, autovalutazione guidata, voto stimato.
2. Ripasso errori: coda Leitner, esercizio simile con nuovo seed, contatore in home.
3. Pagina Statistiche: medie per tipologia/argomento, andamento voti, top errori, tempi, link a teoria e "allenati su questo"; promemoria backup.
4. Ricerca nella teoria e ancore per ogni criterio di rubrica.
5. Collaudo: passata completa degli UAC MVP, test su smartphone, 1 simulazione reale cronometrata come prova d'uso.

**Uscita**: MVP completo online.

## Fase 5 — Correzione automatica dei sequenziali (UAC-COR-9/10, UAC-ENG-13/14)

1. Input strutturato: tabella di transizione dell'automa (stati liberi), codifica stati, tabella stati futuri, tabella di eccitazione, equazioni per ogni ingresso FF e uscita.
2. Correzione: automa per **equivalenza** (indipendente da nomi/codifica) con controesempio; tabelle cella per cella rispetto alla codifica scelta dall'utente (errore propagato); equazioni per simulazione; minimalità.
3. Input per MUX (selettori + ingressi dati), ROM (contenuto), PLA (piani AND/OR) e verifica per simulazione + numero minimo di MUX.
4. Minimizzazione di automi con tabella triangolare verificabile.

## Fase 6 — Argomenti P2 (UAC-THE-7)

Codici (BCD, 2-su-5, ASCII, parità, Hamming), comparatore e sommatori, registri (universale, scorrimento, rotazione), contatori (mod 2ⁿ, mod k, up/down, preselezionabili, asincroni), interconnessione tra registri. Teoria + generatori/banca. Questi esercizi sono tipologie **"fuori esame"**: disponibili in Allenamento, **esclusi** dalla Simulazione (UAC-THE-8).

Svolta (01/12/2026): solo generatori (nessuna banca), rubriche `COD`, `ARIT`, `REG`, `CNT`, `BUS`. BCD e 2-su-5 non sono nelle slide del corso: solo una breve sezione di teoria, senza esercizi.

## Fase 7 — Rifinitura

PWA offline (UAC-PLT-8), strumenti interattivi (`#/laboratorio`: IEEE 754 half, K-map 2–4 var, analizzatore booleano, basi/Ca2/Hamming, automi, waveform SVG, circuiti live), guide passo-passo E1–E6 + formulario rapido, stampa PDF, link condivisibili, aiuti progressivi, diff visivo cella per cella, sprint lampo, piano di studio con heatmap, rilevamento `e3.tab.charff`, scorciatoie da tastiera e test di contrasto WCAG AA.

Svolta (01/12/2026): completata in locale (editor grafico libero escluso).

---

## Decisioni prese (30/11/2026)

| # | Tema | Decisione |
|---|---|---|
| Q1 | Arrotondamento IEEE | Round-to-nearest-even corretto; troncamento = errore tipico "arrotondamento non applicato". Gli esami Massini sono la fonte principale. |
| Q2 | Durata scritto | Timer configurabile, default 2 h 30 m. |
| Q3 | Repository | "Allenamento Architettura M-Z", repo `Architettura_Allenamento_M-Z`, **pubblico**. |
| Q4 | Criteri della docente | Nessuna informazione: penalità stimate (PRD §7). |
| Q5 | Simulazione vs allenamento | La simulazione usa **solo** le tipologie E1–E6; gli argomenti P2 (Fase 6) solo in allenamento. |

## Regole operative trasversali

- **Copyright**: mai copiare testo/immagini da `Lezioni/`, `Libro/`, `Pagine/`, `Esami/`, `Esercizi/` nel repo; gli esercizi si ispirano solo alla *tipologia*. Il controllo in CI blocca i PDF; la revisione di originalità è una checklist per ogni esercizio della banca.
- **Ogni esempio numerico** in teoria o banca è verificato da un test che lo ricalcola con i motori.
- **Definition of Done** di ogni funzionalità: UAC collegati verdi, test aggiornati, verifica nel browser (desktop + mobile).
