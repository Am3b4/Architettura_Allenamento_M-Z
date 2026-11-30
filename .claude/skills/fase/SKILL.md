---
name: fase
description: Avvia o riprende la fase corrente del piano del sito, seguendo PROMPT.md e handoff.md
argument-hint: "[numero fase, opzionale]"
disable-model-invocation: true
---

Esegui il protocollo di `PROMPT.md`, sezioni 1–3 (avvio ed esecuzione), a partire da `handoff.md`.

Fase richiesta: $ARGUMENTS
Se non è indicata, usa quella segnata in `handoff.md` come "in corso" o, altrimenti, come "Prossima fase". Se l'argomento contraddice `handoff.md` (es. fase precedente non chiusa), fermati e chiedi all'utente.

Quando tutti i checkpoint della fase sono spuntati, non chiudere da solo: proponi all'utente di eseguire `/handoff`.
