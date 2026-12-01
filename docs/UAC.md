# UAC — User Acceptance Criteria

Riferimento: [PRD.md](PRD.md). Formato: **Dato / Quando / Allora**. Ogni criterio ha un ID stabile (`UAC-<area>-<n>`) e indica il requisito del PRD che verifica. La colonna "Rel." indica la release in cui il criterio deve essere soddisfatto: **MVP** (prima della sessione gen/feb 2027) o **R2** (fasi successive).

---

## 1. Vincoli e piattaforma

| ID | PRD | Rel. | Criterio |
|---|---|---|---|
| UAC-PLT-1 | V1 | MVP | **Dato** un push su `main`, **quando** la pipeline GitHub Actions termina con successo, **allora** il sito è raggiungibile su GitHub Pages senza alcun servizio a pagamento né backend. |
| UAC-PLT-2 | V2 | MVP | **Dato** il repository, **quando** si esegue il controllo copyright in CI, **allora** non esistono file `.pdf`, `.html` salvati del TWiki, né le cartelle `Lezioni/`, `Libro/`, `Pagine/`, `Esami/`, `Esercizi/`, `.local/` nel tracking git (sono in `.gitignore`), e la build fallisce se un tale file viene aggiunto. |
| UAC-PLT-3 | V2 | MVP | **Dato** un esercizio della banca, **quando** viene confrontato con gli esercizi dei PDF del corso, **allora** differisce in contesto, dati e formulazione (revisione del subagent `originality-check` prima del commit, campo `originality: 'ok'` nel file dell'esercizio; `'pending'` finché non è approvato). |
| UAC-PLT-4 | V3 | MVP | **Dato** l'uso del sito, **quando** si ispeziona il traffico di rete, **allora** nessuna richiesta verso domini terzi contiene dati dell'utente (nessun analytics, nessun tracking). |
| UAC-PLT-5 | V6, NF4 | MVP | **Dato** uno smartphone (larghezza 375 px), **quando** si apre ogni pagina principale, **allora** non c'è scroll orizzontale (eccetto tabelle/figure larghe in contenitore scorrevole) e tutti i controlli sono utilizzabili al tocco. |
| UAC-PLT-6 | NF1 | MVP | **Dato** il build di produzione, **quando** si misura il bundle iniziale, **allora** è < 300 KB gzip. |
| UAC-PLT-7 | NF3 | MVP | **Dato** un push, **quando** un test dei motori fallisce, **allora** il deploy non avviene. |
| UAC-PLT-8 | NF2 | R2 | **Dato** che il sito è stato visitato una volta, **quando** il dispositivo è offline, **allora** teoria, allenamento e statistiche funzionano. |

## 2. Motori di calcolo (correttezza)

Casi di riferimento verificati (devono essere test automatici).

| ID | PRD | Rel. | Criterio |
|---|---|---|---|
| UAC-ENG-1 | F4 | MVP | **Dato** un numero naturale in base b ∈ [2,16], **quando** viene convertito in base c, **allora** il risultato è corretto (es. 21302₄ = 626₁₀ = 1553₇). |
| UAC-ENG-2 | F4 | MVP | **Dato** X = `110101` su 6 bit, **quando** lo si interpreta, **allora** vale 53 senza segno e −11 in Ca2; Y = 26 in Ca2 a 6 bit è `011010`; X+Y = `001111` (15, nessun overflow); il motore segnala overflow quando due operandi dello stesso segno danno risultato di segno opposto. |
| UAC-ENG-3 | F4 | MVP | **Dato** un valore decimale, **quando** è codificato in IEEE 754 half, **allora** coincide con i riferimenti: +27 → `0x4EC0`; −1/8 → `0xB000`; 27 + 1/8 → `0x4EC8`; 27 − 1/8 → `0x4EB8`; −224 → `0xDB00`; +19 → `0x4CC0`; −1/64 → `0xA400`. |
| UAC-ENG-4 | F4 | MVP | **Dato** un valore hex half, **quando** è decodificato, **allora** `0xC300` → −3,5 e `0x5800` → 128; −224 + 128 = −96 → `0xD600`. |
| UAC-ENG-5 | F4, Q1 | MVP | **Dato** −21,76, **quando** è codificato, **allora** il motore restituisce `0xCD71` (round-to-nearest-even, valore −21,765625) e riconosce `0xCD70` come "troncamento" (errore tipico "arrotondamento non applicato", −0.25, non risposta completamente errata). |
| UAC-ENG-6 | F4 | MVP | **Dato** un'operazione IEEE, **quando** viene risolta, **allora** il motore espone i passaggi: esponenti, differenza, mantissa shiftata (con bit nascosto), somma/differenza delle mantisse, normalizzazione, arrotondamento, risultato; e gestisce overflow → ±∞, zero, denormalizzati. |
| UAC-ENG-7 | F4 | MVP | **Date** due espressioni booleane in sintassi diverse (`a'b + ab'`, `!a*b + a*~b`, `a^b`), **quando** vengono confrontate, **allora** il motore le dichiara equivalenti e, se non lo sono, elenca gli assegnamenti (mintermini) in cui differiscono. |
| UAC-ENG-8 | F4 | MVP | **Data** una funzione con don't care fino a 6 variabili, **quando** viene minimizzata, **allora** SOP e POS minime hanno costo (numero di termini, poi di letterali) uguale all'ottimo calcolato con Quine–McCluskey esatto; tutte le soluzioni minime alternative sono accettate. |
| UAC-ENG-9 | F4 | MVP | **Data** un'espressione dichiarata "all-NAND" (o "all-NOR"), **quando** viene verificata, **allora** il motore controlla equivalenza **e** che compaiano solo operatori NAND (o NOR), accettando la negazione come NAND(x,x) / NOR(x,x). |
| UAC-ENG-10 | F4 | MVP | **Data** una funzione, **quando** si chiedono le forme canoniche, **allora** il motore produce Σm(…) e ΠM(…) corretti e accetta la risposta sia come espressione sia come lista di indici. |
| UAC-ENG-11 | F10 | MVP | **Data** una netlist combinatoria, **quando** viene simulata e renderizzata, **allora** l'SVG mostra tutte le porte/collegamenti e l'espressione estratta è equivalente alla simulazione su tutti gli ingressi. |
| UAC-ENG-12 | F4 | MVP | **Data** una rete sequenziale (FF D/JK/T/SR, con eventuali set/reset), **quando** viene analizzata, **allora** il motore produce equazioni, tabella degli stati futuri, automa e la sequenza d'ingresso più breve tra due stati (BFS), con stato iniziale configurabile. |
| UAC-ENG-13 | F4 | R2 | **Dati** due automi di Mealy (o Moore) con nomi e codifiche di stato diversi, **quando** vengono confrontati, **allora** il motore li dichiara equivalenti se e solo se producono le stesse uscite su ogni sequenza, e altrimenti fornisce la sequenza d'ingresso più corta che li distingue. |
| UAC-ENG-14 | F4 | R2 | **Dato** un automa, **quando** viene minimizzato, **allora** il numero di stati coincide con quello minimo e la tabella triangolare mostrata è coerente. |

## 3. Allenamento mirato (F3)

| ID | Rel. | Criterio |
|---|---|---|
| UAC-TRN-1 | MVP | **Dato** l'utente nella pagina Allenamento, **quando** seleziona uno o più argomenti (o una tipologia E1–E6), una difficoltà e un numero N di esercizi, **allora** riceve N esercizi pertinenti, senza ripetere quelli svolti nella stessa sessione. |
| UAC-TRN-2 | MVP | **Dato** un esercizio generato, **quando** viene riaperto dallo storico, **allora** è identico (stesso seed, stessi dati, stessa soluzione). |
| UAC-TRN-3 | MVP | **Dato** che esistono statistiche, **quando** l'utente sceglie "Punti deboli", **allora** gli esercizi proposti riguardano prioritariamente i 3 argomenti con punteggio medio più basso (con almeno 3 tentativi). |
| UAC-TRN-4 | MVP | **Dato** un esercizio in allenamento, **quando** l'utente invia la risposta, **allora** riceve subito correzione, punteggio, errori rilevati e link alla teoria. |
| UAC-TRN-5 | MVP | **Dato** un esercizio, **quando** l'utente clicca "Mostra soluzione" senza aver risposto, **allora** la soluzione viene mostrata e il tentativo è registrato come "visto, non svolto" (non conta come corretto). |

## 4. Inserimento e correzione (F4)

| ID | Rel. | Criterio |
|---|---|---|
| UAC-COR-1 | MVP | **Dato** un campo numerico (binario/hex/decimale), **quando** l'utente inserisce un formato non valido, **allora** il sito lo segnala prima dell'invio senza contarlo come errore. |
| UAC-COR-2 | MVP | **Dato** un campo espressione booleana, **quando** l'utente digita, **allora** vede un'anteprima renderizzata con soprassegni, e un errore di sintassi è indicato con la posizione. |
| UAC-COR-3 | MVP | **Data** una sotto-domanda a correzione automatica, **quando** la risposta è equivalente ma in forma diversa (es. ordine dei termini, nomi alternativi accettati), **allora** è valutata corretta. |
| UAC-COR-4 | MVP | **Data** una SOP equivalente ma non minima, **quando** viene corretta, **allora** il sito indica "equivalente ma non minima", applica la penalità di rubrica corrispondente e mostra una soluzione minima. |
| UAC-COR-5 | MVP | **Data** una risposta IEEE errata, **quando** viene corretta, **allora** il sito indica quale campo è sbagliato (segno/esponente/mantissa) e, se riconosce un errore tipico (bias 16/127, bit nascosto incluso, troncamento), lo nomina con la penalità corrispondente. |
| UAC-COR-6 | MVP | **Data** una sotto-domanda in autovalutazione, **quando** l'utente clicca "Correggi", **allora** vede la soluzione passo-passo e la checklist della rubrica; spuntando gli errori commessi il punteggio stimato si aggiorna in tempo reale, ed è salvato con gli ID di errore. |
| UAC-COR-7 | MVP | **Dato** un errore propagato (passaggio successivo coerente con un dato sbagliato), **quando** viene corretto automaticamente, **allora** la penalità è applicata una sola volta (il passaggio successivo è valutato rispetto al dato dell'utente). Esempio: X codificato male ma somma X+Y coerente con quella codifica → penalità solo sulla codifica. |
| UAC-COR-8 | MVP | **Data** una sotto-domanda che richiede passaggi, **quando** l'utente dichiara in autovalutazione di aver scritto solo il risultato, **allora** il punteggio massimo di quella parte è 50%. |
| UAC-COR-9 | R2 | **Dato** un esercizio di sintesi sequenziale (E1), **quando** l'utente inserisce l'automa come tabella di transizione, la codifica, la tabella di eccitazione e le equazioni, **allora** ogni parte è corretta automaticamente (automa per equivalenza, equazioni per simulazione) con le penalità di rubrica. |
| UAC-COR-10 | R2 | **Dato** un esercizio "realizza con MUX / ROM / PLA", **quando** l'utente inserisce selettori e ingressi dati (o contenuto ROM / piani PLA), **allora** la realizzazione è simulata e confrontata con la funzione, e il numero minimo di MUX è verificato. |

## 5. Criteri di valutazione (PRD §7)

| ID | Rel. | Criterio |
|---|---|---|
| UAC-RUB-1 | MVP | **Dato** un qualsiasi esercizio, **quando** l'utente apre "Criteri di valutazione", **allora** vede per ogni parte: peso in punti, elenco degli errori tipici con penalità stimata, etichetta "stima" e link alla teoria di ciascun errore. |
| UAC-RUB-2 | MVP | **Dato** il file di configurazione della rubrica, **quando** si modifica una penalità, **allora** il cambiamento si riflette su tutti gli esercizi di quel tipo senza toccare la banca esercizi. |
| UAC-RUB-3 | MVP | **Dato** un esercizio, **quando** si applicano le penalità, **allora** il punteggio di una parte non scende sotto 0 e quello dell'esercizio non supera i punti massimi. |

## 6. Simulazione d'esame (F5)

| ID | Rel. | Criterio |
|---|---|---|
| UAC-EXM-1 | MVP | **Dato** l'avvio di una simulazione, **quando** la prova viene generata, **allora** contiene 6 esercizi nell'ordine E1…E6 per un totale di 30 punti, con una distribuzione di punti tra quelle osservate negli appelli, e **nessun** esercizio di tipologie non d'esame (argomenti P2). |
| UAC-EXM-2 | MVP | **Data** l'opzione DSA, **quando** è attiva, **allora** la prova contiene solo i primi 4 esercizi (numero configurabile 3–4) e il voto è riscalato su 30. |
| UAC-EXM-3 | MVP | **Durante** la simulazione, **allora** il timer è visibile, nessuna correzione/soluzione è accessibile, si può navigare tra gli esercizi e ogni risposta è salvata automaticamente (ricaricare la pagina non fa perdere nulla). |
| UAC-EXM-4 | MVP | **Quando** il tempo scade o l'utente consegna, **allora** gli input sono bloccati, le parti automatiche sono corrette, l'utente completa l'autovalutazione delle parti S e ottiene voto stimato su 30, esito (≥ 18 sufficiente) e dettaglio penalità per esercizio con link alla teoria. |
| UAC-EXM-5 | MVP | **Data** una nuova simulazione, **quando** viene generata, **allora** non contiene esercizi della banca usati nelle ultime 3 simulazioni (se la banca lo permette). |

## 7. Ripasso errori (F6)

| ID | Rel. | Criterio |
|---|---|---|
| UAC-REV-1 | MVP | **Dato** un tentativo con una parte < 100%, **quando** viene salvato, **allora** crea (o aggiorna) una voce nella coda di ripasso con argomento, tipo di errore e scadenza a 1 giorno. |
| UAC-REV-2 | MVP | **Dato** un esercizio di ripasso risolto correttamente, **quando** viene salvato, **allora** la voce avanza di box (1 → 3 → 7 → 14 giorni) e dopo il box 4 viene archiviata; se sbagliato torna al box 1. |
| UAC-REV-3 | MVP | **Data** una voce di ripasso per un esercizio generato, **quando** l'utente la avvia, **allora** riceve un esercizio dello stesso tipo con dati diversi (nuovo seed). |
| UAC-REV-4 | MVP | **Dato** l'elenco errori, **quando** l'utente clicca "Teoria" su una voce, **allora** si apre la scheda di teoria all'ancora relativa a quell'errore. |
| UAC-REV-5 | MVP | **Data** la home, **quando** ci sono voci scadute, **allora** è visibile il numero di ripassi da fare oggi. |

## 8. Storico e statistiche (F7)

| ID | Rel. | Criterio |
|---|---|---|
| UAC-STA-1 | MVP | **Dato** un tentativo concluso, **quando** l'utente chiude e riapre il browser, **allora** il tentativo è presente nello storico con data, modalità, punteggio, durata ed errori. |
| UAC-STA-2 | MVP | **Data** la pagina Statistiche, **quando** esistono tentativi, **allora** mostra: punteggio medio per tipologia E1–E6, per argomento, andamento dei voti delle simulazioni nel tempo, top 5 errori più frequenti, tempo medio per tipologia. |
| UAC-STA-3 | MVP | **Data** la pagina Statistiche, **quando** l'utente clicca un argomento debole, **allora** può aprire la teoria o avviare un allenamento su quell'argomento. |
| UAC-STA-4 | MVP | **Dato** lo storico, **quando** l'utente esporta, **allora** scarica un file JSON; **quando** importa quel file su un altro browser, **allora** storico, statistiche e coda di ripasso sono identici. |
| UAC-STA-5 | MVP | **Dato** il pulsante "Azzera dati", **quando** l'utente conferma esplicitamente, **allora** tutti i dati locali vengono cancellati; senza conferma nulla cambia. |
| UAC-STA-6 | MVP | **Dato** un aggiornamento del sito che cambia lo schema dati, **quando** l'utente riapre il sito, **allora** i dati esistenti sono migrati senza perdite. |
| UAC-STA-7 | MVP | **Dato** l'uso esclusivo della memoria del browser, **quando** l'utente non esporta da più di 14 giorni e ha ≥ 20 tentativi, **allora** il sito suggerisce un backup. |

## 9. Teoria e accesso rapido (F8, F9)

| ID | Rel. | Criterio |
|---|---|---|
| UAC-THE-1 | MVP | **Dato** ogni argomento P1 del PRD, **quando** l'utente apre la teoria, **allora** esiste una scheda con: sintesi, procedure passo-passo, tabelle di riferimento, almeno un esempio svolto originale ed errori tipici. |
| UAC-THE-2 | MVP | **Data** una scheda, **quando** viene letta, **allora** non contiene testo né immagini copiati da slide/libro; riporta solo il riferimento alla fonte (es. "Slide Lez. 11"). |
| UAC-THE-3 | MVP | **Dato** un esercizio (in qualsiasi modalità), **quando** l'utente clicca "Teoria", **allora** si apre la scheda dell'argomento in ≤ 1 clic, e tornando indietro l'esercizio e le risposte sono intatti. In simulazione d'esame il pulsante è disabilitato fino alla consegna. |
| UAC-THE-4 | MVP | **Dato** un criterio di rubrica, **quando** l'utente clicca il suo link, **allora** atterra sulla sezione specifica (ancora) della scheda. |
| UAC-THE-5 | MVP | **Data** la pagina Teoria, **quando** l'utente cerca un termine (es. "bias", "JK", "consenso"), **allora** ottiene le sezioni pertinenti. |
| UAC-THE-6 | MVP | **Data** la scheda IEEE 754, **quando** viene letta, **allora** copre: formato half (1/5/10), bias 15, bit nascosto, conversione decimale↔IEEE↔hex, somma/sottrazione, arrotondamento, casi speciali (0, ∞, NaN, denormalizzati). Tutti gli esempi numerici sono verificati dai test del motore. |
| UAC-THE-7 | R2 | **Dati** gli argomenti P2 (codici, registri, contatori, interconnessione), **quando** l'utente apre la teoria, **allora** esistono le relative schede ed esercizi. |
| UAC-THE-8 | R2 | **Dati** gli argomenti P2, **quando** l'utente apre l'Allenamento, **allora** può selezionarli come tipologie "fuori esame" e ricevere esercizi con correzione; **quando** genera una simulazione, **allora** non compaiono. |

## 10. Figure (F10)

| ID | Rel. | Criterio |
|---|---|---|
| UAC-FIG-1 | MVP | **Dato** un esercizio di analisi combinatoria o sequenziale, **quando** viene mostrato, **allora** la figura è un SVG generato dal sito (nessuna immagine dei PDF), leggibile su desktop e zoomabile su mobile, con nomi di ingressi/uscite/FF coerenti col testo. |
| UAC-FIG-2 | MVP | **Data** una figura con FF, **quando** è renderizzata, **allora** tipo del FF, clock ed eventuali ingressi set/reset sono riconoscibili. |

## 11. Laboratorio, Guide d'esame e Accessibilità (Fase 7)

| ID | Rel. | Criterio |
|---|---|---|
| UAC-LAB-1 | R2 | **Dato** il Laboratorio (`#/laboratorio`), **quando** l'utente lo apre, **allora** dispone di convertitore IEEE 754 half (G/R/S), mappa di Karnaugh 2–4 var, analizzatore booleano, calcolatore basi/Ca2/Hamming, simulatore automi, diagrammi temporali e circuiti SVG interattivi. |
| UAC-THE-9 | R2 | **Dati** i 7 tipi d'esame E1–E6 e E6-bis, **quando** l'utente apre le Guide o "Guida passo-passo" / "Formulario" fuori dalla simulazione attiva, **allora** trova procedure passo-passo complete con esempi verificati e collegamenti alle schede di teoria. |
| UAC-A11Y-1 | R2 | **Dati** tema chiaro e tema scuro, **quando** si verifica il contrasto dei token CSS, **allora** tutte le coppie testo/sfondo rispettano WCAG 2.1 AA (≥ 4,5:1) e le azioni principali sono accessibili da tastiera (`?`, `Ctrl+Invio`, `Alt+←/→`). |
