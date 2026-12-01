# PRD — Sito di preparazione all'esame di Architettura degli Elaboratori 1 / Progettazione di Sistemi Digitali

| Campo | Valore |
|---|---|
| Versione | 0.1 (bozza) |
| Data | 30/11/2026 |
| Corso target | Architettura degli Elaboratori 1 — canale MZ (prof.ssa Massini), ex "Progettazione di Sistemi Digitali" |
| Scadenza di riferimento | Sessione d'esame gennaio/febbraio 2027 |
| Nome del sito | **Allenamento Architettura M-Z** — repository GitHub `Architettura_Allenamento_M-Z`, **pubblico** |
| Documenti collegati | [UAC.md](UAC.md) · [PIANO.md](PIANO.md) |

---

## 1. Obiettivo

Un sito statico, gratuito (GitHub Pages), per prepararsi all'esame scritto con:

1. **Allenamento mirato** per argomento / tipologia di esercizio.
2. **Simulazione d'esame** con la stessa struttura (6 esercizi, 30 punti) degli appelli reali.
3. **Ripasso degli errori** commessi.
4. **Correzione**: automatica dove possibile; altrimenti mostra la soluzione e l'utente si autovaluta con una checklist.
5. **Criteri di valutazione** espliciti per ogni esercizio, con **stima delle penalità** per tipo di errore.
6. **Storico e statistiche** salvati nel browser, con una pagina dedicata.
7. **Teoria** in formato compatto (schede), con **accesso rapido** dalla domanda/dall'errore alla teoria relativa.

## 2. Utenti

- **Primario**: lo studente (proprietario del repo) che prepara l'appello di gen/feb 2027.
- **Secondario**: colleghi del corso a cui il link può essere condiviso. Nessun account: ogni utente ha i propri dati nel proprio browser.

## 3. Analisi del materiale disponibile

### 3.1 Struttura dell'esame (dai 7 appelli 2025–2026 canale MZ)

Ogni appello ha **6 esercizi per 30 punti**, spesso in due tracce (A/B) che differiscono solo nei dati. Gli studenti con DSA svolgono solo i primi 3–4 esercizi.

| # | Tipologia ricorrente | Punti | Varianti osservate |
|---|---|---|---|
| E1 | **Sintesi sequenziale** (riconoscitore di sequenze, o condizione sugli ultimi 2 bit di x,y in complemento a 2) | 7 | FF JK / SR / D imposti; parte combinatoria con porte, ROM o PLA; sovrapposizioni ammesse; 1 o 2 uscite; ingressi codificati come caratteri |
| E2 | **Sintesi combinatoria** da specifica testuale | 4–7 | Tavola di verità, SOP/POS minime, canoniche, realizzazione con MUX (2-a-1, 4-a-1, numero minimo), all-NAND; don't care; codifiche modulo e segno |
| E3 | **Analisi sequenziale** da circuito in figura | 5–6 | Tabella stati futuri, automa, sequenza d'ingresso più breve tra due stati, FF con set/reset, stato iniziale dato |
| E4 | **Analisi combinatoria** da figura (porte, PLA, MUX) | 3–6 | Espressione di f, trasformazione algebrica in SOP (normale/canonica), tavola di verità, POS minima, realizzazione a 2 livelli / con MUX |
| E5 | **IEEE 754 half-precision** | 4 | Conversione decimale↔IEEE↔esadecimale, somma/differenza, arrotondamento |
| E6 | **Algebra di Boole** (o **complemento a 2**) | 4–5 | Semplificazione con assiomi/teoremi, forma canonica SOP/POS, forma all-NAND / all-NOR; oppure conversioni, somma/differenza in Ca2 a n bit con overflow |

### 3.2 Gerarchia delle fonti

1. **Esami della prof.ssa Massini** (`Esami/`, 2025–2026): **fonte principale**. Sono della docente che fa l'esame e sono i più recenti. In caso di conflitto con altre fonti (notazione, convenzioni, formato richiesto, tipologie) vincono gli esami.
2. Pagina TWiki del canale MZ (programma, argomenti delle lezioni).
3. Slide (`Lezioni/`, prof. Gorla 2014) ed esercizi (`Esercizi/`): fonte secondaria per la teoria e le procedure.
4. Conoscenza standard (es. specifica IEEE 754) dove le fonti sopra non coprono l'argomento.

### 3.3 Osservazioni importanti

- Le **slide** in `Lezioni/` sono del prof. Gorla (a.a. 2014), mentre gli esami sono della prof.ssa Massini. **Le slide non trattano IEEE 754** (usano una virgola mobile "didattica" con mantissa 0,1… ed esponente in Ca2): la teoria IEEE 754 half-precision va scritta da zero.
- Il **libro** in `Libro/` è una scansione senza testo estraibile: non utilizzabile come fonte automatica.
- Le pagine TWiki del corso elencano il programma: rappresentazione dell'informazione, algebra di Boole, reti combinatorie, moduli MSI, FF, automi (Mealy/Moore, minimizzazione), analisi/sintesi sequenziale, registri, contatori, interconnessione.
- Argomenti del programma **assenti dagli esami recenti**: storia, codici (BCD, ASCII, parità, Hamming), registri, contatori, interconnessione → priorità bassa (fase successiva).
- Nei materiali **non esistono criteri di valutazione ufficiali**: le penalità del §7 sono **stime** del progetto, dichiarate come tali nel sito.

## 4. Vincoli

| ID | Vincolo |
|---|---|
| V1 | Sito **statico** su GitHub Pages, costo zero, nessun backend, nessun account. |
| V2 | **Copyright**: il repository **non** deve contenere slide, libri, pagine web, PDF d'esame o d'esercizi presenti in questa cartella, né loro estratti testuali o immagini. Esercizi ammessi solo se **originali o varianti non identiche** (dati, contesto e formulazione diversi). La teoria è riscritta con parole proprie; è ammesso citare la fonte (es. "Lez. 11 – minimizzazione") come riferimento bibliografico. |
| V3 | Persistenza solo lato client (localStorage / IndexedDB). Nessun dato inviato a terzi, nessun tracking. |
| V4 | Lingua dell'interfaccia e dei contenuti: **italiano**. |
| V5 | Stack: **Vite + TypeScript**, UI con **Preact** (leggero, JSX), test con **Vitest**, deploy con **GitHub Actions → Pages**. Routing a hash (`#/...`) per compatibilità con Pages. |
| V6 | Usabile da desktop e smartphone (responsive). |

## 5. Requisiti funzionali

### F1 — Tassonomia degli argomenti
- Albero argomenti con ID stabili (es. `num.ieee754.add`, `bool.alg.nand`, `seq.synth.jk`). Ogni esercizio, ogni criterio di valutazione e ogni scheda di teoria è etichettato con uno o più ID.
- È la "colla" tra esercizi, errori, statistiche e teoria.

Argomenti (priorità P1 = tipologie d'esame, P2 = resto del programma):

| Area | Argomenti | Priorità |
|---|---|---|
| Numeri | basi e conversioni, operazioni sui naturali, modulo e segno, Ca1, Ca2 (range, opposto, estensione, somma/sottrazione, overflow), virgola fissa, **IEEE 754 half** (codifica, decodifica, hex, somma/sottrazione, arrotondamento, casi speciali) | P1 |
| Codici | BCD, 2-su-5, ASCII, parità, Hamming | P2 |
| Algebra di Boole | assiomi e teoremi, dualità, complemento, consenso, SOP/POS normali e canoniche, mintermini/maxtermini, NAND/NOR universali, XOR | P1 |
| Minimizzazione | mappe di Karnaugh 2–4 variabili, don't care, SOP/POS minime | P1 |
| Reti combinatorie | analisi, sintesi da specifica, comparatore, half/full adder | P1 |
| Moduli MSI | codificatore, decodificatore, MUX (sintesi di funzioni, numero minimo), DEMUX, ROM, PLA | P1 |
| Flip-flop | latch SR, FF SR/D/JK/T, tabelle caratteristiche e di eccitazione, set/reset asincroni | P1 |
| Automi | Mealy, Moore, conversione, minimizzazione (tabella triangolare) | P1 |
| Sequenziali | analisi, sintesi (riconoscitori con sovrapposizioni, condizioni su Ca2), sequenza più breve | P1 |
| Registri e contatori | registro universale, contatori mod 2ⁿ / mod k, up/down, preselezionabili, asincroni | P2 |
| Interconnessione | sorgente/destinazione fissa o variabile | P2 |

### F2 — Banca esercizi e generatori
Due sorgenti di esercizi:
1. **Generatori parametrici** (codice TS, seed riproducibile): producono infiniti esercizi con soluzione calcolata. Per: conversioni di base, Ca2, IEEE 754, espressioni booleane casuali (semplificazione, canoniche, NAND/NOR), funzioni da specifica numerica, K-map, analisi di circuiti combinatori generati (con figura SVG), analisi sequenziale generata (con figura SVG), MUX.
2. **Banca curata** (file JSON/Markdown nel repo): esercizi **originali** scritti a mano o con assistenza, ispirati alle tipologie d'esame (es. riconoscitori di sequenze con caratteri diversi, specifiche "tariffe/sensori/mesi" con contesto e dati diversi), con soluzione completa passo-passo.

Ogni esercizio ha: `id`, `topics[]`, `examType` (E1–E6 o `null`), `difficoltà` (1–3), `punti` suggeriti, testo, eventuale figura (SVG generata, mai immagini dei PDF), sotto-domande, soluzione con passaggi, **rubrica** (§7), **modalità di correzione** (§F4), link alla teoria.

### F3 — Allenamento mirato
- L'utente sceglie: argomento(i) **oppure** tipologia d'esame (E1–E6), difficoltà, numero di esercizi.
- Modalità "**Punti deboli**": il sito sceglie gli argomenti con il tasso di errore più alto (dalle statistiche).
- Feedback immediato dopo ogni esercizio, con accesso alla teoria.
- L'allenamento copre **tutti** gli argomenti: le tipologie d'esame E1–E6 dall'MVP, gli argomenti P2 (codici, registri, contatori, interconnessione…) dalla Fase 6, come tipologie aggiuntive non d'esame.

### F4 — Inserimento e correzione delle soluzioni
Tre modalità per sotto-domanda:

| Modalità | Quando | Come |
|---|---|---|
| **Automatica (A)** | Risposta verificabile in modo deterministico | Il sito confronta la risposta con il motore di calcolo e assegna punteggio secondo la rubrica; mostra dove sta l'errore (es. "esponente corretto, mantissa errata al bit 3", "la tua SOP non è equivalente: differisce sui mintermini 5, 13", "equivalente ma non minima: 4 letterali in più"). |
| **Parziale (P)** | Alcune parti verificabili, altre no | Le parti verificabili sono corrette in automatico; le restanti vanno in autovalutazione. |
| **Autovalutazione (S)** | Disegni, passaggi algebrici, circuiti | Il sito mostra la soluzione completa e la **checklist della rubrica**: l'utente spunta gli errori commessi e il sito calcola il punteggio stimato. |

Inserimento previsto nella prima release:
- Numeri: campi testo (binario, esadecimale, decimale) con validazione formato; IEEE come 3 campi (segno, esponente, mantissa) o hex.
- Espressioni booleane: campo testo con sintassi tollerante (`a'`, `!a`, `~a`, `¬a`, `ab`, `a*b`, `a+b`, `a^b`, `NAND(a,b)`…) e **anteprima renderizzata** con soprassegno.
- Tavola di verità: griglia cliccabile 0/1/–.
- Forme canoniche: anche come lista indici (`Σm(1,3,5)`, `ΠM(...)`).
- Sintesi/analisi sequenziale (E1, E3): **input strutturato** dalla Fase 5 (automa come tabella di transizione con stati liberi, codifica, tabella stati futuri, tabella di eccitazione, equazioni per ogni ingresso FF e uscita) con correzione automatica; il circuito di E1 resta in autovalutazione.
- Circuiti: MUX (selettori + ingressi dati, anche reti di MUX), ROM (contenuto) e PLA (piani AND/OR) con input strutturato e verifica per simulazione dalla Fase 5; all-NAND / a porte: autovalutazione sul disegno.

Matrice di correggibilità per tipologia (prima release → fase successiva):

| Sotto-domanda | Prima release | Fase successiva |
|---|---|---|
| Conversioni di base, Ca2, overflow | A | — |
| IEEE 754: codifica/decodifica/hex/somma/differenza | A (anche passaggi intermedi: esponenti allineati, mantissa prima della normalizzazione) | — |
| Tavola di verità | A | — |
| Forme canoniche SOP/POS | A | — |
| SOP/POS minime | A (equivalenza + costo minimo in letterali/termini) | — |
| Semplificazione algebrica con passaggi | P (risultato A, passaggi S) | Verifica di ogni passaggio per equivalenza |
| All-NAND / all-NOR | A sull'espressione (equivalenza + solo NAND/NOR), S sul disegno | — |
| Espressione da circuito in figura (E4) | A | — |
| Realizzazione con MUX | S | **A (Fase 5)**: selettori + ingressi dati, simulazione e numero minimo di MUX |
| PLA / ROM | S | **A (Fase 5)**: piani AND/OR o contenuto ROM, simulazione |
| Analisi sequenziale (E3) | P (equazioni e tabella stati futuri A tramite griglia, automa S) | **A (Fase 5)** anche per automa (cella per cella, stati = codici) e sequenza più breve |
| Sintesi sequenziale (E1) | S | **A (Fase 5)**: automa verificato per **equivalenza** con quello di riferimento (indipendente da nomi/codifica degli stati), tabelle con errore propagato, equazioni per simulazione; circuito S |
| Minimizzazione di automi | P | **A (Fase 5)**: tabella triangolare, numero di stati e automa minimo (rubrica FSMMIN, solo allenamento) |

### F5 — Simulazione d'esame
- Contiene **solo le 6 tipologie d'esame E1…E6** (§3.1). Gli argomenti P2 (codici, registri, contatori, interconnessione…) compaiono solo nell'allenamento, mai nella simulazione.
- Genera una prova con 6 esercizi (E1…E6) e punteggi come negli appelli (es. 7/5/5/5/4/4 o 7/4/6/4/4/5), dalla banca + generatori, senza ripetere esercizi recenti.
- **Timer** configurabile (default 2 h 30 m, modificabile), con possibilità di pausa disattivabile.
- Opzione **DSA**: solo i primi 4 esercizi (o 3, configurabile).
- Durante la prova: nessun feedback, navigazione libera tra esercizi, salvataggio automatico.
- A fine prova: correzione automatica + autovalutazione guidata per le parti S, **voto stimato su 30**, dettaglio penalità per esercizio, link alla teoria per ogni errore. Indicazione "sufficiente" se ≥ 18.

### F6 — Ripasso errori
- Ogni sotto-domanda con punteggio < 100% genera una **voce di errore** con: esercizio, argomenti, tipo di errore (dalla rubrica), data.
- Coda di ripasso con ripetizione spaziata semplice (box di Leitner: 1 → 3 → 7 → 14 giorni).
- Il ripasso propone **un esercizio simile generato** (stesso tipo/argomento, dati diversi) oppure lo stesso esercizio della banca.
- Ogni voce ha il pulsante **"Teoria"** che apre la scheda relativa all'argomento/tipo di errore.

### F7 — Storico e statistiche (pagina dedicata)
- Storico di tutti i tentativi (allenamento, simulazioni, ripasso) con filtri.
- Statistiche: punteggio medio per tipologia E1–E6 e per argomento; andamento nel tempo dei voti simulati; argomenti più deboli; errori più frequenti per tipo (es. "bias IEEE errato" ×5); tempo medio per esercizio; ultimi errori con link a teoria e ripasso.
- **Esporta/importa** i dati in JSON (backup, cambio dispositivo) e **azzera dati** con conferma.

### F8 — Studio della teoria
- **Schede compatte** per argomento: definizioni, formule, procedure passo-passo, tabelle di riferimento (es. tabelle di eccitazione FF, intervalli Ca2, formato IEEE half), un esempio svolto **originale**, "errori tipici" collegati alla rubrica.
- Formato Markdown nel repo, rendering con supporto a notazione booleana (soprassegno) e formule.
- Indice, ricerca testuale, navigazione per area; ogni sezione ha un'ancora stabile (`#/teoria/num.ieee754/arrotondamento`).
- Riferimento alla fonte originale (es. "Slide: Lez. 11"; "Morris Mano, cap. 2") senza riprodurne il contenuto.
- **Strumenti interattivi** (opzionali, P2): convertitore IEEE half passo-passo, mappa di Karnaugh interattiva, generatore di tavola di verità.

### F9 — Accesso rapido teoria ↔ errori/domande
- In ogni esercizio: pulsante "Teoria" verso le schede dei suoi argomenti.
- In ogni criterio di penalità: link alla sezione di teoria che spiega quel punto (es. penalità "bit nascosto incluso" → `#/teoria/num.ieee754/codifica`).
- Nella pagina statistiche e in quella errori: per ogni argomento debole, link diretto alla teoria e a "Allenati su questo".

### F10 — Figure dei circuiti
- Gli esercizi di analisi (E3, E4) richiedono una figura: il sito genera **SVG** da una descrizione a netlist (porte, FF, MUX, PLA), sia per i generatori sia per la banca. Nessuna immagine estratta dai PDF.
- Layout leggibile (per livelli), simboli standard di porte, FF con eventuali ingressi set/reset.

## 6. Requisiti non funzionali

| ID | Requisito |
|---|---|
| NF1 | Prima apertura < 2 s su connessione 4G; bundle JS iniziale < 300 KB gzip. |
| NF2 | Funziona offline dopo la prima visita (PWA, fase successiva). |
| NF3 | Correttezza dei motori di calcolo coperta da test automatici (Vitest) eseguiti in CI prima di ogni deploy. |
| NF4 | Accessibilità di base: navigazione da tastiera, contrasto adeguato, tema chiaro/scuro. |
| NF5 | Dati utente versionati (`schemaVersion`) con migrazione, per non perdere lo storico agli aggiornamenti. |
| NF6 | Determinismo: ogni esercizio generato è riproducibile dal suo seed (necessario per storico e ripasso). |

## 7. Criteri di valutazione e penalità (stima)

> Non esistono criteri ufficiali nei materiali. I valori sotto sono **stime iniziali** del progetto, mostrate nel sito con l'etichetta "stima" e modificabili in un unico file di configurazione. Principi generali:
> - **Errore propagato** penalizzato una sola volta: se un passaggio successivo è coerente con un dato iniziale sbagliato, si toglie solo la penalità dell'errore originale.
> - **Risultato senza passaggi** (dove i passaggi sono richiesti): al massimo 50% dei punti della sotto-domanda.
> - **Vincolo di consegna violato** (FF diverso da quello richiesto, MUX non minimo, porte non ammesse): penalità dedicata, il resto è valutato normalmente.
> - Penalità percentuali riferite ai punti dell'esercizio; punteggio minimo dell'esercizio = 0.

### E1 — Sintesi sequenziale (7 pt)
| Parte | Peso | Errori tipici e penalità stimata |
|---|---|---|
| Automa (diagramma) | 3 pt | Condizione interpretata male (es. Ca2, pari/dispari, concordi) −1.5 · sovrapposizioni non gestite −1 · transizione errata −0.5 cad. (max −2) · uscita errata −0.5 cad. · stato mancante/ridondante non minimo −0.5 · modello Mealy/Moore incoerente −1 |
| Codifica stati e tabella stati futuri | 1 pt | Riga errata −0.25 cad. · codifica incoerente col diagramma −0.5 |
| Tabella di eccitazione dei FF | 1 pt | Tabella di eccitazione del FF sbagliata (es. JK/SR) −0.5 · combinazione vietata SR=11 usata −0.5 · FF diverso da quello richiesto −1 |
| Minimizzazione ed equazioni | 1 pt | Equazione non equivalente −0.5 cad. · non minima −0.25 cad. · don't care non sfruttati −0.25 |
| Circuito | 1 pt | Retroazione/clock mancanti −0.5 · componente richiesto non usato (ROM/PLA/porte) −0.5 · collegamenti incoerenti con le equazioni −0.5 |

### E2 — Sintesi combinatoria (4–7 pt; pesi in % dei punti)
| Parte | Peso | Errori tipici e penalità stimata |
|---|---|---|
| Codifica della specifica e tavola di verità | 35% | Riga errata −5% cad. (max −25%) · codifica ingressi errata (es. modulo e segno, ordine bit) −20% · don't care non individuati −5% |
| SOP minima | 25% | Non equivalente −15% · implicante non primo o ridondante −5% cad. · copertura non minima −10% |
| POS minima | 25% | Non equivalente −15% · letterali non complementati nella lettura degli zeri −10% · non minima −5% cad. |
| Realizzazione richiesta (MUX, NAND…) | 15% | Numero di MUX non minimo −5% · selettori/ingressi dati errati −10% · porte non ammesse −10% · contenuto ROM / piani PLA errati −10% cad. (max −15%) · prodotti PLA non minimi o non condivisi −5% |

### E3 — Analisi sequenziale (5–6 pt)
| Parte | Peso | Errori tipici e penalità stimata |
|---|---|---|
| Equazioni d'eccitazione e d'uscita | 25% | Equazione errata −10% cad. |
| Tabella degli stati futuri | 35% | Equazione caratteristica del FF errata (JK/T/SR) −15% · riga errata −5% cad. |
| Automa | 25% | Transizione/uscita errata −5% cad. · Mealy/Moore confusi −10% |
| Domanda aggiuntiva (sequenza più breve, stato iniziale, set/reset) | 15% | Stato iniziale dopo reset/set sbagliato −10% · sequenza non minima −5% · sequenza che non raggiunge lo stato −15% |

### E4 — Analisi combinatoria (3–6 pt)
| Parte | Peso | Errori tipici e penalità stimata |
|---|---|---|
| Espressione dal circuito (porte/PLA/MUX) | 30% | Porta letta male −10% cad. · uscita MUX/PLA letta male −15% |
| Trasformazione algebrica (SOP/canonica) | 30% | Teorema applicato male −10% cad. · passaggi saltati senza giustificazione −5% · forma richiesta non raggiunta −10% |
| Tavola di verità | 20% | Riga errata −5% cad. |
| Forma minima / realizzazione a 2 livelli | 20% | Non equivalente −15% · non minima −5% |

### E5 — IEEE 754 half-precision (4 pt)
| Parte | Peso | Errori tipici e penalità stimata |
|---|---|---|
| Codifica di X (decimale → IEEE/hex) | 1 pt | Bias errato (≠15) −0.5 · bit nascosto scritto in mantissa −0.5 · conversione parte frazionaria errata −0.5 · segno errato −0.25 · arrotondamento non applicato/errato −0.25 · hex errato −0.25 |
| Decodifica di Y (hex → IEEE → decimale) | 1 pt | Raggruppamento bit errato −0.25 · bias −0.5 · bit nascosto dimenticato −0.5 |
| Somma / differenza | 1.5 pt | Esponenti non allineati o shift sul numero sbagliato −0.75 · bit nascosto non considerato nell'allineamento −0.5 · sottrazione di mantisse senza gestione del segno −0.5 · rinormalizzazione mancante −0.5 · overflow/underflow non riconosciuto −0.5 |
| Risultato finale e verifica | 0.5 pt | Arrotondamento errato −0.25 · riconversione in decimale/hex errata −0.25 |

### E6 — Algebra di Boole (4–5 pt)
| Parte | Peso | Errori tipici e penalità stimata |
|---|---|---|
| Semplificazione con assiomi/teoremi | 40% | Teorema applicato in modo scorretto (es. De Morgan) −10% cad. · risultato non equivalente −20% · non semplificato fino alla forma minima −10% · uso della K-map quando sono richiesti i teoremi −15% |
| Forma canonica SOP/POS | 20% | Mintermine/maxtermine mancante o in più −5% cad. · confusione SOP/POS −15% |
| All-NAND / all-NOR | 40% (20%+20%) | Non equivalente −10% · porte non ammesse (AND/OR/NOT residui) −10% · NOT non realizzato con NAND/NOR −5% · forma non minima −5% |

### E6-bis — Complemento a 2 (4 pt)
| Parte | Peso | Errori tipici e penalità stimata |
|---|---|---|
| Interpretazione senza segno / Ca2 | 1 pt | Segno ignorato −0.5 · peso del bit più significativo errato −0.5 |
| Rappresentazione di Y su n bit | 1 pt | Opposto calcolato male (solo inversione, senza +1) −0.5 · numero di bit errato / fuori range non segnalato −0.5 |
| Somma e differenza | 1.5 pt | Errore di riporto −0.25 cad. · sottrazione non fatta come somma dell'opposto −0.25 |
| Overflow | 0.5 pt | Overflow non rilevato o rilevato col riporto invece che coi segni −0.5 |

### Minimizzazione di automi (FSMMIN, solo allenamento, 4 pt)
| Parte | Peso | Errori tipici e penalità stimata |
|---|---|---|
| Tabella triangolare e numero di stati | 60% | Coppia decisa male −10% cad. (max −40%) · numero di stati del minimo errato −20% |
| Automa minimo | 40% | Transizione errata −10% cad. · uscita errata −10% cad. · non minimo −20% · modello cambiato −20% |

## 8. Modello dati (sintesi)

> Implementazione effettiva: `src/engine/exercise.ts` (Exercise, ExercisePart con `fields`, `check`, `rubricPart`) e `src/storage/types.ts` (Attempt, ReviewItem, ExamSession, ExportFile; schema v2 dalla Fase 4 con lo store `exams` delle simulazioni). Lo schema qui sotto è quello di partenza.

```ts
type TopicId = string;                 // es. "num.ieee754.add"
type GradingMode = "auto" | "partial" | "self";

interface Exercise {
  id: string;                          // "bank:seq-001" oppure "gen:ieee-add:<seed>"
  examType: "E1"|"E2"|"E3"|"E4"|"E5"|"E6"|null;
  topics: TopicId[];
  difficulty: 1|2|3;
  points: number;
  statement: string;                   // Markdown
  figure?: CircuitNetlist;             // renderizzata in SVG
  parts: ExercisePart[];
}
interface ExercisePart {
  id: string; prompt: string;
  answerKind: "binary"|"hex"|"decimal"|"ieee"|"boolExpr"|"truthTable"|"mintermList"|"stateTable"|"freeText";
  grading: GradingMode;
  solution: SolutionStep[];            // passaggi mostrati
  rubric: RubricItem[];
  weight: number;                      // frazione dei punti dell'esercizio
}
interface RubricItem { id: string; label: string; penalty: number; theory: TopicId; anchor?: string; autoDetect?: string }

interface Attempt {                    // salvato in IndexedDB
  id: string; exerciseId: string; seed?: number; mode: "training"|"exam"|"review";
  examSessionId?: string; startedAt: string; durationSec: number;
  answers: Record<string, unknown>;
  result: { partId: string; score: number; max: number; errors: string[] /* RubricItem.id */ }[];
}
interface ReviewItem { exerciseRef: string; topic: TopicId; errorId: string; box: 1|2|3|4; dueAt: string }
```

## 9. Architettura tecnica

- **Frontend**: Vite + TypeScript + Preact, router a hash, CSS semplice (variabili CSS, tema chiaro/scuro).
- **Motori di dominio** (`src/engine/`, puro TS, senza dipendenze UI, testati):
  - `numbers`: conversioni di base, Ca1/Ca2, overflow, virgola fissa.
  - `ieee754`: half-precision encode/decode, somma/sottrazione con passaggi intermedi e arrotondamento.
  - `bool`: parser espressioni, AST, valutazione, tavola di verità, equivalenza, conversione SOP/POS, canoniche, NAND/NOR, conteggio costo.
  - `minimize`: Quine–McCluskey + copertura minima (≤ 6 variabili), K-map per visualizzazione.
  - `circuit`: netlist combinatoria/sequenziale, simulazione, renderer SVG.
  - `fsm`: Mealy/Moore, conversione, minimizzazione, equivalenza di automi, sequenza più breve (BFS), tabelle di eccitazione FF.
  - `grading`: applicazione della rubrica, rilevamento automatico del tipo di errore (es. bias sbagliato riconosciuto confrontando con varianti tipiche).
- **Contenuti** (`content/`): teoria in Markdown, banca esercizi in JSON/YAML, rubrica in un file di configurazione unico.
- **Persistenza**: IndexedDB (storico, tentativi) + localStorage (preferenze), con export/import JSON.
- **CI/CD**: GitHub Actions → lint, test, build, controllo copyright (nessun `.pdf`/estratto vietato), deploy su Pages.

## 10. Fuori ambito (prima release)
- Account utente, sincronizzazione cloud, classifiche.
- Editor grafico di circuiti (eventuale fase finale opzionale).
- Correzione di testo libero con IA.
- Contenuti del modulo "Architettura degli Elaboratori 2".

## 11. Rischi e questioni aperte

| # | Tema | Dettaglio | Proposta |
|---|---|---|---|
| Q1 | **Arrotondamento IEEE** | Gli esami (fonte principale) chiedono di arrotondare "se necessario" (es. 04/02/2026). Arrotondamento al pari più vicino e troncamento danno risultati diversi (es. −18,76 → `0xCCB1` vs `0xCCB0`). | **Deciso**: round-to-nearest-even come risposta corretta; il troncamento è riconosciuto come errore tipico "arrotondamento non applicato" (−0.25). Nessuna informazione ulteriore dalla docente. |
| Q2 | Durata dell'esame | Non indicata nei PDF. | **Deciso**: timer configurabile, default 2 h 30 m. |
| Q8 | Convenzione ordine dei bit / nomi variabili nelle tavole | Diverse tra slide ed esami. | Mostrare sempre l'ordine delle variabili nell'intestazione; accettare espressioni equivalenti indipendentemente dai nomi. |
| Q4 | Penalità stimate | Possono divergere dalla correzione reale; per ora nessuna indicazione dalla docente. | Etichetta "stima" ben visibile; valori centralizzati e aggiornabili. |
| Q5 | Perdita dati browser | Cancellazione cache = perdita storico. | Export/import JSON e promemoria di backup. |
| Q6 | Copyright esercizi | Rischio di varianti troppo simili agli originali. | Regola: cambiare contesto, dati e formulazione; checklist in revisione; nessun copia-incolla dai PDF. |
| Q7 | IEEE 754 assente dalle slide | Teoria da scrivere da zero. | Scheda dedicata con esempi originali, verificati dai test del motore. |

## 12. Metriche di successo
- Copertura: tutte le 6 tipologie d'esame allenabili prima della sessione.
- Correttezza: 0 errori noti nei motori (test di riferimento verdi).
- Uso: almeno 3 simulazioni complete prima dell'appello; voto stimato in crescita.
- Utilità del ripasso: tasso di errore sugli argomenti ripassati in calo nelle simulazioni successive.
