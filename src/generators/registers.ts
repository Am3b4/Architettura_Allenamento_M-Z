// Generators "registri e interconnessione" (rubrics REG and BUS, training only, P2).
// All values come from the engine src/engine/registers.ts.

import type { Difficulty, Exercise, ExercisePart, ValueItem } from '../engine/exercise';
import type { TopicId } from '../engine/grading';
import {
  interconnectControl,
  registerMistakes,
  registerStep,
  selectWidth,
  simulateTransfers,
  universalStep,
  universalToOp,
} from '../engine/registers';
import type {
  InterconnectNet,
  RegisterMistake,
  RegisterOp,
  Transfer,
  UniversalCode,
} from '../engine/registers';
import type { Step } from '../engine/types';
import { rng, type Rng } from './random';
import { generatedId, type Generator } from './types';

type Bit = 0 | 1;
type Typical = NonNullable<ValueItem['typical']>;

/** Typical answers different from the expected value and from each other. */
function typicals(value: string, list: Typical): Typical {
  const seen = new Set([value]);
  return list.filter((t) => !seen.has(t.value) && seen.add(t.value));
}

const randBits = (r: Rng, n: number): string =>
  Array.from({ length: n }, () => (r.chance(0.5) ? '1' : '0')).join('');

/** Random bit string with both a 0 and a 1. */
function mixedBits(r: Rng, n: number): string {
  for (;;) {
    const s = randBits(r, n);
    if (s.includes('0') && s.includes('1')) return s;
  }
}

// ------------------------------------------------------------------------ shift-register

interface ClockOp {
  op: RegisterOp;
  /** Universal register: control code, serial input and parallel data of this clock. */
  universal?: { code: UniversalCode; serialIn: Bit; parallel: string };
}

const MISTAKE_ITEM: Record<RegisterMistake['kind'], string> = {
  oppositeDirection: 'reg.dir',
  rotateAsShift: 'reg.rot',
  shiftAsRotate: 'reg.rot',
  wrongSerialIn: 'reg.serial',
  logicalInsteadOfArithmetic: 'reg.arith',
};

const MISTAKE_NOTE: Record<string, string> = {
  'reg.dir':
    'Hai applicato l’operazione nel verso opposto (a sinistra al posto che a destra o viceversa).',
  'reg.rot':
    'Rotazione e scorrimento non vanno confusi: nella rotazione il bit uscente rientra dall’altra parte, nello scorrimento si perde.',
  'reg.serial': 'Il bit entrante è quello fornito dall’ingresso seriale indicato nel testo.',
  'reg.arith':
    'Nello scorrimento aritmetico a destra il bit più significativo (il segno) viene mantenuto.',
  'reg.code':
    'Hai letto male il codice di controllo: 00 mantiene, 01 scorre a destra, 10 scorre a sinistra, 11 carica.',
};

function describeOp(c: ClockOp): string {
  const o = c.op;
  if (c.universal) {
    const u = c.universal;
    return `codice di controllo \`${u.code}\`, ingresso seriale \`${u.serialIn}\`, dato parallelo \`${u.parallel}\``;
  }
  switch (o.op) {
    case 'hold':
      return 'mantenimento (il contenuto non cambia)';
    case 'shiftLeft':
      return `scorrimento a sinistra con bit entrante \`${o.serialIn ?? 0}\``;
    case 'shiftRight':
      return `scorrimento a destra con bit entrante \`${o.serialIn ?? 0}\``;
    case 'arithShiftRight':
      return 'scorrimento aritmetico a destra (si mantiene il bit di segno)';
    case 'rotateLeft':
      return 'rotazione a sinistra (il bit uscente rientra a destra)';
    case 'rotateRight':
      return 'rotazione a destra (il bit uscente rientra a sinistra)';
    case 'load':
      return `caricamento parallelo di \`${o.value}\``;
  }
}

function genShiftRegister(seed: number, difficulty: Difficulty): Exercise {
  const r = rng(((seed >>> 0) + difficulty * 7919) >>> 0);
  const n = difficulty === 1 ? r.int(4, 5) : difficulty === 2 ? r.int(5, 6) : r.int(6, 8);
  const clocks = difficulty === 1 ? 3 : difficulty === 2 ? 4 : 5;
  const universal = difficulty === 3 || (difficulty === 2 && r.chance(0.4));
  const initial = mixedBits(r, n);

  const ops: ClockOp[] = [];
  for (let k = 0; k < clocks; k++) {
    if (universal) {
      const code = r.pick(['00', '01', '01', '10', '10', '11'] as UniversalCode[]);
      const u = { code, serialIn: (r.chance(0.5) ? 1 : 0) as Bit, parallel: mixedBits(r, n) };
      ops.push({ op: universalToOp(code, u), universal: u });
    } else {
      const pool: RegisterOp[] = [
        { op: 'shiftLeft', serialIn: (r.chance(0.5) ? 1 : 0) as Bit },
        { op: 'shiftRight', serialIn: (r.chance(0.5) ? 1 : 0) as Bit },
        { op: 'rotateLeft' },
        { op: 'rotateRight' },
        ...(difficulty >= 2 ? ([{ op: 'arithShiftRight' }, { op: 'hold' }] as RegisterOp[]) : []),
      ];
      ops.push({ op: r.pick(pool) });
    }
  }

  const states = [initial];
  const steps: Step[] = [{ label: 'Contenuto iniziale', value: initial }];
  const items: ValueItem[] = [];
  const fields: ExercisePart['fields'] = [];
  const expected: Record<string, string> = {};
  ops.forEach((c, k) => {
    const prev = states[k]!;
    const res = universalOrPlain(prev, c);
    states.push(res.next);
    const id = `S${k + 1}`;
    const list: Typical = [];
    if (c.universal) {
      for (const code of ['00', '01', '10', '11'] as UniversalCode[]) {
        if (code === c.universal.code) continue;
        list.push({
          value: universalStep(prev, code, c.universal).next,
          itemId: 'reg.code',
          note: MISTAKE_NOTE['reg.code']!,
        });
      }
    }
    for (const m of registerMistakes(prev, c.op)) {
      if (c.universal && m.kind !== 'wrongSerialIn') continue;
      const itemId = MISTAKE_ITEM[m.kind];
      list.push({ value: m.result, itemId, note: MISTAKE_NOTE[itemId]! });
    }
    items.push({
      field: id,
      value: res.next,
      typical: typicals(res.next, list),
      errorId: 'reg.bit',
      perDiff: true,
    });
    fields.push({ id, kind: 'bits', bits: n, label: `Dopo il clock ${k + 1}` });
    expected[id] = res.next;
    steps.push({
      label: `Clock ${k + 1}: ${describeOp(c).replace(/`/g, '')}`,
      value: res.next,
      note:
        res.out === null
          ? 'Nessun bit esce dal registro.'
          : `Il bit uscente è ${res.out}${c.op.op.startsWith('rotate') ? ' e rientra dall’altra parte' : ''}.`,
    });
  });

  const topics: TopicId[] = ['reg.register', 'reg.shift', ...(universal ? ['reg.universal'] : [])];
  const list = ops.map((c, k) => `${k + 1}. ${describeOp(c)}`).join('\n');
  const statement = [
    `Un registro a ${n} bit ha inizialmente il contenuto \`${initial}\`. Il bit più a sinistra è il flip-flop FF1 (il più significativo): uno scorrimento o una rotazione **a destra** sposta il contenuto di FFi in FFi+1, a **sinistra** lo sposta in FFi−1.`,
    universal
      ? 'Il registro è *universale*: il codice di controllo seleziona **00** mantieni, **01** scorri a destra, **10** scorri a sinistra, **11** carica il dato parallelo. Nello scorrimento il bit uscente si perde e dall’altra parte entra l’ingresso seriale.'
      : 'Nello scorrimento il bit uscente si perde e dall’altra parte entra il bit indicato; nella rotazione il bit uscente rientra dall’altra parte.',
    'A ogni colpo di clock il registro esegue una operazione:',
    list,
    'Scrivi il contenuto del registro dopo ciascun colpo di clock.',
  ].join('\n\n');

  return {
    id: generatedId('shift-register', difficulty, seed),
    examType: null,
    rubricId: 'REG',
    topics,
    difficulty,
    points: 3,
    title: universal
      ? `Registro universale a ${n} bit`
      : `Scorrimenti e rotazioni di un registro a ${n} bit`,
    statement,
    parts: [
      {
        id: 'a',
        rubricPart: 'contenuto',
        prompt: `Contenuto dopo ciascuno dei ${clocks} colpi di clock (${n} bit, FF1 a sinistra).`,
        fields,
        grading: 'auto',
        check: {
          kind: 'registerChain',
          initial,
          ops: ops.map((c, k) => ({
            field: items[k]!.field,
            op: c.op,
            ...(c.universal ? { universal: c.universal } : {}),
            value: items[k]!.value,
            ...(items[k]!.typical ? { typical: items[k]!.typical } : {}),
          })),
        },
        solution: steps,
        expected,
        topics,
      },
    ],
  };
}

function universalOrPlain(state: string, c: ClockOp) {
  return c.universal
    ? universalStep(state, c.universal.code, c.universal)
    : registerStep(state, c.op);
}

// ------------------------------------------------------------------------ interconnect

type Variant = 'muxdec' | 'bus' | 'mesh';

const regName = (i: number): string => `R${i}`;
/** One-hot vector as a string, R(N-1) first. */
const vec = (bits: Bit[]): string => [...bits].reverse().join('');
const bin = (v: number, w: number): string => v.toString(2).padStart(w, '0');

function distinctPair(r: Rng, N: number): Transfer {
  const from = r.int(0, N - 1);
  let to = r.int(0, N - 1);
  while (to === from) to = r.int(0, N - 1);
  return { from, to };
}

const showTransfer = (t: Transfer): string => `${regName(t.from)} → ${regName(t.to)}`;

function genInterconnect(seed: number, difficulty: Difficulty): Exercise {
  const r = rng(((seed >>> 0) + difficulty * 7919) >>> 0);
  const variant: Variant =
    difficulty === 3
      ? 'mesh'
      : difficulty === 1
        ? 'muxdec'
        : r.pick(['muxdec', 'bus'] as Variant[]);
  const N = difficulty === 1 ? r.int(3, 4) : r.int(3, 4);
  const m = selectWidth(N);
  const width = 4;

  // ---- part a: control signals
  let ctlCycles: Transfer[][];
  if (variant === 'mesh') {
    const t1 = distinctPair(r, N);
    let t2 = distinctPair(r, N);
    while (t2.to === t1.to) t2 = distinctPair(r, N);
    ctlCycles = [[t1, t2]];
  } else {
    const count = difficulty === 1 ? 1 : 2;
    ctlCycles = Array.from({ length: count }, () => [distinctPair(r, N)]);
  }

  const items: ValueItem[] = [];
  const fields: ExercisePart['fields'] = [];
  const expected: Record<string, string> = {};
  const steps: Step[] = [];
  const addField = (
    id: string,
    label: string,
    bits: number,
    value: string,
    errorId: string,
    typical: Typical = [],
  ) => {
    fields.push({ id, kind: 'bits', bits, label });
    items.push({ field: id, value, typical: typicals(value, typical), errorId });
    expected[id] = value;
  };
  const swapNote =
    'Hai scambiato sorgente e destinazione: il selettore del MUX indica la sorgente, quello del decodificatore (o in_Ri) la destinazione.';

  const describeCycle = (c: Transfer[]): string => c.map(showTransfer).join(' e ');
  ctlCycles.forEach((cycle, ci) => {
    const t = ci + 1;
    if (variant === 'muxdec') {
      const tr = cycle[0]!;
      const mux = interconnectControl({ scheme: 'mux', registers: N, fixedDest: tr.to }, cycle);
      const dec = interconnectControl(
        { scheme: 'decoder', registers: N, fixedSource: tr.from },
        cycle,
      );
      addField(`c${t}`, `Selettore MUX (ciclo ${t})`, m, mux.sel!, 'bus.sel', [
        { value: dec.dec!, itemId: 'bus.sel.swap', note: swapNote },
      ]);
      addField(`d${t}`, `Ingresso decodificatore (ciclo ${t})`, m, dec.dec!, 'bus.sel', [
        { value: mux.sel!, itemId: 'bus.sel.swap', note: swapNote },
      ]);
      addField(`w${t}`, `Scrittura (ciclo ${t})`, 1, String(dec.write), 'bus.load');
      steps.push({
        label: `Ciclo ${t}: ${showTransfer(tr)}`,
        value: `c = ${mux.sel}, d = ${dec.dec}, scrittura = ${dec.write}`,
        note: `Il MUX seleziona la sorgente ${regName(tr.from)} (indice ${tr.from} su ${m} bit), il decodificatore abilita la destinazione ${regName(tr.to)} (indice ${tr.to}) e il segnale di scrittura globale vale 1.`,
      });
    } else if (variant === 'bus') {
      const tr = cycle[0]!;
      const s = interconnectControl({ scheme: 'bus', registers: N }, cycle);
      const da = vec(s.da);
      const inn = vec(s.load);
      addField(`da${t}`, `da_R${N - 1}…da_R0 (ciclo ${t})`, N, da, 'bus.sel', [
        { value: inn, itemId: 'bus.sel.swap', note: swapNote },
      ]);
      addField(`in${t}`, `in_R${N - 1}…in_R0 (ciclo ${t})`, N, inn, 'bus.load', [
        { value: da, itemId: 'bus.sel.swap', note: swapNote },
      ]);
      steps.push({
        label: `Ciclo ${t}: ${showTransfer(tr)}`,
        value: `da = ${da}, in = ${inn}`,
        note: `Si abilita sul bus solo il buffer tri-state della sorgente (da_${regName(tr.from)} = 1) e si abilita il caricamento della sola destinazione (in_${regName(tr.to)} = 1).`,
      });
    } else {
      const s = interconnectControl({ scheme: 'mesh', registers: N }, cycle);
      for (const tr of cycle) {
        const sel = s.meshSel[tr.to]!;
        addField(`m${tr.to}`, `Selettore del MUX di ${regName(tr.to)}`, m, sel, 'bus.sel', [
          { value: bin(tr.to, m), itemId: 'bus.sel.swap', note: swapNote },
        ]);
      }
      addField(`in${t}`, `in_R${N - 1}…in_R0`, N, vec(s.load), 'bus.load');
      steps.push({
        label: `Trasferimenti simultanei ${describeCycle(cycle)}`,
        value: cycle.map((tr) => `MUX di ${regName(tr.to)}: ${s.meshSel[tr.to]}`).join(', '),
        note: `Nella mesh ogni destinazione ha un proprio MUX che seleziona la sorgente; si abilitano i soli registri destinazione: in = ${vec(s.load)}.`,
      });
    }
  });

  // ---- part b: contents after a sequence of cycles
  const net: InterconnectNet =
    variant === 'mesh' ? { scheme: 'mesh', registers: N } : { scheme: 'bus', registers: N };
  const initial: string[] = [];
  while (new Set(initial).size < N) {
    initial.length = 0;
    for (let i = 0; i < N; i++) initial.push(randBits(r, width));
  }
  const buildSeq = (): Transfer[][] => {
    if (variant === 'mesh') {
      const swap = distinctPair(r, N);
      const swapCycle: Transfer[] = [swap, { from: swap.to, to: swap.from }];
      const extra = distinctPair(r, N);
      return r.chance(0.5) ? [swapCycle, [extra]] : [[extra], swapCycle];
    }
    return Array.from({ length: difficulty === 1 ? 2 : 3 }, () => [distinctPair(r, N)]);
  };
  const runBoth = (s: Transfer[][]) => {
    const sim = simulateTransfers(net, initial, s);
    const flat = simulateTransfers(
      net,
      initial,
      s.flatMap((c) => c.map((t) => [t])),
    );
    return { sim, sequential: flat.states[flat.states.length - 1]! };
  };
  // Mesh: retry until executing the swap one transfer after the other changes the result.
  let seq = buildSeq();
  let run = runBoth(seq);
  for (let tries = 0; variant === 'mesh' && tries < 200; tries++) {
    if (run.sequential.join() !== run.sim.states[run.sim.states.length - 1]!.join()) break;
    seq = buildSeq();
    run = runBoth(seq);
  }
  const { sim, sequential } = run;
  const final = sim.states[sim.states.length - 1]!;
  const contentFields: ExercisePart['fields'] = [];
  const contentItems: ValueItem[] = [];
  const contentExpected: Record<string, string> = {};
  for (let i = 0; i < N; i++) {
    const id = `R${i}`;
    contentFields.push({ id, kind: 'bits', bits: width, label: regName(i) });
    contentItems.push({
      field: id,
      value: final[i]!,
      typical: typicals(final[i]!, [
        {
          value: sequential[i]!,
          itemId: 'bus.order',
          note: 'I trasferimenti dello stesso ciclo avvengono nello stesso istante: tutte le sorgenti vengono lette prima che le destinazioni siano scritte.',
        },
      ]),
      errorId: 'bus.reg',
    });
    contentExpected[id] = final[i]!;
  }
  const contentSteps: Step[] = [
    {
      label: 'Contenuto iniziale',
      value: initial.map((x, i) => `${regName(i)} = ${x}`).join(', '),
    },
    ...sim.cycles.map((c) => ({
      label: `Ciclo ${c.clock}: ${describeCycle(c.transfers)}${c.transfers.length > 1 ? ' (simultanei)' : ''}`,
      value: c.after.map((x, i) => `${regName(i)} = ${x}`).join(', '),
      note:
        c.transfers.length > 1
          ? 'Con trasferimenti simultanei i valori letti sono quelli prima del colpo di clock.'
          : undefined,
    })),
  ];

  const topics: TopicId[] = ['reg.register', 'reg.bus'];
  const schemeText =
    variant === 'muxdec'
      ? `Un MUX seleziona il registro sorgente (selettori \`c\`, ${m} bit) e un decodificatore, abilitato dal segnale di scrittura globale \`w\`, sceglie il registro destinazione (ingressi \`d\`, ${m} bit).`
      : variant === 'bus'
        ? `I ${N} registri sono collegati a un bus: l’uscita di ciascuno è controllata da un buffer tri-state \`da_Ri\` e il caricamento da \`in_Ri\`. I vettori si scrivono da R${N - 1} a R0.`
        : `Ogni registro destinazione ha un proprio MUX (${m} selettori) che sceglie la sorgente; \`in_Ri\` abilita il caricamento di Ri. Più trasferimenti con destinazioni diverse possono avvenire nello stesso ciclo. I vettori \`in\` si scrivono da R${N - 1} a R0.`;
  const statement = [
    `${N} registri R0 … R${N - 1} da ${width} bit sono collegati da una rete di interconnessione. ${schemeText}`,
    'I registri sono indicati col loro indice (R0 ha indice 0); gli indici si scrivono in binario su ' +
      `${m} bit. Un trasferimento Ri → Rj copia il contenuto di Ri in Rj in un colpo di clock.`,
  ].join('\n\n');
  const seqText = seq
    .map((c, i) => `${i + 1}. ${describeCycle(c)}${c.length > 1 ? ' (nello stesso ciclo)' : ''}`)
    .join('\n');
  const ctlText = ctlCycles.map((c, i) => `${i + 1}. ${describeCycle(c)}`).join('\n');

  return {
    id: generatedId('interconnect', difficulty, seed),
    examType: null,
    rubricId: 'BUS',
    topics,
    difficulty,
    points: 3,
    title: `Interconnessione tra ${N} registri (${variant === 'mesh' ? 'mesh' : variant === 'bus' ? 'bus' : 'MUX e decodificatore'})`,
    statement,
    parts: [
      {
        id: 'a',
        rubricPart: 'controllo',
        prompt: `Scrivi i segnali di controllo che realizzano, ciascuno in un ciclo di clock, ${ctlCycles.length > 1 || variant === 'mesh' ? 'i trasferimenti' : 'il trasferimento'}:\n\n${ctlText}`,
        fields,
        grading: 'auto',
        check: { kind: 'values', items },
        solution: steps,
        expected,
        topics,
      },
      {
        id: 'b',
        rubricPart: 'contenuto',
        prompt: `I registri contengono inizialmente ${initial.map((x, i) => `${regName(i)} = \`${x}\``).join(', ')}. Si eseguono questi cicli di clock:\n\n${seqText}\n\nScrivi il contenuto finale di ogni registro.`,
        fields: contentFields,
        grading: 'auto',
        check: { kind: 'values', items: contentItems },
        solution: contentSteps,
        expected: contentExpected,
        topics,
      },
    ],
  };
}

export const REGISTER_GENERATORS: Generator[] = [
  {
    id: 'shift-register',
    label: 'Registri: scorrimento, rotazione, registro universale',
    examType: null,
    rubricId: 'REG',
    topics: ['reg.register', 'reg.shift', 'reg.universal'],
    points: 3,
    generate: genShiftRegister,
  },
  {
    id: 'interconnect',
    label: 'Interconnessione tra registri: segnali di controllo e contenuto',
    examType: null,
    rubricId: 'BUS',
    topics: ['reg.register', 'reg.bus'],
    points: 3,
    generate: genInterconnect,
  },
];
