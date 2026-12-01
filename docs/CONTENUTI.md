# Formato dei contenuti (teoria, banca esercizi)

Regole per chi scrive contenuti in `content/` (anche i subagent `content-writer`). Copyright e fonti: vedi `CLAUDE.md`.

## Tassonomia

`content/topics.ts` elenca argomenti (ID stabili), schede (`CARDS`) e, per ogni argomento, la scheda e l'**ancora** della sezione che lo spiega. Gli ID non si rinominano (sono salvati nei tentativi): al più si aggiungono. La rubrica (`content/rubric.ts`) collega ogni errore a un argomento → ancora (UAC-RUB-1, UAC-THE-4).

## Schede di teoria — `content/theory/<id-scheda>.md`

Una scheda per ogni `CARDS[].id` (es. `num.ieee754.md`). Struttura obbligatoria (UAC-THE-1):

```markdown
# Titolo della scheda

> Fonti: Slide Lez. 4 (Gorla 2014); esami Massini 2025–2026, tipologia E5.

Sintesi: 3–6 righe su cosa serve sapere per lo scritto.

## Sezione {#ancora}
Procedure passo-passo (liste numerate), tabelle di riferimento.

### Esempio svolto {#esempio-codifica}
Esempio ORIGINALE (dati diversi da slide ed esami), passaggi completi.

## Errori tipici {#errori-tipici}
Un punto per errore, con lo stesso nome usato nella rubrica e la penalità stimata.
```

- **Ancore**: `{#ancora}` in fondo al titolo `##`/`###`, in kebab-case senza accenti. Devono esistere tutte le ancore che `topics.ts` assegna alla scheda (un test lo verifica); se ne possono aggiungere altre.
- **Link interni**: `[testo](#/teoria/<id-scheda>/<ancora>)` (router a hash: mai `#ancora` da solo).
- **Espressioni booleane**: in codice inline con prefisso `b:`, es. `` `b:(ab)' + c'd` `` → resa con soprassegni. Sintassi = quella del parser (`a'`, `!a`, `ab`, `a*b`, `a+b`, `a^b`, `NAND(a,b)`…).
- **Figure**: un blocco di codice recintato ```` ```netlist ```` con il JSON di un `Netlist` (`src/engine/types.ts`) viene disegnato come schema SVG; ```` ```fsm ```` con il JSON di un `Fsm` come diagramma degli stati. Il test della scheda verifica ogni blocco (`validateNetlist` vuoto). Mai immagini dei PDF.
- **Formule**: niente LaTeX. Unicode (×, ·, ≤, ≥, −, ², ⁻¹, Σ, Π) e, per esponenti complessi, `<sup>`/`<sub>` (unico HTML ammesso).
- Markdown supportato: titoli, paragrafi, **grassetto**, *corsivo*, liste, tabelle GFM, codice inline e a blocchi, citazioni, link.
- **Valori verificati** (UAC-THE-6, CLAUDE.md regola 3): ogni scheda ha un test `content/theory/<id-scheda>.test.ts` che importa il Markdown con `?raw` e, per ogni numero degli esempi, lo ricalcola con `src/engine/` e verifica che compaia nel testo (`expect(md).toContain(encodeHalf(-9.375).hex)`). Il test generale `content/theory/theory.test.ts` controlla struttura e ancore.

## Banca esercizi — `content/bank/<area>.ts`

File TypeScript che esportano un array di `BankExercise` (`content/bank/types.ts`): un `Exercise` (`src/engine/exercise.ts`) più metadati di originalità. Le soluzioni non si scrivono a mano: si costruiscono con i builder di `src/generators/` (es. `buildSynthesis` per la sintesi combinatoria da specifica), che calcolano tavola, forme minime e passaggi col motore.

- Builder: `buildSynthesis` (E2; campo facoltativo `realization` = schema MUX/ROM/PLA verificato sulla tavola, parte in autovalutazione), `buildSeqSynthesis` (E1: dall'automa progettato, codifica e tipi di FF calcola tabelle, eccitazioni, equazioni minime e circuito, e verifica che il circuito realizzi l'automa).
- `id`: `bank:<area>-<nn>` (es. `bank:e2-07`), stabile.
- Contesto, dati e regole **diversi** dagli esami (niente parcheggi/tariffe con le stesse fasce, ecc.).
- `originality: 'pending'` finché `originality-check` non lo approva, poi `'ok'`; `inspiredBy`: tipologia ispiratrice (es. "tipologia E2, esame 06/2026"), mai testo copiato.
- Ogni esercizio passa `validateExercise` (test `content/bank/bank.test.ts`): risposta modello corretta a pieni punti.
