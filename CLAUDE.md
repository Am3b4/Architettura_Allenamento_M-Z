# Allenamento Architettura M-Z

Sito statico (GitHub Pages, repo pubblico `Architettura_Allenamento_M-Z`) per preparare lo scritto di Architettura degli Elaboratori 1, canale MZ (prof.ssa Massini). Interfaccia e contenuti in **italiano**.

- Specifiche: `docs/PRD.md` (requisiti, rubrica §7), `docs/UAC.md` (criteri di accettazione), `docs/PIANO.md` (fasi).
- Formato di teoria e banca esercizi: `docs/CONTENUTI.md`. Tassonomia: `content/topics.ts`; modello esercizio: `src/engine/exercise.ts`.
- Come si lavora a fasi e con i subagent: `PROMPT.md`. Stato corrente: `handoff.md`.
- Leggi le sezioni dei documenti che ti servono, non per intero se non necessario.

## Regole che valgono sempre (anche per i subagent)

1. **Copyright**: `Lezioni/`, `Libro/`, `Pagine/`, `Esami/`, `Esercizi/`, `.local/` e ogni `*.pdf` non vanno **mai** nel repository né copiati (testo o immagini) in file tracciati. Esercizi: solo originali o varianti con contesto, dati e formulazione diversi. Teoria: parole proprie, citare solo il riferimento (es. "Slide Lez. 11").
2. **Fonti**: gli esami Massini 2025–2026 sono la fonte principale; slide (Gorla 2014) ed esercizi sono secondari. Per gli esami usa il digest `.local/esami-digest.md` (~17 KB), non i PDF. Le figure non sono nel digest: se servono, renderizza la pagina del PDF con PyMuPDF (`fitz`).
3. Ogni valore numerico in teoria, banca esercizi o test va **verificato col motore** (`src/engine/`), mai calcolato "a mano".
4. Motori in `src/engine/` (e renderer SVG in `src/figures/`) = TypeScript puro, senza dipendenze UI, con test Vitest.
5. Non ridiscutere le decisioni elencate in `handoff.md` → "Decisioni prese".

## Comandi

- `npm run dev` (sito su `http://localhost:5173/Architettura_Allenamento_M-Z/`) · `npm test` · `npm run build` · `npm run lint` (ESLint + Prettier; `npm run format` corregge)
- `npm run check:copyright` (file vietati tracciati) · `npm run check:size` (bundle < 300 KB gzip, dopo `build`)
- CI: `.github/workflows/deploy.yml` — ogni push su `main` esegue tutti i controlli e pubblica su https://am3b4.github.io/Architettura_Allenamento_M-Z/
