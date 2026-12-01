// Progressive hints (3 levels) derived purely from Exercise + ExercisePart metadata.

import type { Exercise, ExercisePart } from './exercise';

function methodHint(part: ExercisePart): string {
  const c = part.check;
  if (!c) {
    return 'Procedi per passi intermedi ordinati: scrivi ogni tabella o espressione parziale prima del risultato finale.';
  }
  switch (c.kind) {
    case 'convert':
      return 'Usa le divisioni successive (per la parte intera) e i pesi posizionali (per leggere in base 10 o convertire in esadecimale/ottale).';
    case 'ca2Interpret':
    case 'ca2Represent':
    case 'ca2Operation':
    case 'ca2Overflow':
      return 'Verifica prima l’intervallo [-2^(n-1), 2^(n-1)-1]. Per i negativi inverti i bit e somma 1; controlla l’overflow confrontando c_in(MSB) e c_out(MSB).';
    case 'halfEncode':
    case 'halfDecode':
      return 'Ricorda il formato binary16 (1 segno + 5 esponente con bias 15 + 10 mantissa con bit nascosto 1) e la regola RNE sui bit G, R, S.';
    case 'halfOperation':
      return 'Porta entrambi i numeri nella forma 1,M × 2^E, allinea all’esponente maggiore spostando l’altra mantissa a destra, poi somma/sottrai e ri-normalizza.';
    case 'truthTable':
      return 'Valuta la specifica o il circuito riga per riga in ordine binario (0…2^n−1); segna don’t care (–) dove l’ingresso è impossibile.';
    case 'minimalSop':
      return 'Copri tutti gli 1 sulla mappa di Karnaugh (usando i – solo per allargare gruppi di potenza di 2) scegliendo i rettangoli toroidali più grandi.';
    case 'minimalPos':
      return 'Copri tutti gli 0 sulla mappa di Karnaugh e leggi ogni gruppo come somma con i bit complementati (0→v, 1→v′).';
    case 'canonical':
      return 'Nella prima forma canonica (Σm) elenca le righe con uscita 1; nella seconda (ΠM) quelle con uscita 0.';
    case 'onlyGates':
      return `Parti dalla forma minima (${c.op === 'nand' ? 'SOP → doppia negazione → NAND' : 'POS → doppia negazione → NOR'}) e sostituisci ogni x′ con ${c.op.toUpperCase()}(x, x).`;
    case 'simplified':
      return 'Elimina prima le negazioni composte con De Morgan, poi applica adiacenza, assorbimento (x + x′y = x + y) e consenso.';
    case 'automaton':
      return 'Fissa lo stato iniziale e controlla che da ogni stato escano transizioni per tutti gli ingressi; in Mealy l’uscita sta sull’arco, in Moore sullo stato.';
    case 'seqTable':
    case 'seqExcitation':
    case 'seqEquations':
      return 'Confronta ogni transizione y→y+ con la tabella di eccitazione del flip-flop (D=Y, T=y⊕Y, JK: 0→0 è 0–, 0→1 è 1–, 1→0 è –1, 1→1 è –0).';
    case 'shortestSequence':
      return 'Parti dallo stato di reset/iniziale ed esplora gli stati raggiunti a distanza 1, poi 2, poi 3 (BFS a strati) per trovare il cammino minimo.';
    case 'fsmMinimize':
      return 'Nella tabella triangolare segna X se le uscite (o stati di arrivo) sono già distinguibili, altrimenti annota la coppia dipendente.';
    case 'muxRealization':
      return 'Espandi per Shannon sulle variabili di selezione: leggi le coppie/righe della tavola per determinare d0, d1, …';
    case 'romRealization':
      return 'La ROM memorizza esattamente la tavola di verità sulle righe corrispondenti alle combinazioni degli ingressi d’indirizzo.';
    case 'plaRealization':
      return 'Cerca prodotti comuni tra le diverse uscite per minimizzare il numero totale di righe nel piano AND.';
    case 'registerChain':
      return 'Ricorda: FF1 è il bit più a sinistra (MSB); destra sposta FF i → FF i+1, sinistra FF i → FF i-1.';
    case 'values':
    case 'equivalent':
    case 'equivalentEach':
      return 'Procedi per sostituzione ordinata passo dopo passo sui valori binari o sulle funzioni indicate nell’enunciato.';
  }
}

function stepHint(part: ExercisePart): string | null {
  const first = part.solution[0];
  if (!first) return null;
  if (part.solution.length >= 2) {
    return `Avvio (${first.label}): ${first.value}${first.note ? ` — ${first.note}` : ''}`;
  }
  return first.note
    ? `Suggerimento sul primo passo (${first.label}): ${first.note}`
    : `Controlla con attenzione la sezione: ${first.label}.`;
}

function shapeHint(ex: Exercise, part: ExercisePart): string {
  const specs: string[] = [];
  for (const f of part.fields) {
    if (f.kind === 'bits') specs.push(`"${f.label}" richiede esattamente ${f.bits} bit`);
    else if (f.kind === 'truthTable')
      specs.push(`la tavola ha ${1 << f.vars.length} righe su ${f.vars.join(', ')}`);
    else if (f.kind === 'boolExpr')
      specs.push(`"${f.label}" usa solo le variabili ${f.vars.join(', ')}`);
    else if (f.kind === 'sequence')
      specs.push(`ogni simbolo della sequenza ha larghezza ${f.width} bit`);
  }
  if (part.check?.kind === 'muxRealization' && part.check.minMux !== undefined) {
    specs.push(`bastano al massimo ${part.check.minMux} MUX`);
  }
  if (part.check?.kind === 'plaRealization' && part.check.minProducts !== undefined) {
    specs.push(`bastano ${part.check.minProducts} prodotti nel piano AND`);
  }
  if (!specs.length && ex.topics.length) {
    return `Controlla il formato richiesto e rivedi gli argomenti collegati nella Teoria (${part.fields.length} camp${part.fields.length === 1 ? 'o' : 'i'}).`;
  }
  return `Controllo formato e vincoli: ${specs.join('; ')}.`;
}

/** Up to 3 progressive, non-spoiling hints for an exercise part. */
export function progressiveHints(ex: Exercise, part: ExercisePart): string[] {
  const out = [methodHint(part)];
  const s = stepHint(part);
  if (s) out.push(s);
  out.push(shapeHint(ex, part));
  return out;
}
