# HANDOFF — stato del progetto

> File di passaggio di consegne tra sessioni. Lo legge chi inizia una fase, lo aggiorna chi la sta eseguendo (durante, a ogni checkpoint) e chi la chiude.
> Tenerlo **corto** (< 150 righe): è un indice dello stato, non una cronaca. I dettagli vanno nei commit, nei file di codice o in `docs/`.

## Stato attuale

| Campo | Valore |
|---|---|
| Ultimo aggiornamento | 30/11/2026 |
| Fase completata | **Fase 2 — Prima versione usabile** |
| **Prossima fase** | **Fase 3 — Tipologie sequenziali e figure** (vedi `docs/PIANO.md`) |
| Stato della fase in corso | **in corso** (Fase 3, avviata 01/12/2026) |
| Repository git | https://github.com/Am3b4/Architettura_Allenamento_M-Z (branch `main`) |
| URL GitHub Pages | https://am3b4.github.io/Architettura_Allenamento_M-Z/ |

## Checkpoint della fase in corso

<!-- La sessione che esegue la fase spunta qui i passi man mano (copiati da docs/PIANO.md),
     così se la sessione si interrompe la successiva riparte dal punto giusto. -->

- [x] 1. Renderer SVG da netlist (porte 2–4 ingressi, MUX, PLA, FF con clock e set/reset; layout a livelli) + test — `src/figures/netlist.ts`, invarianti geometrici testati su 300 netlist casuali
- [x] 2. Figura nel modello esercizio + componente UI (leggibile su desktop, zoomabile su mobile) — `Figure` in `types.ts`, `FigureView` con zoom, blocchi ```netlist/```fsm nel Markdown, renderer automi `src/figures/fsm.ts`
- [x] 3. Generatore E4 analisi combinatoria da figura (porte, PLA, MUX): espressione automatica — `comb-figure` in `src/generators/circuits.ts`, check `equivalentEach` per Y/Z della PLA
- [x] 4. Generatore E3 analisi sequenziale da figura (2–3 FF D/JK/T, stato iniziale, sequenza più breve): equazioni e tabella stati futuri automatiche, automa in autovalutazione — `seq-analysis` in `src/generators/sequential.ts`; nuovo campo `sequence` + check `shortestSequence`; diagramma dell’automa nella soluzione
- [x] 5. Banca E1 (~12 esercizi originali, autovalutazione, soluzione completa con schema SVG) — `content/bank/e1.ts` (12, builder `buildSeqSynthesis`, automi verificati contro un riferimento JS), originalità OK
- [x] 6. Esercizi MUX/ROM/PLA (E2/E4) in autovalutazione — `content/bank/e2-msi.ts` (6, parte "realizzazione" con schema verificato); E4 MUX/PLA già nel generatore `comb-figure`
- [x] 7. Teoria: schede `msi`, `ff`, `fsm`, `seq` (content-writer in parallelo) + originality-check — esempio ROM di `msi` rifatto dopo il controllo (coincideva con Lez. 21)
- [x] 8. Catalogo: tutte le 6 tipologie allenabili; verifica nel browser — sessione E1+E3+E4 e correzione E3 provate nel browser; 463 test, bundle 129 KB gzip

## Decisioni prese (non ridiscutere)

- Fonte principale: **esami della prof.ssa Massini** (2025–2026). Slide (Gorla 2014) e esercizi solo secondari.
- Stack: Vite + TypeScript + Preact, Vitest, GitHub Actions → Pages, router a hash.
- Repo pubblico `Am3b4/Architettura_Allenamento_M-Z` (nome scelto dall'utente al passo 6, sostituisce `allenamento-architettura-mz`), nome sito "Allenamento Architettura M-Z".
- IEEE 754 half: round-to-nearest-even corretto; troncamento = errore tipico (−0.25).
- Timer simulazione default 2 h 30 m, configurabile.
- Simulazione: solo tipologie d'esame E1–E6. Argomenti P2 solo in allenamento (Fase 6).
- Esercizi con circuiti/sequenziali (E1, MUX/ROM/PLA, automi): autovalutazione nell'MVP, input strutturato in Fase 5.
- Penalità = stime (PRD §7), nessuna indicazione dalla docente.
- Lavoro a fasi: `/fase` → `PROMPT.md` → `/handoff` → `/clear`. Subagent di progetto in `.claude/agents/`.
- `base` Vite = `/Architettura_Allenamento_M-Z/` (nome repo, case-sensitive su Pages). Router a hash: niente `href="#id"` per ancore interne (cambierebbe pagina), usare focus/scroll via JS.
- Line ending LF ovunque (`.gitattributes`, `core.autocrlf=false` nel repo, Prettier `endOfLine: lf`). Prettier non formatta i `.md`.
- ESLint vieta a `src/engine/` e `src/generators/` di importare Preact, `ui/` o `storage/` (motori puri).
- Controlli CI = script Node in `scripts/` (copyright con test Vitest, dimensione bundle + risorse esterne); il deploy dipende dal job `build`.
- Rubrica: `content/rubric.ts` (dati, unità 'points' o 'percent' come in PRD §7; E6-bis = id `E6-ca2`); tipi e logica in `src/engine/grading.ts` (il motore non importa da `content/`). Rilevatori di errori tipici in `src/engine/detect-numbers.ts` e `detect-bool.ts` → `Detection` → `gradeDetection`.
- Tassonomia F1 fissata in `content/topics.ts` (ID stabili, scheda + ancora per argomento); un test verifica che ogni `theory` della rubrica esista.
- Modello esercizio in `src/engine/exercise.ts` (dati serializzabili, `Check` = quale rilevatore usare); correttore `src/engine/correct.ts`: parte d'esercizio ↔ una o più parti di rubrica, parti usate riscalate ai punti dell'esercizio; id d'errore mappati per ultimo segmento (`tt.row` → `e2.tt.row`) con fallback; errore non previsto o risposta mancante = quota `wrongShare` della parte persa.
- Risposte = `Record<string,string>` (sotto-chiavi `X.hex`, `T.f`); `expected` di ogni parte automatica deve prendere pieni punti (`validateExercise`, usato nei test di generatori e banca).
- Id esercizi: `gen:<generatore>:<difficoltà>:<seed>` (rigenerabile) o `bank:<id>`; banca in `content/bank/*.ts` costruita con i builder dei generatori (`buildSynthesis`).
- Link alla teoria: `#/teoria/<scheda>/<ancora>` (segmento di percorso, non `#ancora`); in un esercizio la teoria si apre in un `<dialog>` laterale (l'esercizio resta montato, UAC-THE-3), e i link tra schede restano nel pannello.
- Markdown con `marked` (~12 KB gzip); `` `b:expr` `` = espressione con soprassegni, `{#ancora}` nei titoli; formato in `docs/CONTENUTI.md`.
- Rubrica `CONV` (conversioni tra basi, fuori dalle tipologie d'esame) aggiunta in `content/rubric.ts`.
- Selezione per tipologia in Allenamento: E6 separato in "Algebra di Boole" (`E6`) e "Complemento a 2" (`E6-ca2`); E4 per ora = "analisi da espressione" (figura in Fase 3).
- `testTimeout` Vitest = 20 s (i test di proprietà superano i 5 s su macchina carica).
- `formatBool` stampa NAND/NOR a un argomento come `NAND(x)` (round-trip con `checkOnly`); convenzione POS: pattern = cubo di zeri (`'10-'` = (a' + b)).
- Figure (Fase 3): `src/figures/` = TS puro che produce stringhe SVG (regola ESLint dei motori estesa); tipo `Figure` (`netlist` | `fsm`) in `src/engine/types.ts`, usabile in `Exercise.figure` e `Step.figure`; nel Markdown blocchi ```` ```netlist ````/```` ```fsm ```` con JSON. Layout a colonne per livello, retroazioni dei FF sotto il circuito, clock come stub "CLK" su ogni FF (niente filo di clock comune).
- E3 generato: tabella degli stati futuri = campo `truthTable` con colonne `y1+`, `y0+`, `z`; nuovo campo `sequence` + check `shortestSequence` (stato di reset e sequenza minima); solo FF D/JK/T (niente SR, evita combinazioni vietate nella tabella); automa in autovalutazione con diagramma nella soluzione.
- E4 da figura: generatore `comb-figure` (porte / MUX 4-a-1 / PLA con Y, Z e f = Y + Z); il vecchio `comb-analysis` (da espressione) resta come esercizio di base. `extractExpr` dei MUX omette i dati 0 e non scrive il fattore 1.
- Commit locali automatici a ogni checkpoint e in chiusura fase: **autorizzati dall'utente (30/11/2026)**. Push, creazione repo e Pages: sempre con conferma.

## Problemi aperti / debito tecnico

- Push su GitHub: solo con conferma dell'utente. Fase 2 pushata fino a `8aef54e` (30/11/2026): CI verde, deploy su Pages verificato; i commit successivi sono locali.
- Non verificato in pratica che un test rosso blocchi il deploy (UAC-PLT-7): dedotto dal workflow (`deploy` needs `build`).
- Passaggi di `addHalf`/`subHalf`: le mantisse mostrate hanno larghezze diverse tra un passo e l'altro (cosmetico, visibile nella soluzione E5).
- E2 senza MUX: la parte "realizzazione" della rubrica è omessa e le altre riscalate → punti delle parti non interi (es. 2,06 pt).
- Le spiegazioni passo-passo della semplificazione E6 sono generiche (forma minima dai motori, non la catena di teoremi): i passaggi si autovalutano.
- Export/import JSON verificati solo dai test di storage (round-trip), non cliccati nel browser (il download crea un file).
- UAC-ENG-11 **parziale per piano**: fatta solo la parte motore (simulazione + espressione estratta equivalente); il renderer SVG delle netlist è in Fase 3 (UAC-FIG-*).
- `circuit.ts` ha un proprio `evalExpr` che duplica `bool.evaluate` (piccolo debito, unificare quando si tocca il modulo).
- Rilevatori automatici per E5, E6-ca2, conversioni, tavola di verità (`detectTruthColumn` in `correct.ts`), SOP/POS/canoniche/NAND-NOR; E3 (equazioni/tabella stati) da aggiungere in Fase 3.
- Senza test automatici (verificati solo nel browser): anteprima espressioni (COR-2), checklist di autovalutazione (COR-6), pannello Teoria (THE-3). UAC-TRN-3 verificato su dati di test, non su uno storico reale.
- E4 ("analisi da espressione") non ha ancora la figura né la parte "espressione dal circuito": arrivano con i renderer SVG in Fase 3.

## Note per la prossima sessione

- Fase 3: nuovi esercizi = un generatore in `src/generators/` (interfaccia `Generator`, registrato in `src/generators/index.ts`) o un file di banca in `content/bank/`; se serve un nuovo tipo di controllo aggiungere una variante a `Check` (`src/engine/exercise.ts`) e il caso in `correct.ts` + `validate.ts`. Le parti `grading: 'self'` mostrano da sole la checklist di tutti gli item della parte di rubrica (pronto per E1/E3). Nuove schede di teoria: formato e test come in `docs/CONTENUTI.md` (le ancore richieste sono in `content/topics.ts`; schede `ff`, `fsm`, `seq`, `msi` mancanti).
- Catalogo di allenamento: `src/ui/catalog.ts` (`KINDS` = voci della pagina; aggiungere E1/E3 lì).
- Il ricaricamento a caldo di Vite rimonta l'esercizio: tentativi duplicati nello storico durante lo sviluppo sono normali (azzera dalla pagina Statistiche).
- I subagent `content-writer` lasciano a volte script temporanei (es. `tmp_s/`, `src/engine/_x.test.ts`): controllare `git status` prima del commit.
- I test vanno in `src/**/*.test.ts` o `content/**/*.test.ts`. Niente `@types/node`: per leggere sorgenti nei test usare l'import `?raw` di Vite, non `node:fs`.
- Node 22: `Math.f16round` non esiste (il test IEEE usa un riferimento RNE proprio).
- Il test di proprietà di `minimize` dura ~3 s, la suite completa ~12 s (313 test): per iterare lanciare solo il file interessato.
- `gh` non è installato; git usa Git Credential Manager (HTTPS). Esito delle run CI leggibile senza login: `curl -s "https://api.github.com/repos/Am3b4/Architettura_Allenamento_M-Z/actions/runs?per_page=1"`.
- Preview locale: `.claude/launch.json` (config `dev`, porta 5173); la pagina è sotto `/Architettura_Allenamento_M-Z/`, non `/`.
- In heredoc bash i backslash nelle regex JS si perdono: per file con `\` usare lo strumento Edit/Write.
- I testi estratti dai PDF sono in `.local/testi/` e il digest compatto degli esami in `.local/esami-digest.md` (cartella ignorata da git). Le figure degli esami non sono nel testo: per vederle renderizzare la pagina del PDF con PyMuPDF (`fitz`).
- Nei testi estratti le espressioni booleane con soprassegno sono illeggibili: guardare il PDF se servono.

## Registro fasi

| Fase | Data fine | Commit | Note |
|---|---|---|---|
| Docs | 30/11/2026 | — | PRD, UAC, PIANO, PROMPT, handoff |
| 0 — Setup | 30/11/2026 | `6ea4734` (ultimo deploy) + chiusura locale | Toolchain, router, CI verde, Pages online; repo rinominato `Architettura_Allenamento_M-Z` |
| 1 — Motori | 30/11/2026 | `43fdf5d` (pushato, CI verde) | numbers, ieee754, bool, minimize, circuit, fsm, grading + rubrica e rilevatori; 148 test; verifica phase-verifier OK (ENG-11 parziale per piano) |
| 2 — Prima versione usabile | 30/11/2026 | `8aef54e` (pushato, CI verde) | Tassonomia, modello esercizio e correttore, 6 generatori, banca E2 (10), storage IndexedDB, pagine Allenamento/Teoria/Statistiche, 8 schede di teoria; 313 test; phase-verifier OK (TRN-1/3, THE-5 completati con test in chiusura) |
