# Allenamento Architettura M-Z

Sito statico (GitHub Pages, repo pubblico `Architettura_Allenamento_M-Z`) per preparare lo scritto di Architettura degli Elaboratori 1, canale MZ (prof.ssa Massini). Interfaccia e contenuti in **italiano**.

- Specifiche: `docs/PRD.md` (requisiti, rubrica §7), `docs/UAC.md` (criteri di accettazione), `docs/PIANO.md` (fasi).
- Come si lavora a fasi e con i subagent: `PROMPT.md`. Stato corrente: `handoff.md`.
- Leggi le sezioni dei documenti che ti servono, non per intero se non necessario.

## Regole che valgono sempre (anche per i subagent)

1. **Copyright**: `Lezioni/`, `Libro/`, `Pagine/`, `Esami/`, `Esercizi/`, `.local/` e ogni `*.pdf` non vanno **mai** nel repository né copiati (testo o immagini) in file tracciati. Esercizi: solo originali o varianti con contesto, dati e formulazione diversi. Teoria: parole proprie, citare solo il riferimento (es. "Slide Lez. 11").
2. **Fonti**: gli esami Massini 2025–2026 sono la fonte principale; slide (Gorla 2014) ed esercizi sono secondari. Per gli esami usa il digest `.local/esami-digest.md` (~17 KB), non i PDF. Le figure non sono nel digest: se servono, renderizza la pagina del PDF con PyMuPDF (`fitz`).
3. Ogni valore numerico in teoria, banca esercizi o test va **verificato col motore** (`src/engine/`), mai calcolato "a mano".
4. Motori in `src/engine/` = TypeScript puro, senza dipendenze UI, con test Vitest.
5. Non ridiscutere le decisioni elencate in `handoff.md` → "Decisioni prese".

## Comandi

<!-- Aggiornare in Fase 0 quando esistono -->
- `npm run dev` · `npm test` · `npm run build` · `npm run lint`
