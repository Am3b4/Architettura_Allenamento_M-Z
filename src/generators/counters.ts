// Generators "contatori" (rubric CNT, training only, P2): synchronous counters (sequence,
// state/excitation table, minimal equations of the FF inputs) and asynchronous ripple
// counters (sequence of stable states, asynchronous reset logic). All values come from the
// engine in engine/registers.ts and engine/minimize.ts.

import { formatBool, fromPatterns, functionFromTable } from '../engine/bool';
import type { Difficulty, Exercise, ExercisePart, ValueItem } from '../engine/exercise';
import { minimizeSop } from '../engine/minimize';
import {
  asyncClockSources,
  asyncResetLogic,
  counterMistakes,
  counterSynthesis,
  counterTrace,
  simulateAsyncCounter,
  type CounterDirection,
  type CounterSpec,
} from '../engine/registers';
import type { BoolFunction, FlipFlopType, Step, Tri } from '../engine/types';
import { rng } from './random';
import { generatedId, type Generator } from './types';

const bin = (v: number, n: number): string => v.toString(2).padStart(n, '0');
const bitsFor = (k: number): number => Math.max(1, (k - 1).toString(2).length);
const isPow2 = (k: number): boolean => (k & (k - 1)) === 0;
const seqText = (values: number[], n: number): string => values.map((v) => bin(v, n)).join(',');
const seqAnswer = (values: number[], n: number): string => values.map((v) => bin(v, n)).join(', ');

/** Typical answers different from the expected value and from each other. */
function typicals(value: string, list: { value: string; itemId: string; note: string }[]) {
  const seen = new Set([value]);
  return list.filter((t) => !seen.has(t.value) && seen.add(t.value));
}

const column = (values: Tri[]): string => values.map(String).join('');

function minimalText(f: BoolFunction): { text: string; terms: number; literals: number } {
  const res = minimizeSop(f);
  const text = formatBool(fromPatterns(res.solutions[0] ?? [], f.vars, 'sop'));
  return { text, terms: res.cost.terms, literals: res.cost.literals };
}

const EXCITATION_NOTE: Record<FlipFlopType, string> = {
  D: 'Per il FF D l’eccitazione coincide con il valore futuro: D = Y.',
  T: 'Per il FF T: T = 1 se il bit deve cambiare (T = y ⊕ Y).',
  JK: 'Per il FF JK: 0→1 richiede J = 1 (K indifferente), 1→0 richiede K = 1 (J indifferente), 0→0 J = 0 (K = –), 1→1 K = 0 (J = –).',
  SR: 'Per il FF SR: 0→1 richiede S = 1, R = 0; 1→0 richiede S = 0, R = 1; 0→0 S = 0, R = –; 1→1 S = –, R = 0.',
};

// ------------------------------------------------------------------ synchronous counter

function genCounterSync(seed: number, difficulty: Difficulty): Exercise {
  const r = rng(((seed >>> 0) + difficulty * 7919) >>> 0);
  type Mode = 'mod' | 'bidir' | 'arbitrary';
  let mode: Mode = 'mod';
  let ffType: FlipFlopType;
  let k: number;
  let n: number;
  let direction: 'up' | 'down' = 'up';
  let sequence: number[] | undefined;
  if (difficulty === 1) {
    k = r.int(4, 8);
    n = bitsFor(k);
    ffType = r.pick<FlipFlopType>(['D', 'T']);
  } else if (difficulty === 2) {
    k = r.pick([5, 6, 7, 9, 10, 11, 12, 13]);
    n = bitsFor(k);
    ffType = r.pick<FlipFlopType>(['JK', 'T']);
    direction = r.chance(0.3) ? 'down' : 'up';
  } else {
    ffType = r.pick<FlipFlopType>(['JK', 'SR']);
    n = 3;
    if (r.chance(0.5)) {
      mode = 'bidir';
      k = r.int(5, 7);
    } else {
      mode = 'arbitrary';
      sequence = r.shuffle([0, 1, 2, 3, 4, 5, 6, 7]).slice(0, r.int(4, 6));
      k = sequence.length;
    }
  }
  const size = 1 << n;
  const uFix: 0 | 1 = r.chance(0.5) ? 1 : 0;
  if (mode === 'bidir') direction = uFix === 1 ? 'up' : 'down';
  const synthDirection: CounterDirection = mode === 'bidir' ? 'bidirectional' : direction;
  const spec: CounterSpec = {
    width: n,
    ffType,
    ...(sequence ? { sequence } : { modulus: k }),
    direction: synthDirection,
  };
  const sy = counterSynthesis(spec);
  const unused = size - k;
  const L = k + 2;
  const startIdx = r.int(0, k - 1);
  const start = sequence ? sequence[startIdx]! : startIdx;
  const inputs: Record<string, 0 | 1> = mode === 'bidir' ? { u: uFix } : {};
  const trace = counterTrace(sy.circuit, start, L - 1, inputs);
  if (trace.values.length !== L) throw new Error('counter-sync: traccia incompleta');
  const correct = trace.values;
  const value = seqText(correct, n);

  // --- typical sequences (all derived from the engine)
  const typ: { value: string; itemId: string; note: string }[] = [];
  if (sequence) {
    const rev = counterTrace(
      counterSynthesis({ ...spec, direction: 'down' }).circuit,
      start,
      L - 1,
    ).values;
    typ.push({
      value: seqText(rev, n),
      itemId: 'cnt.dir',
      note: 'Hai percorso la sequenza assegnata nel verso opposto.',
    });
  } else {
    const m = counterMistakes({ width: n, modulus: k, direction, start, length: L });
    if (m.correct.join() !== correct.join()) throw new Error('counter-sync: sequenza incoerente');
    for (const x of m.mistakes) {
      if (x.kind === 'noWrap')
        typ.push({
          value: seqText(x.sequence, n),
          itemId: 'cnt.nowrap',
          note: `Il contatore è MOD-${k}: raggiunto ${direction === 'up' ? k - 1 : 0} il conteggio riparte da ${direction === 'up' ? 0 : k - 1}, non prosegue fino a ${size - 1}.`,
        });
      else if (x.kind === 'wrongDirection')
        typ.push({
          value: seqText(x.sequence, n),
          itemId: 'cnt.dir',
          note: 'Hai contato nel verso opposto a quello richiesto.',
        });
    }
  }
  const cycleOrder = direction === 'down' ? [...sy.sequence].reverse() : sy.sequence;
  const nextMap: Record<string, string> = Object.fromEntries(
    cycleOrder.map((s, i) => [bin(s, n), bin(cycleOrder[(i + 1) % cycleOrder.length]!, n)]),
  );
  const seqItem: ValueItem = {
    field: 'S',
    value,
    typical: typicals(value, typ),
    errorId: 'cnt.state',
    perDiff: true,
    nextMap,
  };

  // --- table (next state and/or excitations), columns as truth-table outputs
  const stateVars = sy.circuit.stateVars; // y_{n-1} … y_0
  const pins = Object.keys(sy.functions);
  const nextNames = ffType === 'D' ? [] : stateVars.map((v) => `Y${v.slice(1)}`);
  const outputs = [...nextNames, ...pins];
  const functions: Record<string, BoolFunction> = {};
  const columns: Record<string, Tri[]> = {};
  nextNames.forEach((name, j) => {
    const col: Tri[] = sy.table.map((row) => {
      const c = row.next[j]!;
      return c === '-' ? '-' : (Number(c) as Tri);
    });
    columns[name] = col;
    functions[name] = functionFromTable({ vars: sy.vars, values: col });
  });
  for (const p of pins) {
    columns[p] = sy.table.map((row) => row.pins[p]!);
    functions[p] = sy.functions[p]!;
  }
  const tabExpected: Record<string, string> = {};
  for (const o of outputs) tabExpected[`T.${o}`] = column(columns[o]!);

  const cycle = (order: number[]) => [...order, order[0]!].map((v) => bin(v, n)).join(' → ');
  const FF = ffType;
  const yList = stateVars.join(' ');
  const hasU = mode === 'bidir';

  const seqSteps: Step[] = [
    {
      label: mode === 'bidir' ? 'Ciclo del contatore (u = 1)' : 'Ciclo del contatore',
      value: cycle(mode === 'bidir' ? sy.sequence : cycleOrder),
      note:
        mode === 'bidir'
          ? 'Con u = 0 lo stesso ciclo è percorso in senso inverso.'
          : mode === 'arbitrary'
            ? 'La sequenza assegnata è ciclica: dopo l’ultimo stato si torna al primo.'
            : `Dopo ${direction === 'up' ? k - 1 : 0} il contatore riparte da ${direction === 'up' ? 0 : k - 1}.`,
    },
    { label: 'Stato iniziale', value: bin(start, n) },
    {
      label: `Stati nei primi ${L} istanti (iniziale incluso)`,
      value: seqAnswer(correct, n),
      note: `Un nuovo stato a ogni fronte del clock${hasU ? `, con u = ${uFix}` : ''}.`,
    },
  ];

  const tabSteps: Step[] = [
    {
      label: 'Righe della tabella',
      value: `${hasU ? 'u ' : ''}${yList}`,
      note: `Righe in ordine binario crescente (${1 << sy.vars.length}).${
        unused > 0 || sequence
          ? ' I codici che non appartengono alla sequenza non compaiono mai: stato futuro ed eccitazioni sono indifferenze (–).'
          : ''
      }`,
    },
    ...outputs.map((o) => ({
      label: `Colonna ${o}`,
      value: column(columns[o]!),
      note: nextNames.includes(o)
        ? `Valore futuro di y${o.slice(1)}.`
        : o === pins[0]
          ? EXCITATION_NOTE[FF]
          : undefined,
    })),
  ];

  const eqSteps: Step[] = [];
  const eqExpected: Record<string, string> = {};
  const eqItems: { field: string; f: BoolFunction }[] = [];
  for (const p of pins) {
    const f = sy.functions[p]!;
    const m = minimalText(f);
    eqExpected[`E.${p}`] = m.text;
    eqItems.push({ field: `E.${p}`, f });
    eqSteps.push({
      label: `${p} (mappa di Karnaugh sulle variabili ${sy.vars.join(' ')})`,
      value: m.text,
      note: `${m.terms} ${m.terms === 1 ? 'termine' : 'termini'}, ${m.literals} letterali${f.dc.length ? `; sfrutta ${f.dc.length} indifferenze` : ''}.`,
    });
  }

  const seqPart: ExercisePart = {
    id: 'a',
    rubricPart: 'sequenza',
    prompt: `Partendo dallo stato \`${bin(start, n)}\`${hasU ? ` con \`u = ${uFix}\` costante` : ''}, scrivi la sequenza dei ${L} stati assunti dal contatore (stato iniziale incluso), uno per ogni fronte del clock.`,
    fields: [{ id: 'S', kind: 'sequence', width: n, label: `${yList}` }],
    grading: 'auto',
    check: { kind: 'values', items: [seqItem] },
    solution: seqSteps,
    expected: { S: seqAnswer(correct, n) },
    topics: ['reg.counter'],
  };
  const hasDc = Object.values(functions).some((f) => f.dc.length > 0);
  const tabPart: ExercisePart = {
    id: 'b',
    rubricPart: 'tabella',
    prompt: `Scrivi la tabella ${
      ffType === 'D'
        ? `delle eccitazioni D${n - 1}…D0 (D coincide con lo stato futuro)`
        : `degli stati futuri Y${n - 1}…Y0 e delle eccitazioni ${pins.join(', ')}`
    } per ogni combinazione di \`${hasU ? 'u ' : ''}${yList}\`${hasDc ? ' (usa `-` per le indifferenze)' : ''}.`,
    fields: [
      {
        id: 'T',
        kind: 'truthTable',
        label: 'Tabella',
        vars: sy.vars,
        outputs,
        allowDc: true,
      },
    ],
    grading: 'auto',
    check: { kind: 'truthTable', field: 'T', functions },
    solution: tabSteps,
    expected: tabExpected,
    topics: ['reg.counter', 'ff.excit', ...(hasDc ? ['min.dc'] : [])],
  };
  const eqPart: ExercisePart = {
    id: 'c',
    rubricPart: 'equazioni',
    prompt: `Ricava la forma **SOP minima** di ciascun ingresso dei flip-flop (${pins.join(', ')}) in funzione di \`${sy.vars.join(' ')}\`.`,
    fields: pins.map((p) => ({
      id: `E.${p}`,
      kind: 'boolExpr' as const,
      vars: sy.vars,
      label: `\`b:${p}\``,
    })),
    grading: 'auto',
    check: { kind: 'minimalSop', items: eqItems },
    stepsRequired: true,
    solution: eqSteps,
    expected: eqExpected,
    topics: ['reg.counter', 'min.sop', ...(hasDc ? ['min.dc'] : [])],
  };

  const dirText =
    mode === 'bidir'
      ? `L’ingresso \`u\` seleziona il verso: con u = 1 il contatore conta in avanti (0, 1, 2, …), con u = 0 all’indietro; il ciclo ha ${k} stati (da 0 a ${k - 1}).`
      : mode === 'arbitrary'
        ? `Il contatore deve percorrere ciclicamente la sequenza di stati ${sequence!.map((v) => `\`${bin(v, n)}\``).join(' → ')} → \`${bin(sequence![0]!, n)}\` ad ogni fronte del clock.`
        : direction === 'up'
          ? `Conta in avanti: 0, 1, …, ${k - 1}, poi riparte da 0 (modulo ${k}).`
          : `Conta all’indietro: ${k - 1}, ${k - 2}, …, 0, poi riparte da ${k - 1} (modulo ${k}).`;
  const statement = [
    `Si vuole progettare un contatore sincrono con ${n} flip-flop di tipo ${FF}, tutti con lo stesso clock. Le variabili di stato sono \`${yList}\` (\`y${n - 1}\` è il bit più significativo) e \`Y${n - 1}…Y0\` indicano i valori futuri.`,
    dirText,
    unused > 0 || sequence
      ? 'I codici di stato che non fanno parte del ciclo non vengono mai raggiunti: trattali come indifferenze (don’t care).'
      : 'Tutti i codici di stato fanno parte del ciclo.',
  ].join('\n\n');

  return {
    id: generatedId('counter-sync', difficulty, seed),
    examType: null,
    rubricId: 'CNT',
    topics: ['reg.counter', 'ff.excit', 'min.sop', ...(hasDc ? ['min.dc'] : [])],
    difficulty,
    points: 4,
    title:
      mode === 'arbitrary'
        ? `Contatore sincrono con sequenza assegnata (FF ${FF})`
        : mode === 'bidir'
          ? `Contatore sincrono bidirezionale MOD-${k} (FF ${FF})`
          : `Contatore sincrono MOD-${k} con FF ${FF}${direction === 'down' ? ' (all’indietro)' : ''}`,
    statement,
    parts: [seqPart, tabPart, eqPart],
  };
}

// ------------------------------------------------------------------ asynchronous counter

function genCounterAsync(seed: number, difficulty: Difficulty): Exercise {
  const r = rng(((seed >>> 0) + difficulty * 7919) >>> 0);
  let k: number;
  let direction: 'up' | 'down' = 'up';
  if (difficulty === 1) {
    k = r.pick([3, 5, 6, 7]);
  } else if (difficulty === 2) {
    k = r.pick([5, 6, 7, 9, 10, 11, 12]);
    direction = r.chance(0.5) ? 'down' : 'up';
  } else {
    k = r.pick([5, 6, 7, 9, 10, 11, 12, 13, 14, 15]);
    direction = r.chance(0.7) ? 'down' : 'up';
  }
  const n = bitsFor(k);
  const size = 1 << n;
  if (isPow2(k)) throw new Error('counter-async: il modulo deve essere diverso da 2^n');
  const L = k + 2;
  const start = r.int(0, k - 1);
  const up = direction === 'up';
  const spec = { width: n, direction, modulus: k };
  const sim = simulateAsyncCounter(spec, L - 1, start);
  const reset = asyncResetLogic(spec);
  if (!reset) throw new Error('counter-async: logica di reset assente');
  const m = counterMistakes({ width: n, modulus: k, direction, start, length: L });
  const correct = m.correct;
  const value = sim.states.join(',');
  if (value !== seqText(correct, n)) throw new Error('counter-async: sequenza incoerente');

  const typ: { value: string; itemId: string; note: string }[] = [];
  for (const x of m.mistakes) {
    const v = seqText(x.sequence, n);
    if (x.kind === 'resetAsSynchronous')
      typ.push({
        value: v,
        itemId: 'cnt.async.reset',
        note: `Lo stato ${bin(reset.triggerState, n)} compare solo per un istante, poi il reset asincrono forza ${bin(reset.resetTo, n)}: non è uno stato stabile della sequenza.`,
      });
    else if (x.kind === 'noWrap')
      typ.push({
        value: v,
        itemId: 'cnt.nowrap',
        note: `Il contatore è MOD-${k}: il conteggio riparte da ${up ? 0 : k - 1} invece di proseguire fino a ${size - 1}.`,
      });
    else
      typ.push({
        value: v,
        itemId: 'cnt.dir',
        note: 'Hai contato nel verso opposto a quello richiesto.',
      });
  }
  const asyncNextMap: Record<string, string> = {};
  for (let s = 0; s < k; s++) {
    const nxt = up ? (s + 1 === k ? reset.resetTo : s + 1) : s === 0 ? reset.resetTo : s - 1;
    asyncNextMap[bin(s, n)] = bin(nxt, n);
  }
  const hasConsistentNext = correct.every(
    (s, i) => i === 0 || bin(s, n) === asyncNextMap[bin(correct[i - 1]!, n)],
  );
  const seqItem: ValueItem = {
    field: 'S',
    value,
    typical: typicals(value, typ),
    errorId: 'cnt.state',
    perDiff: true,
    ...(hasConsistentNext ? { nextMap: asyncNextMap } : {}),
  };

  // Reset function over y_{n-1}..y_0: 1 on the trigger state, 0 on the stable states,
  // don't care on the unreachable codes.
  const values: Tri[] = Array.from({ length: size }, (_, s) =>
    s < k ? 0 : s === reset.triggerState ? 1 : '-',
  );
  const vars = Array.from({ length: n }, (_, i) => `y${n - 1 - i}`);
  const f = functionFromTable({ vars, values });
  const min = minimalText(f);
  const yList = vars.join(' ');
  const sources = asyncClockSources(n, direction);
  const transientRow = sim.rows.find((row) => row.transient !== null);

  const seqSteps: Step[] = [
    {
      label: 'Clock dei flip-flop',
      value: sources.map((s, i) => `FF${i}: ${s}`).join(', '),
      note: up
        ? 'Ogni FF commuta quando l’uscita del precedente passa da 1 a 0 (fronte di discesa).'
        : 'Ogni FF commuta quando l’uscita negata del precedente scende, cioè quando y del precedente sale.',
    },
    { label: 'Stato iniziale', value: bin(start, n) },
    {
      label: `Stato stabile che attiva il reset`,
      value: bin(reset.triggerState, n),
      note: up
        ? `Dopo ${k - 1} lo stato ${bin(k, n)} compare per un istante e azzera i FF: il contatore torna a 0.`
        : `Dopo 0 il contatore passa a ${bin(size - 1, n)} per un istante e il reset lo porta a ${bin(reset.resetTo, n)}.`,
    },
    {
      label: `Stati stabili nei primi ${L} istanti (iniziale incluso)`,
      value: sim.states.join(', '),
      note: transientRow
        ? `Lo stato transitorio ${transientRow.transient} non compare nella sequenza.`
        : undefined,
    },
  ];
  const resetSteps: Step[] = [
    {
      label: 'Stato che attiva il reset',
      value: bin(reset.triggerState, n),
      note: `R vale 1 solo in questo codice e 0 negli stati stabili 0…${k - 1}; gli altri codici non sono mai raggiunti (indifferenze).`,
    },
    {
      label: `R in funzione di ${yList}`,
      value: min.text,
      note: up
        ? 'Basta l’AND dei bit a 1 del codice del modulo: i codici più grandi sono indifferenze.'
        : 'Sfruttando le indifferenze si può usare meno variabili del solo AND di tutti i bit.',
    },
    {
      label: 'Azione del reset',
      value: [
        reset.clearBits.length ? `CLEAR su ${reset.clearBits.map((i) => `FF${i}`).join(', ')}` : '',
        reset.presetBits.length
          ? `PRESET su ${reset.presetBits.map((i) => `FF${i}`).join(', ')}`
          : '',
      ]
        .filter(Boolean)
        .join('; '),
      note: `Il reset forza lo stato ${bin(reset.resetTo, n)}.`,
    },
  ];

  const seqPart: ExercisePart = {
    id: 'a',
    rubricPart: 'sequenza',
    prompt: `Partendo dallo stato \`${bin(start, n)}\`, scrivi la sequenza dei ${L} **stati stabili** del contatore (iniziale incluso), uno per ogni fronte del clock; non riportare gli stati transitori.`,
    fields: [{ id: 'S', kind: 'sequence', width: n, label: yList }],
    grading: 'auto',
    check: { kind: 'values', items: [seqItem] },
    solution: seqSteps,
    expected: { S: seqAnswer(correct, n) },
    topics: ['reg.counter.async'],
  };
  const eqPart: ExercisePart = {
    id: 'b',
    rubricPart: 'equazioni',
    prompt: `Scrivi un’espressione della funzione \`R(${vars.join(', ')})\` che vale 1 solo nello stato che attiva il reset asincrono (0 negli stati stabili; i codici mai raggiunti sono indifferenze, quindi va bene sia l’AND dei bit che identificano lo stato sia una forma più semplice).`,
    fields: [{ id: 'R', kind: 'boolExpr', vars, label: '`b:R`' }],
    grading: 'auto',
    check: { kind: 'equivalentEach', items: [{ field: 'R', f }] },
    solution: resetSteps,
    expected: { R: min.text },
    topics: ['reg.counter.async', 'min.sop', 'min.dc'],
  };
  return {
    id: generatedId('counter-async', difficulty, seed),
    examType: null,
    rubricId: 'CNT',
    topics: ['reg.counter.async', 'min.dc', 'min.sop'],
    difficulty,
    points: 4,
    title: `Contatore asincrono MOD-${k} ${up ? 'in avanti' : 'all’indietro'}`,
    statement: [
      `Un contatore asincrono (ripple) a ${n} flip-flop conta ${up ? 'in avanti' : 'all’indietro'} con modulo ${k}. Le uscite sono \`${yList}\` (\`y${n - 1}\` è il bit più significativo); solo FF0 riceve il clock esterno, gli altri FF sono pilotati dall'uscita del FF precedente.`,
      `Poiché ${k} non è una potenza di 2, una porta logica rileva lo stato che attiva l'ingresso asincrono di reset dei FF e riporta subito il contatore nel ciclo di ${k} stati (${up ? `da 0 a ${k - 1}` : `da ${k - 1} a 0`}).`,
    ].join('\n\n'),
    parts: [seqPart, eqPart],
  };
}

export const COUNTER_GENERATORS: Generator[] = [
  {
    id: 'counter-sync',
    label: 'Contatore sincrono: sequenza, tabella, equazioni',
    examType: null,
    rubricId: 'CNT',
    topics: ['reg.counter', 'ff.excit', 'min.dc', 'min.sop'],
    points: 4,
    generate: genCounterSync,
  },
  {
    id: 'counter-async',
    label: 'Contatore asincrono con reset',
    examType: null,
    rubricId: 'CNT',
    topics: ['reg.counter.async', 'min.dc', 'min.sop'],
    points: 4,
    generate: genCounterAsync,
  },
];
