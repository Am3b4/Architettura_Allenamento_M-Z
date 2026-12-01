# HANDOFF — stato del progetto

> File di passaggio di consegne tra sessioni. Lo legge chi inizia una fase, lo aggiorna chi la sta eseguendo (durante, a ogni checkpoint) e chi la chiude.
> Tenerlo **corto** (< 150 righe): è un indice dello stato, non una cronaca. I dettagli vanno nei commit, nei file di codice o in `docs/`.

## Stato attuale

| Campo | Valore |
|---|---|
| Ultimo aggiornamento | 01/12/2026 |
| Fase completata | **Fase 7 — Rifinitura e nuove funzionalità** (locale) |
| **Prossima fase** | Verifica manuale nel browser (PWA offline, tema, laboratorio) e push su conferma |
| Stato della fase in corso | **Fase 7 — completata in locale** |
| Repository git | https://github.com/Am3b4/Architettura_Allenamento_M-Z (branch `main`) |
| URL GitHub Pages | https://am3b4.github.io/Architettura_Allenamento_M-Z/ |

## Checkpoint della fase in corso

<!-- La sessione che esegue la fase spunta qui i passi man mano (copiati da docs/PIANO.md),
     così se la sessione si interrompe la successiva riparte dal punto giusto. -->

- [x] 1. PWA offline (UAC-PLT-8): manifest + icona maskable, plugin Vite locale `scripts/pwa-sw-plugin.mjs` (`dist/sw.js`) con test unitario, registrazione in produzione e banner aggiornamento in `App.tsx`
- [x] 2. Pagina «Laboratorio» (`#/laboratorio`) con IEEE 754 half, K-map 2–4 var, analizzatore booleano, basi/Ca2/codici, automi, waveform SVG e circuiti SVG interattivi
- [x] 3. Sezione dedicata «Guide da zero» (`#/guide`, `src/ui/pages/Guides.tsx`) separata da Teoria + 7 guide complete da zero `E1–E6 / E6-bis` (`content/theory/guida.*.md`) + Formulario rapido («Bigino») + collegamenti da Home ed ExerciseView
- [x] 4. Didattica esame: stampa PDF nero su bianco (`@media print` anche dal tema scuro), condivisione link appello/esercizio, aiuti progressivi (3 livelli), diff visivo cella-cella, Sprint lampo (5 domande), piano studio + heatmap 8 settimane
- [x] 5. Motori & a11y: tema chiaro/scuro/sistema, pannello Accessibilità (scala testo, alto contrasto WCAG AAA >= 7:1, lettura DSA), navigazione 2D a frecce nelle griglie, header responsive, test contrasto WCAG AA/AAA (`scripts/contrast.test.mjs`), scorciatoie tastiera (`?`, `Ctrl+Invio`, `Alt+←/→`), `e3.tab.charff`, `stepChain` E6, `mux2` E4, errore propagato registri/contatori, allineamento mantisse E5 (`G/R/S`)
- [x] 6. QoL & «Trova l’errore»: motore `src/engine/spot-error.ts` + pagina lazy `#/allenamento/trova-errore`, Preferiti locali, «Rifai con nuovi dati», «Svuota risposte», cronometro opzionale, toast accessibili, «Copia risultato» nel Laboratorio
- [ ] 7. Verifica manuale nel browser (PWA offline, stampa PDF, contrasti visivi, a11y) prima del `git push`
- [x] 8. Controlli automatici (`lint`, `test`, `build`, `check:copyright`, `check:size`) e allineamento `docs/UAC.md` e `docs/PIANO.md`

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
- Selezione per tipologia in Allenamento: E6 separato in "Algebra di Boole" (`E6`) e "Complemento a 2" (`E6-ca2`); tutte le tipologie E1–E6 presenti (`KINDS` in `src/ui/catalog.ts`).
- `testTimeout` Vitest = 20 s (i test di proprietà superano i 5 s su macchina carica).
- `formatBool` stampa NAND/NOR a un argomento come `NAND(x)` (round-trip con `checkOnly`); convenzione POS: pattern = cubo di zeri (`'10-'` = (a' + b)).
- Figure (Fase 3): `src/figures/` = TS puro che produce stringhe SVG (regola ESLint dei motori estesa); tipo `Figure` (`netlist` | `fsm`) in `src/engine/types.ts`, usabile in `Exercise.figure` e `Step.figure`; nel Markdown blocchi ```` ```netlist ````/```` ```fsm ```` con JSON. Layout a colonne per livello, retroazioni dei FF sotto il circuito, clock come stub "CLK" su ogni FF (niente filo di clock comune).
- E3 generato: tabella degli stati futuri = campo `truthTable` con colonne `y1+`, `y0+`, `z`; nuovo campo `sequence` + check `shortestSequence` (stato di reset e sequenza minima); solo FF D/JK/T (niente SR, evita combinazioni vietate nella tabella); automa in autovalutazione con diagramma nella soluzione.
- E4 da figura: generatore `comb-figure` (porte / MUX 4-a-1 / PLA con Y, Z e f = Y + Z); il vecchio `comb-analysis` (da espressione) resta come esercizio di base. `extractExpr` dei MUX omette i dati 0 e non scrive il fattore 1.
- E1 = banca curata in autovalutazione (`content/bank/e1.ts`, 12 esercizi) costruita con `buildSeqSynthesis` (`src/generators/seq-synthesis.ts`): da automa + codifica + tipi di FF calcola tabelle, eccitazioni, equazioni minime (codici non usati = don't care) e circuito (porte o ROM), e lancia un errore se il circuito non realizza l'automa. I test della banca confrontano ogni automa con un riferimento JS della specifica su tutte le sequenze corte.
- E2 con realizzazione: `buildSynthesis` ha il campo facoltativo `realization` (netlist MUX/ROM/PLA verificata sulla tavola, parte "realizzazione" in autovalutazione); banca `content/bank/e2-msi.ts` (`bank:e2-11…16`).
- Originalità (UAC-PLT-3): `originality: 'ok'` = approvato da `originality-check`; contenuti nuovi restano `'pending'` fino al controllo.
- Simulazione (Fase 4): distribuzioni punti in `content/exam.ts` (5 appelli), E4 solo `comb-figure`, E6 = `bool-e6` o `ca2`, banca/generatori 50/50; il tempo scorre anche a pagina chiusa; consegnate le parti S partono da «non svolta» (0 pt) e lo studente le sblocca nell'autovalutazione; voto = punti/max × 30 (1 decimale), sufficiente ≥ 18.
- Schema dati v2: store `exams` (sessioni di simulazione, incluse nell'export) e `meta` (es. `lastExportAt`, non esportato); correzione di un esercizio intero = `correctExercise` in `src/engine/correct.ts` (campi con formato non valido → `dropInvalid` in simulazione).
- Commit locali automatici a ogni checkpoint e in chiusura fase: **autorizzati dall'utente (30/11/2026)**. Push, creazione repo e Pages: sempre con conferma.
- Fase 5 — E1 strutturato: automa = tabella di transizione (prima riga = stato iniziale, Mealy "B/01"); errore propagato = parti successive confrontate con automa+codifica dello studente se validi, poi con la sua tabella; equazione corretta se realizza la colonna di eccitazione dello studente **o** la simulazione dei FF sulla sua tabella. Conteggio transizioni/uscite errate = stima via mappatura degli stati (`seq-correct.ts`).
- E1: numero di bit di stato fissato a quello del riferimento (la codifica ha quella larghezza); modello richiesto = quello dell'enunciato (`e1.aut.model` se diverso anche se equivalente). E3: automa confrontato per nome (stati = codici). Circuito E1 resta in autovalutazione.
- MUX: selettori = variabili o uscite di MUX precedenti, dati = 0/1/letterali/uscite di MUX (anche negate); minimo dei MUX 2-a-1 = `minMux2` (ricerca esaustiva); per MUX 4/8-a-1 il minimo è quello della soluzione. Rubrica E2 + `e2.real.content` (ROM/PLA, −10% cad., max −15%) e `e2.real.products` (−5%).
- Minimizzazione automi: rubrica `FSMMIN` (solo allenamento, come `CONV`), generatore `fsm-min`, campo `triangle` (X / =).
- Fase 6 — P2 solo con generatori (niente banca curata); rubriche fuori esame `COD`, `ARIT`, `REG`, `CNT`, `BUS` (tipologie con etichetta «fuori esame» in Allenamento, mai in simulazione).
- Check generico `values` (`ValueItem`: valore in forma normale + errori tipici precalcolati dai motori + `errorId`/`perDiff`) per gli esercizi P2; `equivalentEach` accetta `typical` (funzioni sbagliate tipiche).
- BCD e 2-su-5 non sono nelle slide del corso: solo una breve sezione di teoria, nessun esercizio.
- Registro universale: il corso non fissa i codici → convenzione del sito 00 mantieni, 01 destra, 10 sinistra, 11 carica (dichiarata in teoria). FF1 = bit più a sinistra; destra = FF i → FF i+1.

## Problemi aperti / debito tecnico

- Push su GitHub: solo con conferma dell'utente. Pushato fino a `85a7d78`; l'ultimo aggiornamento (Accessibilità AAA/DSA, QoL, E5 mantisse allineate e «Trova l'errore») è solo locale.
- Non verificato in pratica che un test rosso blocchi il deploy (UAC-PLT-7): dedotto dal workflow (`deploy` needs `build`).
- E2 senza realizzazione: la parte "realizzazione" della rubrica è omessa e le altre riscalate → punti delle parti non interi (es. 2,06 pt).
- Le spiegazioni passo-passo della semplificazione E6 sono generiche (forma minima dai motori, non la catena di teoremi): i passaggi si autovalutano.
- Export/import JSON verificati solo dai test di storage (round-trip), non cliccati nel browser (il download crea un file).
- Senza test automatici (verificati solo nel browser): anteprima espressioni (COR-2), checklist di autovalutazione (COR-6), pannello Teoria (THE-3), zoom figure (FIG-1), UI laboratorio/stampa/heatmap/PWA (`vite preview`).
- E3: il generatore non usa FF SR. `e3.tab.charff` è ora rilevato automaticamente via `charFfAlt`.
- E1: "condizione interpretata male" / "sovrapposizioni non gestite" non si distinguono in automatico (contano come transizioni/uscite errate, stima via mappatura degli stati); "FF diverso da quello richiesto" non può capitare (pin fissi). Realizzazioni all-NAND e a porte di E2 restano in autovalutazione.
- Fase 5: PLA e ROM verificate solo dai test (nel browser provati E1, rete di MUX, tabella triangolare, simulazione); input dell'automa scomodo con molti stati (una cella per simbolo).
- Originalità: le figure PLA/circuito degli esami non sono nel testo estratto e non sono state confrontate con la banca (rischio basso: gli esercizi PLA della banca sono sintesi di funzioni diverse).
- Fase 4: manca la **simulazione reale cronometrata** (2 h 30) come prova d'uso: da fare dall'utente.
- Senza test automatici (verificati solo nel browser): timer, salvataggio automatico al ricaricamento, pausa, consegna allo scadere (EXM-3/4), grafico dei voti.
- Ripasso: se il tentativo A viene risalvato dopo che un tentativo B ha toccato la stessa voce, l'effetto di A non viene annullato ma riapplicato (caso raro: autovalutazione modificata a posteriori).

## Note per la prossima sessione

- Nuovo tipo di campo/check: `src/engine/exercise.ts`, `answers.ts` (parse), `correct.ts` (`itemsOf`), `src/generators/validate.ts` (`checkFields`), `src/ui/components/fields.tsx` e `ExpectedValue` in `ExerciseView.tsx` (soluzione attesa). Campi a righe variabili usano `<id>.n` (`fsmRowCount`, `listCount`).
- Nuovi esercizi a risposta esatta: check `values` con errori tipici calcolati dal motore (esempi in `src/generators/arith.ts`, `codes.ts`, `registers.ts`, `counters.ts`); `validateExercise` controlla che gli id degli errori esistano nella parte di rubrica. Tipologie fuori esame: `KINDS` con `exam: null` + rubrica in `content/rubric.ts`.
- Convenzioni di codici/registri/contatori/interconnessione: nei commenti in testa a `src/engine/codes.ts` e `src/engine/registers.ts`.
- Errori in console con un `?t=` vecchio nell'URL del modulo sono residui dell'HMR: confrontare con `performance.getEntriesByType('resource')` prima di indagare.
- Ogni salvataggio di tentativo passa da `recordAttempt` (`src/ui/attempt.ts`): storico + coda di ripasso, in serie. Non chiamare `store.putAttempt` direttamente dalla UI, o il ripasso non si aggiorna.
- Modalità esame di `ExerciseView`: prop `exam` (risposte e autovalutazione controllate dalla pagina `Exam.tsx`).
- Il browser di anteprima contiene dati di prova della Fase 4 (simulazioni, tentativi, ripassi retrodatati): azzerarli dalla pagina Statistiche se disturbano.
- Aprire un esercizio preciso nel browser: `#/allenamento/esercizio/<id con : codificato %3A>` (es. `gen%3Aseq-analysis%3A2%3A77`, `bank%3Ae1-05`). Dopo aver registrato un nuovo generatore serve un ricaricamento completo (l'HMR non basta).
- Il ricaricamento a caldo di Vite rimonta l'esercizio: tentativi duplicati nello storico durante lo sviluppo sono normali (azzera dalla pagina Statistiche).
- I subagent `content-writer` lasciano a volte script temporanei (es. `tmp_s/`, `tmp-explore.ts`, `content/theory/tmp_seq/`) e possono lasciare comandi di shell appesi (fermarli con TaskStop): controllare `git status` prima del commit.
- I test vanno in `src/**/*.test.ts` o `content/**/*.test.ts`. Niente `@types/node`: per leggere sorgenti nei test usare l'import `?raw` di Vite, non `node:fs`.
- Node 22: `Math.f16round` non esiste (il test IEEE usa un riferimento RNE proprio).
- Il test di proprietà di `minimize` dura ~3 s, la suite completa ~25 s (533 test): per iterare lanciare solo il file interessato.
- `gh` non è installato; git usa Git Credential Manager (HTTPS). Esito delle run CI leggibile senza login: `curl -s "https://api.github.com/repos/Am3b4/Architettura_Allenamento_M-Z/actions/runs?per_page=1"`.
- Preview locale: `.claude/launch.json` (config `dev`, porta 5173); la pagina è sotto `/Architettura_Allenamento_M-Z/`, non `/`.
- In heredoc bash i backslash nelle regex JS si perdono: per file con `\` usare lo strumento Edit/Write. Mai `cat > file` senza heredoc (resta appeso su stdin). Heredoc con molti apici/backtick (TSX) può rompersi: scrivere lo script in un file temporaneo e lanciarlo.
- Nei test con generatore LCG usare i bit alti (`(s >>> 16) % n`): i bit bassi alternano e falsano i test di proprietà.
- I testi estratti dai PDF sono in `.local/testi/` e il digest compatto degli esami in `.local/esami-digest.md` (cartella ignorata da git). Le figure degli esami non sono nel testo: per vederle renderizzare la pagina del PDF con PyMuPDF (`fitz`).
- Nei testi estratti le espressioni booleane con soprassegno sono illeggibili: guardare il PDF se servono.

## Registro fasi

| Fase | Data fine | Commit | Note |
|---|---|---|---|
| Docs | 30/11/2026 | — | PRD, UAC, PIANO, PROMPT, handoff |
| 0 — Setup | 30/11/2026 | `6ea4734` (ultimo deploy) + chiusura locale | Toolchain, router, CI verde, Pages online; repo rinominato `Architettura_Allenamento_M-Z` |
| 1 — Motori | 30/11/2026 | `43fdf5d` (pushato, CI verde) | numbers, ieee754, bool, minimize, circuit, fsm, grading + rubrica e rilevatori; 148 test; verifica phase-verifier OK (ENG-11 parziale per piano) |
| 2 — Prima versione usabile | 30/11/2026 | `8aef54e` (pushato, CI verde) | Tassonomia, modello esercizio e correttore, 6 generatori, banca E2 (10), storage IndexedDB, pagine Allenamento/Teoria/Statistiche, 8 schede di teoria; 313 test; phase-verifier OK (TRN-1/3, THE-5 completati con test in chiusura) |
| 3 — Tipologie sequenziali e figure | 01/12/2026 | `9e21d8b` (pushato) | Renderer SVG netlist/automi, figure con zoom, E4 da figura, E3 generato, banca E1 (12) ed E2 MSI (6), teoria msi/ff/fsm/seq; 463 test; phase-verifier OK (FIG-1 verificato a mano nel browser, PLT-3 allineato in UAC.md) |
| 4 — MVP completo | 01/12/2026 | `5215319` (pushato, CI verde) | Simulazione E1–E6 (distribuzioni reali, DSA, timer, autosave, voto), schema v2, ripasso Leitner, statistiche con andamento voti e backup, test ancore teoria; 496 test; phase-verifier OK (REV-4 segnato parziale per errore: il `topic` della voce è già la teoria del criterio) |
| 5 — Correzione automatica dei sequenziali | 01/12/2026 | `6fa7d92` (pushato, CI verde) | E1 strutturato (automa per equivalenza, errore propagato, equazioni per simulazione), automa E3 per nome, MUX/ROM/PLA per simulazione + minimo MUX, minimizzazione automi con tabella triangolare (`fsm-min`, FSMMIN); 533 test; phase-verifier OK (COR-9/10, ENG-13/14 soddisfatti) |
| 6 — Argomenti P2 | 01/12/2026 | `3875fe7` (pushato, CI verde) | Check `values`, motori codes/registers, ripple carry, rubriche e tipologie fuori esame COD/ARIT/REG/CNT/BUS, 8 generatori, teoria cod/reg + comb a n bit; 657 test; phase-verifier OK (THE-7/8) |
| 7 — Rifinitura e nuove feature | 01/12/2026 | (locale) | PWA offline (`sw.js`), tema + pannello A11y (AAA/DSA/font/frecce 2D), Laboratorio (+ Copia), 7 Guide da zero + Formulario, stampa PDF bianco/nero, aiuti, diff visivo, Sprint, piano studio, Preferiti/QoL/toast, `addHalf` mantisse allineate, «Trova l’errore» |
