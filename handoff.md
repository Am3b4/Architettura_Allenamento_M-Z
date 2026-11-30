# HANDOFF — stato del progetto

> File di passaggio di consegne tra sessioni. Lo legge chi inizia una fase, lo aggiorna chi la sta eseguendo (durante, a ogni checkpoint) e chi la chiude.
> Tenerlo **corto** (< 150 righe): è un indice dello stato, non una cronaca. I dettagli vanno nei commit, nei file di codice o in `docs/`.

## Stato attuale

| Campo | Valore |
|---|---|
| Ultimo aggiornamento | 30/11/2026 |
| Fase completata | **Fase 1 — Motori di dominio** |
| **Prossima fase** | **Fase 2 — Prima versione usabile** (vedi `docs/PIANO.md`) |
| Stato della fase in corso | **in corso** — Fase 2 |
| Repository git | https://github.com/Am3b4/Architettura_Allenamento_M-Z (branch `main`) |
| URL GitHub Pages | https://am3b4.github.io/Architettura_Allenamento_M-Z/ |

## Checkpoint della fase in corso

<!-- La sessione che esegue la fase spunta qui i passi man mano (copiati da docs/PIANO.md),
     così se la sessione si interrompe la successiva riparte dal punto giusto. -->

- [ ] 0. Tassonomia F1 (`content/topics.ts`), modello esercizio/risposte, correttore per parte, formato contenuti (`docs/CONTENUTI.md`)
- [ ] 1. Componenti di input: numero, IEEE (3 campi o hex), espressione con anteprima, tavola di verità, lista mintermini
- [ ] 2. Generatori: conversioni, Ca2 (E6-bis), IEEE (E5), Boole (E6), sintesi da specifica (E2 senza MUX), analisi da espressione
- [ ] 3. Pagina Allenamento + vista esercizio (correzione, soluzione, criteri di valutazione, teoria)
- [ ] 4. Autovalutazione con checklist della rubrica
- [ ] 5. Storage IndexedDB (`schemaVersion`, storico, export/import/azzera)
- [ ] 6. Teoria: renderer + ricerca + schede numeri e Boole
- [ ] 7. Banca curata: ~10 esercizi E2 originali + revisione originalità
- [ ] 8. Verifica nel browser (desktop + mobile)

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
- ID argomenti usati dalla rubrica (`num.ieee754.encode`, `bool.nand`, `seq.shortest`…) sono provvisori: la tassonomia F1 completa va fissata in Fase 2 e allineata alla rubrica.
- `formatBool` stampa NAND/NOR a un argomento come `NAND(x)` (round-trip con `checkOnly`); convenzione POS: pattern = cubo di zeri (`'10-'` = (a' + b)).
- Commit locali automatici a ogni checkpoint e in chiusura fase: **autorizzati dall'utente (30/11/2026)**. Push, creazione repo e Pages: sempre con conferma.

## Problemi aperti / debito tecnico

- Push su GitHub: solo con conferma dell'utente. Fase 1 pushata fino a `43fdf5d`, CI verde e deploy fatto (30/11/2026); i commit successivi sono locali.
- Non verificato in pratica che un test rosso blocchi il deploy (UAC-PLT-7): dedotto dal workflow (`deploy` needs `build`).
- Passaggi di `addHalf`/`subHalf`: le mantisse mostrate hanno larghezze diverse tra un passo e l'altro (cosmetico, da uniformare quando la UI li visualizza, Fase 2).
- `src/generators/index.ts`, `src/storage/index.ts` sono stub vuoti.
- UAC-ENG-11 **parziale per piano**: fatta solo la parte motore (simulazione + espressione estratta equivalente); il renderer SVG delle netlist è in Fase 3 (UAC-FIG-*).
- `circuit.ts` ha un proprio `evalExpr` che duplica `bool.evaluate` (piccolo debito, unificare quando si tocca il modulo).
- Rilevatori automatici solo per E5, E6-ca2, SOP/POS/canoniche/NAND-NOR; tavola di verità ed E3 (equazioni/tabella) da aggiungere in Fase 2–3 quando servono.

## Note per la prossima sessione

- Fase 2: il motore è importabile da `src/engine/index.ts` (barrel). Punto d'ingresso per la correzione: `resolveRubric(RUBRICS[id], punti)` → `detect*` (`detect-numbers.ts`, `detect-bool.ts`) → `gradeDetection`; autovalutazione = `gradePart(part, erroriSpuntati, { resultOnly })`. Anteprima espressioni: `parseBool` (errore con `position`) + `toDisplay` (`{ over }` = soprassegno).
- I test vanno in `src/**/*.test.ts` o `content/**/*.test.ts`. Niente `@types/node`: per leggere sorgenti nei test usare l'import `?raw` di Vite, non `node:fs`.
- Node 22: `Math.f16round` non esiste (il test IEEE usa un riferimento RNE proprio).
- Il test di proprietà di `minimize` dura ~3 s, la suite completa ~10 s: per iterare lanciare solo il file interessato.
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
