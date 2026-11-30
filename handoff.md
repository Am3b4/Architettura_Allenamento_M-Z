# HANDOFF — stato del progetto

> File di passaggio di consegne tra sessioni. Lo legge chi inizia una fase, lo aggiorna chi la sta eseguendo (durante, a ogni checkpoint) e chi la chiude.
> Tenerlo **corto** (< 150 righe): è un indice dello stato, non una cronaca. I dettagli vanno nei commit, nei file di codice o in `docs/`.

## Stato attuale

| Campo | Valore |
|---|---|
| Ultimo aggiornamento | 30/11/2026 |
| Fase completata | — (solo documentazione: PRD, UAC, PIANO, PROMPT) |
| **Prossima fase** | **Fase 0 — Setup** (vedi `docs/PIANO.md`) |
| Stato della fase in corso | **in corso** (Fase 0) |
| Repository git | https://github.com/Am3b4/Architettura_Allenamento_M-Z (branch `main`) |
| URL GitHub Pages | https://am3b4.github.io/Architettura_Allenamento_M-Z/ |

## Checkpoint della fase in corso

<!-- La sessione che esegue la fase spunta qui i passi man mano (copiati da docs/PIANO.md),
     così se la sessione si interrompe la successiva riparte dal punto giusto. -->

- [x] 1. `git init` + primo commit dei file esistenti (verificato: niente PDF/cartelle corso)
- [x] 2. Vite + TypeScript + Preact; ESLint + Prettier; Vitest
- [x] 3. Struttura cartelle (`src/engine`, `src/generators`, `src/ui`, `src/storage`, `content/theory`, `content/bank`, `content/rubric.ts`)
- [x] 4. Router a hash e layout base (Home, Allenamento, Simulazione, Ripasso, Statistiche, Teoria) — verificato nel browser (desktop + 375 px)
- [x] 5. GitHub Actions: lint → test → build → controllo copyright → deploy Pages — locale verde; da verificare su GitHub al primo push
- [x] 6. Repo GitHub pubblico `Architettura_Allenamento_M-Z` + Pages (con conferma utente); `base` Vite = `/Architettura_Allenamento_M-Z/` — pipeline verde, Pages attivo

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
- Commit locali automatici a ogni checkpoint e in chiusura fase: **autorizzati dall'utente (30/11/2026)**. Push, creazione repo e Pages: sempre con conferma.

## Problemi aperti / debito tecnico

- (nessuno)

## Note per la prossima sessione

- Fase 0: il primo commit deve includere i file già presenti (`docs/`, `CLAUDE.md`, `PROMPT.md`, `handoff.md`, `.gitignore`, `.claude/agents/`, `.claude/skills/`). Prima del primo commit verificare con `git status` che non compaiano PDF né le cartelle del corso.
- I testi estratti dai PDF sono in `.local/testi/` e il digest compatto degli esami in `.local/esami-digest.md` (cartella ignorata da git). Le figure degli esami non sono nel testo: per vederle renderizzare la pagina del PDF con PyMuPDF (`fitz`).
- Nei testi estratti le espressioni booleane con soprassegno sono illeggibili: guardare il PDF se servono.

## Registro fasi

| Fase | Data fine | Commit | Note |
|---|---|---|---|
| Docs | 30/11/2026 | — | PRD, UAC, PIANO, PROMPT, handoff |
