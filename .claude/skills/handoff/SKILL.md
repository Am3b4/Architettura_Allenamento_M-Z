---
name: handoff
description: Chiude la fase corrente - verifica UAC, aggiorna handoff.md e documenti, commit - per preparare il /clear
disable-model-invocation: true
---

Esegui la sezione 4 "Chiusura della fase" di `PROMPT.md`, tutti i punti nell'ordine.

Se la fase non è completa (checkpoint non spuntati), non dichiararla completata: aggiorna comunque `handoff.md` con lo stato "in corso", i checkpoint fatti e il punto esatto da cui ripartire, così la prossima sessione dopo `/clear` può riprendere con `/fase`.

Note aggiuntive dell'utente: $ARGUMENTS
