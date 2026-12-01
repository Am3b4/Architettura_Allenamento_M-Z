// Rubrica di correzione centralizzata (PRD §7). Unico punto in cui sono definiti pesi e
// penalità: modificare qui si riflette su tutti gli esercizi del tipo (UAC-RUB-2).
// Tutti i valori sono STIME del progetto, non criteri ufficiali della docente.
// unit 'points': pesi e penalità in punti riferiti a `points` (scalati se l'esercizio vale
// diversamente); unit 'percent': in percentuale dei punti dell'esercizio.

import type { ExamRubric } from '../src/engine/grading';

const E1: ExamRubric = {
  id: 'E1',
  title: 'Sintesi sequenziale',
  unit: 'points',
  points: 7,
  parts: [
    {
      id: 'automa',
      label: 'Automa (diagramma)',
      weight: 3,
      items: [
        {
          id: 'e1.aut.condition',
          label: 'Condizione interpretata male (es. Ca2, pari/dispari, concordi)',
          penalty: 1.5,
          theory: 'seq.synth',
        },
        {
          id: 'e1.aut.overlap',
          label: 'Sovrapposizioni non gestite',
          penalty: 1,
          theory: 'seq.synth',
        },
        {
          id: 'e1.aut.transition',
          label: 'Transizione errata',
          penalty: 0.5,
          perOccurrence: true,
          max: 2,
          theory: 'fsm.mealy',
        },
        {
          id: 'e1.aut.output',
          label: 'Uscita errata',
          penalty: 0.5,
          perOccurrence: true,
          theory: 'fsm.mealy',
        },
        {
          id: 'e1.aut.states',
          label: 'Stato mancante o ridondante (automa non minimo)',
          penalty: 0.5,
          theory: 'fsm.min',
        },
        {
          id: 'e1.aut.model',
          label: 'Modello Mealy/Moore incoerente',
          penalty: 1,
          theory: 'fsm.moore',
        },
      ],
    },
    {
      id: 'tabella',
      label: 'Codifica degli stati e tabella degli stati futuri',
      weight: 1,
      items: [
        {
          id: 'e1.tab.row',
          label: 'Riga errata',
          penalty: 0.25,
          perOccurrence: true,
          theory: 'seq.synth',
        },
        {
          id: 'e1.tab.encoding',
          label: 'Codifica incoerente col diagramma',
          penalty: 0.5,
          theory: 'seq.synth',
        },
      ],
    },
    {
      id: 'eccitazione',
      label: 'Tabella di eccitazione dei FF',
      weight: 1,
      items: [
        {
          id: 'e1.exc.table',
          label: 'Tabella di eccitazione del FF sbagliata (es. JK/SR)',
          penalty: 0.5,
          theory: 'ff.excit',
        },
        {
          id: 'e1.exc.sr11',
          label: 'Combinazione vietata SR = 11 usata',
          penalty: 0.5,
          theory: 'ff.excit',
        },
        {
          id: 'e1.exc.wrongff',
          label: 'FF diverso da quello richiesto',
          penalty: 1,
          theory: 'ff.excit',
        },
      ],
    },
    {
      id: 'equazioni',
      label: 'Minimizzazione ed equazioni',
      weight: 1,
      items: [
        {
          id: 'e1.eq.notequiv',
          label: 'Equazione non equivalente',
          penalty: 0.5,
          perOccurrence: true,
          theory: 'min.kmap',
        },
        {
          id: 'e1.eq.notmin',
          label: 'Equazione non minima',
          penalty: 0.25,
          perOccurrence: true,
          theory: 'min.kmap',
        },
        { id: 'e1.eq.dc', label: "Don't care non sfruttati", penalty: 0.25, theory: 'min.dc' },
      ],
    },
    {
      id: 'circuito',
      label: 'Circuito',
      weight: 1,
      items: [
        {
          id: 'e1.circ.feedback',
          label: 'Retroazione o clock mancanti',
          penalty: 0.5,
          theory: 'seq.synth',
        },
        {
          id: 'e1.circ.component',
          label: 'Componente richiesto non usato (ROM/PLA/porte)',
          penalty: 0.5,
          theory: 'msi.rom',
        },
        {
          id: 'e1.circ.wiring',
          label: 'Collegamenti incoerenti con le equazioni',
          penalty: 0.5,
          theory: 'seq.synth',
        },
      ],
    },
  ],
};

const E2: ExamRubric = {
  id: 'E2',
  title: 'Sintesi combinatoria',
  unit: 'percent',
  points: 6,
  parts: [
    {
      id: 'tavola',
      label: 'Codifica della specifica e tavola di verità',
      weight: 35,
      items: [
        {
          id: 'e2.tt.row',
          label: 'Riga errata',
          penalty: 5,
          perOccurrence: true,
          max: 25,
          theory: 'comb.synth',
        },
        {
          id: 'e2.tt.encoding',
          label: 'Codifica degli ingressi errata (es. modulo e segno, ordine dei bit)',
          penalty: 20,
          theory: 'comb.synth',
        },
        { id: 'e2.tt.dc', label: "Don't care non individuati", penalty: 5, theory: 'min.dc' },
      ],
    },
    {
      id: 'sop',
      label: 'SOP minima',
      weight: 25,
      items: [
        { id: 'e2.sop.notequiv', label: 'SOP non equivalente', penalty: 15, theory: 'min.sop' },
        {
          id: 'e2.sop.nonprime',
          label: 'Implicante non primo o ridondante',
          penalty: 5,
          perOccurrence: true,
          theory: 'min.sop',
        },
        { id: 'e2.sop.cover', label: 'Copertura non minima', penalty: 10, theory: 'min.sop' },
      ],
    },
    {
      id: 'pos',
      label: 'POS minima',
      weight: 25,
      items: [
        { id: 'e2.pos.notequiv', label: 'POS non equivalente', penalty: 15, theory: 'min.pos' },
        {
          id: 'e2.pos.literals',
          label: 'Letterali non complementati nella lettura degli zeri',
          penalty: 10,
          theory: 'min.pos',
        },
        {
          id: 'e2.pos.notmin',
          label: 'POS non minima',
          penalty: 5,
          perOccurrence: true,
          theory: 'min.pos',
        },
      ],
    },
    {
      id: 'realizzazione',
      label: 'Realizzazione richiesta (MUX, NAND…)',
      weight: 15,
      items: [
        {
          id: 'e2.real.muxcount',
          label: 'Numero di MUX non minimo',
          penalty: 5,
          theory: 'msi.mux',
        },
        {
          id: 'e2.real.muxinputs',
          label: 'Selettori o ingressi dati errati',
          penalty: 10,
          theory: 'msi.mux',
        },
        { id: 'e2.real.gates', label: 'Porte non ammesse', penalty: 10, theory: 'bool.nand' },
        {
          id: 'e2.real.content',
          label: 'Contenuto della ROM o piani della PLA errati',
          penalty: 10,
          perOccurrence: true,
          max: 15,
          theory: 'msi.rom',
        },
        {
          id: 'e2.real.products',
          label: 'Prodotti della PLA non minimi o non condivisi',
          penalty: 5,
          theory: 'msi.pla',
        },
      ],
    },
  ],
};

const E3: ExamRubric = {
  id: 'E3',
  title: 'Analisi sequenziale',
  unit: 'percent',
  points: 6,
  parts: [
    {
      id: 'equazioni',
      label: "Equazioni d'eccitazione e d'uscita",
      weight: 25,
      items: [
        {
          id: 'e3.eq.wrong',
          label: 'Equazione errata',
          penalty: 10,
          perOccurrence: true,
          theory: 'seq.analysis',
        },
      ],
    },
    {
      id: 'tabella',
      label: 'Tabella degli stati futuri',
      weight: 35,
      items: [
        {
          id: 'e3.tab.charff',
          label: 'Equazione caratteristica del FF errata (JK/T/SR)',
          penalty: 15,
          theory: 'ff.char',
        },
        {
          id: 'e3.tab.row',
          label: 'Riga errata',
          penalty: 5,
          perOccurrence: true,
          theory: 'seq.analysis',
        },
      ],
    },
    {
      id: 'automa',
      label: 'Automa',
      weight: 25,
      items: [
        {
          id: 'e3.aut.transition',
          label: 'Transizione o uscita errata',
          penalty: 5,
          perOccurrence: true,
          theory: 'fsm.mealy',
        },
        { id: 'e3.aut.model', label: 'Mealy/Moore confusi', penalty: 10, theory: 'fsm.moore' },
      ],
    },
    {
      id: 'domanda',
      label: 'Domanda aggiuntiva (sequenza più breve, stato iniziale, set/reset)',
      weight: 15,
      items: [
        {
          id: 'e3.q.initial',
          label: 'Stato iniziale dopo reset/set sbagliato',
          penalty: 10,
          theory: 'ff.setreset',
        },
        {
          id: 'e3.q.notshortest',
          label: 'Sequenza non minima',
          penalty: 5,
          theory: 'seq.shortest',
        },
        {
          id: 'e3.q.unreached',
          label: 'La sequenza non raggiunge lo stato',
          penalty: 15,
          theory: 'seq.shortest',
        },
      ],
    },
  ],
};

const E4: ExamRubric = {
  id: 'E4',
  title: 'Analisi combinatoria',
  unit: 'percent',
  points: 4,
  parts: [
    {
      id: 'espressione',
      label: 'Espressione dal circuito (porte/PLA/MUX)',
      weight: 30,
      items: [
        {
          id: 'e4.expr.gate',
          label: 'Porta letta male',
          penalty: 10,
          perOccurrence: true,
          theory: 'comb.analysis',
        },
        { id: 'e4.expr.msi', label: 'Uscita MUX/PLA letta male', penalty: 15, theory: 'msi.pla' },
      ],
    },
    {
      id: 'algebra',
      label: 'Trasformazione algebrica (SOP/canonica)',
      weight: 30,
      items: [
        {
          id: 'e4.alg.theorem',
          label: 'Teorema applicato male',
          penalty: 10,
          perOccurrence: true,
          theory: 'bool.alg',
        },
        {
          id: 'e4.alg.skipped',
          label: 'Passaggi saltati senza giustificazione',
          penalty: 5,
          theory: 'bool.alg',
        },
        {
          id: 'e4.alg.form',
          label: 'Forma richiesta non raggiunta',
          penalty: 10,
          theory: 'bool.canon',
        },
      ],
    },
    {
      id: 'tavola',
      label: 'Tavola di verità',
      weight: 20,
      items: [
        {
          id: 'e4.tt.row',
          label: 'Riga errata',
          penalty: 5,
          perOccurrence: true,
          theory: 'comb.analysis',
        },
      ],
    },
    {
      id: 'minima',
      label: 'Forma minima / realizzazione a 2 livelli',
      weight: 20,
      items: [
        { id: 'e4.min.notequiv', label: 'Non equivalente', penalty: 15, theory: 'min.sop' },
        { id: 'e4.min.notmin', label: 'Non minima', penalty: 5, theory: 'min.sop' },
      ],
    },
  ],
};

const E5: ExamRubric = {
  id: 'E5',
  title: 'IEEE 754 half-precision',
  unit: 'points',
  points: 4,
  parts: [
    {
      id: 'codifica',
      label: 'Codifica di X (decimale → IEEE/hex)',
      weight: 1,
      items: [
        {
          id: 'e5.enc.bias',
          label: 'Bias errato (≠ 15)',
          penalty: 0.5,
          theory: 'num.ieee754.encode',
        },
        {
          id: 'e5.enc.hidden',
          label: 'Bit nascosto scritto in mantissa',
          penalty: 0.5,
          theory: 'num.ieee754.encode',
        },
        {
          id: 'e5.enc.fraction',
          label: 'Conversione della parte frazionaria errata',
          penalty: 0.5,
          theory: 'num.fixed',
        },
        { id: 'e5.enc.sign', label: 'Segno errato', penalty: 0.25, theory: 'num.ieee754.encode' },
        {
          id: 'e5.enc.round',
          label: 'Arrotondamento non applicato o errato',
          penalty: 0.25,
          theory: 'num.ieee754.round',
        },
        {
          id: 'e5.enc.hex',
          label: 'Conversione in esadecimale errata',
          penalty: 0.25,
          theory: 'num.ieee754.hex',
        },
      ],
    },
    {
      id: 'decodifica',
      label: 'Decodifica di Y (hex → IEEE → decimale)',
      weight: 1,
      items: [
        {
          id: 'e5.dec.grouping',
          label: 'Raggruppamento dei bit errato',
          penalty: 0.25,
          theory: 'num.ieee754.hex',
        },
        { id: 'e5.dec.bias', label: 'Bias errato', penalty: 0.5, theory: 'num.ieee754.decode' },
        {
          id: 'e5.dec.hidden',
          label: 'Bit nascosto dimenticato',
          penalty: 0.5,
          theory: 'num.ieee754.decode',
        },
      ],
    },
    {
      id: 'operazione',
      label: 'Somma / differenza',
      weight: 1.5,
      items: [
        {
          id: 'e5.op.align',
          label: 'Esponenti non allineati o shift sul numero sbagliato',
          penalty: 0.75,
          theory: 'num.ieee754.add',
        },
        {
          id: 'e5.op.hidden',
          label: "Bit nascosto non considerato nell'allineamento",
          penalty: 0.5,
          theory: 'num.ieee754.add',
        },
        {
          id: 'e5.op.sign',
          label: 'Sottrazione di mantisse senza gestione del segno',
          penalty: 0.5,
          theory: 'num.ieee754.add',
        },
        {
          id: 'e5.op.normalize',
          label: 'Rinormalizzazione mancante',
          penalty: 0.5,
          theory: 'num.ieee754.add',
        },
        {
          id: 'e5.op.overflow',
          label: 'Overflow/underflow non riconosciuto',
          penalty: 0.5,
          theory: 'num.ieee754.special',
        },
      ],
    },
    {
      id: 'risultato',
      label: 'Risultato finale e verifica',
      weight: 0.5,
      items: [
        {
          id: 'e5.res.round',
          label: 'Arrotondamento errato',
          penalty: 0.25,
          theory: 'num.ieee754.round',
        },
        {
          id: 'e5.res.convert',
          label: 'Riconversione in decimale/hex errata',
          penalty: 0.25,
          theory: 'num.ieee754.hex',
        },
      ],
    },
  ],
};

const E6: ExamRubric = {
  id: 'E6',
  title: 'Algebra di Boole',
  unit: 'percent',
  points: 4,
  parts: [
    {
      id: 'semplificazione',
      label: 'Semplificazione con assiomi e teoremi',
      weight: 40,
      items: [
        {
          id: 'e6.simp.theorem',
          label: 'Teorema applicato in modo scorretto (es. De Morgan)',
          penalty: 10,
          perOccurrence: true,
          theory: 'bool.alg',
        },
        {
          id: 'e6.simp.notequiv',
          label: 'Risultato non equivalente',
          penalty: 20,
          theory: 'bool.alg',
        },
        {
          id: 'e6.simp.notmin',
          label: 'Non semplificato fino alla forma minima',
          penalty: 10,
          theory: 'bool.alg',
        },
        {
          id: 'e6.simp.kmap',
          label: 'Uso della K-map quando sono richiesti i teoremi',
          penalty: 15,
          theory: 'bool.alg',
        },
      ],
    },
    {
      id: 'canonica',
      label: 'Forma canonica SOP/POS',
      weight: 20,
      items: [
        {
          id: 'e6.can.term',
          label: 'Mintermine/maxtermine mancante o in più',
          penalty: 5,
          perOccurrence: true,
          theory: 'bool.canon',
        },
        { id: 'e6.can.confused', label: 'Confusione SOP/POS', penalty: 15, theory: 'bool.canon' },
      ],
    },
    {
      id: 'nand',
      label: 'All-NAND',
      weight: 20,
      items: [
        { id: 'e6.nand.notequiv', label: 'Non equivalente', penalty: 10, theory: 'bool.nand' },
        {
          id: 'e6.nand.gates',
          label: 'Porte non ammesse (AND/OR/NOT residui)',
          penalty: 10,
          theory: 'bool.nand',
        },
        {
          id: 'e6.nand.not',
          label: 'NOT non realizzato con NAND',
          penalty: 5,
          theory: 'bool.nand',
        },
        { id: 'e6.nand.notmin', label: 'Forma non minima', penalty: 5, theory: 'bool.nand' },
      ],
    },
    {
      id: 'nor',
      label: 'All-NOR',
      weight: 20,
      items: [
        { id: 'e6.nor.notequiv', label: 'Non equivalente', penalty: 10, theory: 'bool.nor' },
        {
          id: 'e6.nor.gates',
          label: 'Porte non ammesse (AND/OR/NOT residui)',
          penalty: 10,
          theory: 'bool.nor',
        },
        { id: 'e6.nor.not', label: 'NOT non realizzato con NOR', penalty: 5, theory: 'bool.nor' },
        { id: 'e6.nor.notmin', label: 'Forma non minima', penalty: 5, theory: 'bool.nor' },
      ],
    },
  ],
};

const E6_CA2: ExamRubric = {
  id: 'E6-ca2',
  title: 'Complemento a 2',
  unit: 'points',
  points: 4,
  parts: [
    {
      id: 'interpretazione',
      label: 'Interpretazione senza segno / Ca2',
      weight: 1,
      items: [
        { id: 'ca2.int.sign', label: 'Segno ignorato', penalty: 0.5, theory: 'num.ca2.range' },
        {
          id: 'ca2.int.msb',
          label: 'Peso del bit più significativo errato',
          penalty: 0.5,
          theory: 'num.ca2.range',
        },
      ],
    },
    {
      id: 'rappresentazione',
      label: 'Rappresentazione di Y su n bit',
      weight: 1,
      items: [
        {
          id: 'ca2.rep.noplus1',
          label: 'Opposto calcolato male (solo inversione, senza +1)',
          penalty: 0.5,
          theory: 'num.ca2.neg',
        },
        {
          id: 'ca2.rep.range',
          label: 'Numero di bit errato o fuori intervallo non segnalato',
          penalty: 0.5,
          theory: 'num.ca2.range',
        },
      ],
    },
    {
      id: 'operazioni',
      label: 'Somma e differenza',
      weight: 1.5,
      items: [
        {
          id: 'ca2.op.carry',
          label: 'Errore di riporto',
          penalty: 0.25,
          perOccurrence: true,
          theory: 'num.ca2.add',
        },
        {
          id: 'ca2.op.sub',
          label: "Sottrazione non fatta come somma dell'opposto",
          penalty: 0.25,
          theory: 'num.ca2.add',
        },
      ],
    },
    {
      id: 'overflow',
      label: 'Overflow',
      weight: 0.5,
      items: [
        {
          id: 'ca2.ovf.missed',
          label: 'Overflow non rilevato o rilevato col riporto invece che coi segni',
          penalty: 0.5,
          theory: 'num.ca2.overflow',
        },
      ],
    },
  ],
};

/** Esercizi di allenamento fuori dalle tipologie d'esame: conversioni tra basi. */
const CONV: ExamRubric = {
  id: 'CONV',
  title: 'Conversioni tra basi',
  unit: 'percent',
  points: 2,
  parts: [
    {
      id: 'conversione',
      label: 'Conversioni',
      weight: 100,
      items: [
        {
          id: 'conv.order',
          label: 'Cifre in ordine inverso (resti letti dal primo all’ultimo)',
          penalty: 50,
          theory: 'num.base.convert',
        },
        {
          id: 'conv.calc',
          label: 'Errore di calcolo in una cifra',
          penalty: 25,
          perOccurrence: true,
          theory: 'num.base.convert',
        },
        {
          id: 'conv.group',
          label: 'Raggruppamento dei bit errato (4 per esadecimale, 3 per ottale)',
          penalty: 25,
          theory: 'num.base.convert',
        },
      ],
    },
  ],
};

/** Rubriche per tipologia d'esame (E6-ca2 = variante "Complemento a 2" di E6) e di allenamento. */
const FSMMIN: ExamRubric = {
  id: 'FSMMIN',
  title: 'Minimizzazione di automi',
  unit: 'percent',
  points: 4,
  parts: [
    {
      id: 'tabella',
      label: 'Tabella triangolare e numero di stati',
      weight: 60,
      items: [
        {
          id: 'fmin.cell',
          label: 'Coppia di stati decisa male nella tabella triangolare',
          penalty: 10,
          perOccurrence: true,
          max: 40,
          theory: 'fsm.min',
        },
        {
          id: 'fmin.count',
          label: 'Numero di stati dell’automa minimo errato',
          penalty: 20,
          theory: 'fsm.min',
        },
      ],
    },
    {
      id: 'automa',
      label: 'Automa minimo',
      weight: 40,
      items: [
        {
          id: 'fmin.aut.transition',
          label: 'Transizione errata',
          penalty: 10,
          perOccurrence: true,
          theory: 'fsm.min',
        },
        {
          id: 'fmin.aut.output',
          label: 'Uscita errata',
          penalty: 10,
          perOccurrence: true,
          theory: 'fsm.min',
        },
        {
          id: 'fmin.aut.states',
          label: 'Automa non minimo (stati equivalenti non fusi)',
          penalty: 20,
          theory: 'fsm.min',
        },
        {
          id: 'fmin.aut.model',
          label: 'Modello Mealy/Moore cambiato',
          penalty: 20,
          theory: 'fsm.moore',
        },
      ],
    },
  ],
};

export const RUBRICS = { E1, E2, E3, E4, E5, E6, 'E6-ca2': E6_CA2, CONV, FSMMIN } satisfies Record<
  string,
  ExamRubric
>;

export type RubricId = keyof typeof RUBRICS;

/** Le penalità sono stime del progetto (PRD §7): da mostrare con l'etichetta "stima". */
export const RUBRIC_IS_ESTIMATE = true;
