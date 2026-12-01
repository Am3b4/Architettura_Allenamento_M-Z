// Tassonomia degli argomenti (PRD F1): la "colla" tra esercizi, rubrica, statistiche e teoria.
// Ogni argomento ha un ID stabile (salvato nei tentativi: non rinominare, al più aggiungere)
// e punta a una scheda di teoria (`content/theory/<card>.md`) e a una sua sezione (ancora).

import type { TopicId } from '../src/engine/grading';

export type AreaId =
  'guida' | 'num' | 'cod' | 'bool' | 'min' | 'comb' | 'msi' | 'ff' | 'fsm' | 'seq' | 'reg';

export const AREAS: { id: AreaId; label: string }[] = [
  { id: 'guida', label: 'Guide passo-passo agli esercizi d’esame (E1–E6)' },
  { id: 'num', label: 'Numeri' },
  { id: 'cod', label: 'Codici' },
  { id: 'bool', label: 'Algebra di Boole' },
  { id: 'min', label: 'Minimizzazione' },
  { id: 'comb', label: 'Reti combinatorie' },
  { id: 'msi', label: 'Moduli MSI' },
  { id: 'ff', label: 'Flip-flop' },
  { id: 'fsm', label: 'Automi' },
  { id: 'seq', label: 'Reti sequenziali' },
  { id: 'reg', label: 'Registri, contatori, interconnessione' },
];

/** Schede di teoria: una per file `content/theory/<id>.md`, in ordine di indice. */
export const CARDS: { id: string; title: string; area: AreaId }[] = [
  { id: 'guida.e1', title: 'Guida E1 — Sintesi di reti sequenziali', area: 'guida' },
  { id: 'guida.e2', title: 'Guida E2 — Sintesi combinatoria e moduli MSI', area: 'guida' },
  { id: 'guida.e3', title: 'Guida E3 — Analisi di circuiti sequenziali', area: 'guida' },
  { id: 'guida.e4', title: 'Guida E4 — Analisi di circuiti combinatori da figura', area: 'guida' },
  { id: 'guida.e5', title: 'Guida E5 — IEEE 754 half-precision', area: 'guida' },
  {
    id: 'guida.e6',
    title: 'Guida E6 — Algebra di Boole (canoniche, semplificazione, NAND/NOR)',
    area: 'guida',
  },
  { id: 'guida.ca2', title: 'Guida E6-bis — Complemento a 2 e operazioni binarie', area: 'guida' },
  { id: 'num.basi', title: 'Basi di numerazione e conversioni', area: 'num' },
  { id: 'num.interi', title: 'Interi con segno: modulo e segno, Ca1, Ca2', area: 'num' },
  { id: 'num.ieee754', title: 'IEEE 754 half-precision', area: 'num' },
  { id: 'cod', title: 'Codici (BCD, parità, Hamming)', area: 'cod' },
  { id: 'bool.alg', title: 'Algebra di Boole: assiomi e teoremi', area: 'bool' },
  { id: 'bool.forme', title: 'Forme normali e canoniche', area: 'bool' },
  { id: 'bool.universali', title: 'NAND, NOR e XOR', area: 'bool' },
  { id: 'min.kmap', title: 'Mappe di Karnaugh e forme minime', area: 'min' },
  { id: 'comb', title: 'Analisi e sintesi di reti combinatorie', area: 'comb' },
  { id: 'msi', title: 'Moduli MSI: decoder, MUX, ROM, PLA', area: 'msi' },
  { id: 'ff', title: 'Latch e flip-flop', area: 'ff' },
  { id: 'fsm', title: 'Automi di Mealy e di Moore', area: 'fsm' },
  { id: 'seq', title: 'Analisi e sintesi di reti sequenziali', area: 'seq' },
  { id: 'reg', title: 'Registri, contatori, interconnessione', area: 'reg' },
];

export interface Topic {
  id: TopicId;
  label: string;
  area: AreaId;
  /** P1 = tipologie d'esame; P2 = resto del programma (Fase 6). */
  priority: 'P1' | 'P2';
  /** Scheda di teoria (`CARDS[].id`) e sezione (`{#ancora}` nel Markdown). */
  card: string;
  anchor: string;
}

const t = (
  id: TopicId,
  label: string,
  card: string,
  anchor: string,
  priority: 'P1' | 'P2' = 'P1',
): Topic => ({ id, label, area: id.split('.')[0] as AreaId, priority, card, anchor });

export const TOPICS: Topic[] = [
  // Numeri
  t('num.base', 'Basi di numerazione', 'num.basi', 'basi'),
  t('num.base.convert', 'Conversioni tra basi', 'num.basi', 'conversioni'),
  t('num.nat', 'Operazioni sui naturali', 'num.basi', 'operazioni'),
  t('num.fixed', 'Virgola fissa e frazioni binarie', 'num.basi', 'virgola-fissa'),
  t('num.sm', 'Modulo e segno', 'num.interi', 'modulo-e-segno'),
  t('num.ca1', 'Complemento a 1', 'num.interi', 'ca1'),
  t('num.ca2.range', 'Ca2: rappresentazione e intervallo', 'num.interi', 'ca2'),
  t('num.ca2.neg', 'Ca2: opposto', 'num.interi', 'opposto'),
  t('num.ca2.ext', 'Ca2: estensione del segno', 'num.interi', 'estensione'),
  t('num.ca2.add', 'Ca2: somma e sottrazione', 'num.interi', 'somma'),
  t('num.ca2.overflow', 'Ca2: overflow', 'num.interi', 'overflow'),
  t('num.ieee754.format', 'IEEE 754: formato half', 'num.ieee754', 'formato'),
  t('num.ieee754.encode', 'IEEE 754: codifica', 'num.ieee754', 'codifica'),
  t('num.ieee754.decode', 'IEEE 754: decodifica', 'num.ieee754', 'decodifica'),
  t('num.ieee754.hex', 'IEEE 754: esadecimale', 'num.ieee754', 'esadecimale'),
  t('num.ieee754.add', 'IEEE 754: somma e sottrazione', 'num.ieee754', 'somma'),
  t('num.ieee754.round', 'IEEE 754: arrotondamento', 'num.ieee754', 'arrotondamento'),
  t('num.ieee754.special', 'IEEE 754: casi speciali', 'num.ieee754', 'casi-speciali'),
  // Codici (P2)
  t('cod.bcd', 'BCD e 2-su-5', 'cod', 'bcd', 'P2'),
  t('cod.ascii', 'ASCII', 'cod', 'ascii', 'P2'),
  t('cod.parity', 'Parità', 'cod', 'parita', 'P2'),
  t('cod.hamming', 'Hamming', 'cod', 'hamming', 'P2'),
  t('cod.distance', 'Distanza di Hamming, rilevazione e correzione', 'cod', 'distanza', 'P2'),
  // Algebra di Boole
  t('bool.alg', 'Assiomi e teoremi', 'bool.alg', 'teoremi'),
  t('bool.dual', 'Dualità e complemento', 'bool.alg', 'dualita'),
  t('bool.consensus', 'Consenso', 'bool.alg', 'consenso'),
  t('bool.sop', 'Forme normali SOP e POS', 'bool.forme', 'forme-normali'),
  t('bool.canon', 'Forme canoniche, mintermini e maxtermini', 'bool.forme', 'canoniche'),
  t('bool.nand', 'Forma all-NAND', 'bool.universali', 'nand'),
  t('bool.nor', 'Forma all-NOR', 'bool.universali', 'nor'),
  t('bool.xor', 'XOR e XNOR', 'bool.universali', 'xor'),
  // Minimizzazione
  t('min.kmap', 'Mappe di Karnaugh', 'min.kmap', 'mappe'),
  t('min.dc', "Don't care", 'min.kmap', 'dont-care'),
  t('min.sop', 'SOP minima', 'min.kmap', 'sop-minima'),
  t('min.pos', 'POS minima', 'min.kmap', 'pos-minima'),
  // Reti combinatorie
  t('comb.analysis', 'Analisi di reti combinatorie', 'comb', 'analisi'),
  t('comb.synth', 'Sintesi da specifica', 'comb', 'sintesi'),
  t('comb.adder', 'Half e full adder', 'comb', 'sommatori'),
  t('comb.comparator', 'Comparatore', 'comb', 'comparatore'),
  t('comb.adder.ripple', 'Sommatore a n bit (ripple carry)', 'comb', 'ripple-carry', 'P2'),
  t('comb.comparator.n', 'Comparatore a n bit', 'comb', 'comparatore-n-bit', 'P2'),
  // Moduli MSI
  t('msi.decoder', 'Codificatore e decodificatore', 'msi', 'decoder'),
  t('msi.mux', 'Multiplexer e sintesi con MUX', 'msi', 'mux'),
  t('msi.demux', 'Demultiplexer', 'msi', 'demux'),
  t('msi.rom', 'ROM', 'msi', 'rom'),
  t('msi.pla', 'PLA', 'msi', 'pla'),
  // Flip-flop
  t('ff.latch', 'Latch SR', 'ff', 'latch'),
  t('ff.char', 'Tabelle caratteristiche', 'ff', 'caratteristiche'),
  t('ff.excit', 'Tabelle di eccitazione', 'ff', 'eccitazione'),
  t('ff.setreset', 'Set e reset asincroni', 'ff', 'set-reset'),
  // Automi
  t('fsm.mealy', 'Automi di Mealy', 'fsm', 'mealy'),
  t('fsm.moore', 'Automi di Moore e conversione', 'fsm', 'moore'),
  t('fsm.min', 'Minimizzazione degli automi', 'fsm', 'minimizzazione'),
  // Reti sequenziali
  t('seq.analysis', 'Analisi sequenziale', 'seq', 'analisi'),
  t('seq.synth', 'Sintesi sequenziale (riconoscitori)', 'seq', 'sintesi'),
  t('seq.shortest', 'Sequenza di ingresso più breve', 'seq', 'sequenza-piu-breve'),
  // Registri, contatori, interconnessione (P2)
  t('reg.register', 'Registri', 'reg', 'registri', 'P2'),
  t('reg.shift', 'Scorrimento e rotazione', 'reg', 'scorrimento', 'P2'),
  t('reg.universal', 'Registro universale', 'reg', 'universale', 'P2'),
  t('reg.counter', 'Contatori sincroni', 'reg', 'contatori', 'P2'),
  t('reg.counter.async', 'Contatori asincroni', 'reg', 'asincroni', 'P2'),
  t('reg.bus', 'Interconnessione', 'reg', 'interconnessione', 'P2'),
];

const BY_ID = new Map(TOPICS.map((x) => [x.id, x]));

export function topic(id: TopicId): Topic | undefined {
  return BY_ID.get(id);
}
