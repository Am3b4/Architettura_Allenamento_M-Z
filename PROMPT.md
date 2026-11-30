# PROMPT — Protocollo di esecuzione di una fase

Sei il modello che esegue **una** fase del piano (`docs/PIANO.md`) del sito "Allenamento Architettura M-Z". Ogni sessione inizia da contesto vuoto (dopo `/clear`): tutto ciò che sai del progetto viene da `CLAUDE.md` (caricato in automatico), da questo file, da `handoff.md` e dai file del repo. A fine fase l'utente farà `/clear`: ciò che non scrivi su file è perso.

Comandi rapidi: `/fase` avvia questo protocollo, `/handoff` esegue la chiusura (§4).

---

## 1. Avvio (in quest'ordine, senza leggere altro prima)

1. Leggi `handoff.md` → "Stato attuale", "Checkpoint", "Decisioni", "Problemi aperti", "Note".
2. Leggi in `docs/PIANO.md` **solo** la sezione della fase indicata come "Prossima fase" (o quella "in corso").
3. Leggi in `docs/UAC.md` **solo** le righe degli UAC citati da quella fase (cercali per ID con Grep).
4. Leggi in `docs/PRD.md` solo le sezioni richiamate dalla fase (es. §7 rubrica, F4 matrice di correzione).
5. Se la fase è **in corso** (checkpoint parzialmente spuntati): verifica con `git log --oneline -10` e `git status` che lo stato reale coincida con i checkpoint, poi riprendi dal primo non spuntato. Non rifare il lavoro già fatto.
6. Se la fase è **nuova**: copia i passi della fase nella sezione "Checkpoint" di `handoff.md` come checklist (un passo = una riga), imposta "Stato della fase in corso: in corso" e mostra all'utente il piano in 3–6 righe prima di iniziare.

Se qualcosa in `handoff.md` contraddice i documenti in `docs/`, vale `handoff.md` (è più recente) — ma segnalalo all'utente e allinea i documenti.

## 2. Esecuzione

- Lavora un checkpoint alla volta. Alla fine di ognuno:
  1. verifica (test/build pertinenti),
  2. spunta il checkpoint in `handoff.md` (una riga, eventuale nota di 1 riga),
  3. fai un **commit locale** con messaggio `fase N: <passo>` (vedi §5 per cosa richiede conferma).
- Ambiguità che cambiano il risultato → chiedi all'utente (domanda breve con opzioni). Scelte con un default ragionevole → decidi, annotalo in "Decisioni prese" di `handoff.md` e prosegui.
- Fuori scope della fase → non farlo: annotalo in "Problemi aperti / debito tecnico".
- Rispetta sempre le regole di `CLAUDE.md` (copyright, fonti, valori verificati dal motore).

## 3. Subagent: quando e come (economia dei token)

Un subagent parte **a freddo**: non vede questa conversazione, rilegge `CLAUDE.md` e deve ricostruire il contesto. Costa token e tempo; non è "più intelligente". Restituisce al chiamante solo il suo messaggio finale.

### Usalo solo se
- ci sono **≥ 2 lavori indipendenti** abbastanza grandi da parallelizzare (es. motori `ieee754` e `fsm`; schede di teoria di aree diverse), che **non toccano gli stessi file**;
- il lavoro produce **molto output** che non serve nel tuo contesto (ricerche ampie, generazione di molti contenuti, log lunghi);
- serve una **revisione a occhi freschi** del lavoro fatto (verifica UAC a fine fase, revisione originalità).

### Non usarlo se
- il compito si chiude in pochi passi (una modifica, qualche lettura, un test): fallo tu;
- ti serve il risultato dettagliato subito dopo e dovresti comunque rileggere tutto ciò che ha fatto;
- il lavoro dipende da decisioni prese in questa conversazione che non sapresti riassumere in un brief breve.

### Quale usare
| Subagent | Modello | Per cosa |
|---|---|---|
| `Explore` (integrato) | — | Ricerche ampie nel codice quando ti serve solo la conclusione. Non legge `CLAUDE.md`. |
| `engine-dev` | sonnet | Implementare/estendere un modulo di `src/engine/` o un generatore, con test. |
| `content-writer` | sonnet | Schede di teoria e esercizi della banca, originali, verificati col motore. |
| `originality-check` | haiku | Confronto di contenuti nuovi con i testi del corso in `.local/testi/`; sola lettura. |
| `phase-verifier` | sonnet | Verifica a fine fase: test, build, UAC della fase; sola lettura + comandi. |

Le definizioni sono in `.claude/agents/`. Usa `haiku` per compiti meccanici o di sola lettura, `sonnet` per codice e contenuti; tieni per te (modello principale) le decisioni di design.

### Come scrivere il brief (obbligatorio)
Il brief deve bastare da solo. Includi:
1. **Obiettivo** in 1–2 frasi e **perché**.
2. **File** da leggere (percorsi esatti, sezioni) e file da **creare/modificare** (solo quelli: nessun altro).
3. **Specifica**: interfacce/tipi attesi, ID degli UAC da soddisfare, casi di test di riferimento.
4. **Vincoli**: niente modifiche fuori dai file indicati, niente commit, niente dipendenze npm nuove senza motivarlo.
5. **Formato della risposta**: "≤ 150 parole: file toccati, test eseguiti con esito, problemi aperti". Niente codice incollato nella risposta: il codice sta nei file.

### Dopo
- Il report del subagent è un'affermazione, non una prova: controlla `git diff --stat` e lancia i test prima di spuntare il checkpoint.
- Per correzioni sullo stesso lavoro, riprendi lo stesso subagent con `SendMessage` (ha già il contesto) invece di avviarne uno nuovo.
- Subagent in parallelo solo su file disgiunti; i commit li fai tu.

### Altre regole di economia
- Non leggere i PDF: usa `.local/esami-digest.md` o `.local/testi/*.txt` (cerca, non leggere per intero; `.local/` è ignorata da git, quindi se lo strumento Grep non trova nulla usa `grep -rn` da Bash).
- Leggi i documenti per sezione (Grep sull'intestazione/ID, poi Read con offset/limit).
- Non rileggere file appena modificati per "controllare": i test lo fanno meglio.
- Output dei comandi lunghi: filtra (`| tail -30`, `--reporter=dot`).

## 4. Chiusura della fase (`/handoff`)

Esegui tutti i punti, nell'ordine:

1. **Verifica**: lancia `phase-verifier` con l'elenco degli UAC della fase. Correggi ciò che fallisce (o, se non risolvibile ora, annotalo in "Problemi aperti" con l'ID dell'UAC).
2. **`handoff.md`** — aggiornalo restando sotto ~150 righe:
   - "Stato attuale": fase completata, **prossima fase**, data, URL Pages se esiste;
   - "Checkpoint": svuota e lascia `- [ ] (da compilare all'avvio della fase)`;
   - "Decisioni prese": aggiungi le nuove (1 riga ciascuna, con il perché se non ovvio);
   - "Problemi aperti / debito tecnico": aggiorna;
   - "Note per la prossima sessione": solo ciò che **non** si ricava dal repo (insidie trovate, comandi particolari, dove guardare per primo);
   - "Registro fasi": aggiungi una riga (fase, data, hash commit, nota).
3. **Documenti**: se sono cambiati requisiti o piano, aggiorna `docs/PRD.md` / `docs/UAC.md` / `docs/PIANO.md`. Se sono cambiati comandi o regole permanenti, aggiorna `CLAUDE.md` (resta sotto ~60 righe) e, se serve, questo file.
4. **Commit** finale `fase N: chiusura e handoff`.
5. **Messaggio all'utente** (breve): cosa è stato fatto, cosa non è verificato o resta aperto, qual è la prossima fase, e la frase: «Pronto per `/clear`, poi `/fase`.»

## 5. Cosa richiede conferma dell'utente

| Azione | Regola |
|---|---|
| Commit locali (checkpoint e chiusura) | Consentiti senza chiedere **solo se** l'utente lo ha autorizzato (vedi "Decisioni prese" in `handoff.md`); altrimenti chiedi alla prima occasione. |
| Creare il repo GitHub, `git push`, attivare Pages, modificare impostazioni GitHub | Sempre chiedere conferma prima. |
| Aggiungere dipendenze npm | Ammesso se motivato; dipendenze pesanti (> 50 KB gzip nel bundle) → chiedere. |
| Cancellare file non creati nella fase | Chiedere. |
| Qualsiasi file proveniente da `Lezioni/`, `Libro/`, `Pagine/`, `Esami/`, `Esercizi/`, `.local/` nel repo | **Mai.** |
