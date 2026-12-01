// Correzione automatica di un esercizio E1 (UAC-COR-9): automa per equivalenza, codifica e
// tabelle con errore propagato, equazioni per simulazione e minimalità.
import { describe, expect, it } from 'vitest';
import { RUBRICS } from '../../content/rubric';
import { fsmToAnswers } from '../engine/answers';
import { formatBool, fromPatterns } from '../engine/bool';
import { correctExercise } from '../engine/correct';
import type { Answers } from '../engine/exercise';
import { minimizeSop } from '../engine/minimize';
import {
  columnFunction,
  detectAutomatonByName,
  encodedTable,
  excitationColumns,
  type SeqShape,
} from '../engine/seq-correct';
import type { FlipFlopType, MealyFsm, MooreFsm, Tri } from '../engine/types';
import { buildSeqSynthesis, type SeqSynthesisSpec } from './seq-synthesis';

// Riconoscitore di 110 (con sovrapposizioni) su un ingresso x: Mealy, 3 stati.
const r110: MealyFsm = {
  kind: 'mealy',
  states: ['A', 'B', 'C'],
  inputs: ['0', '1'],
  initial: 'A',
  next: { A: { '0': 'A', '1': 'B' }, B: { '0': 'A', '1': 'C' }, C: { '0': 'A', '1': 'C' } },
  output: { A: { '0': '0', '1': '0' }, B: { '0': '0', '1': '0' }, C: { '0': '1', '1': '0' } },
};

const spec: SeqSynthesisSpec = {
  id: 'test:e1c',
  title: 'Riconoscitore',
  statement: 'Riconosci 110 con un automa di Mealy.',
  difficulty: 2,
  points: 7,
  inputs: ['x'],
  outputs: ['z'],
  fsm: r110,
  encoding: { A: '00', B: '01', C: '10' },
  ffTypes: ['JK', 'T'],
  combinational: 'gates',
};
const ex = buildSeqSynthesis(spec);
const shape: SeqShape = { stateVars: ['y1', 'y0'], inputs: ['x'], outputs: ['z'] };
const expected: Answers = Object.assign({}, ...ex.parts.map((p) => p.expected ?? {}));
const text = (c: Tri[]) => c.map(String).join('');

/** Risposte complete e coerenti per un automa e una codifica qualsiasi (calcolate dal motore). */
function answersFor(
  fsm: MealyFsm | MooreFsm,
  enc: Record<string, string>,
  ffTypes: FlipFlopType[] = spec.ffTypes,
): Answers {
  const a: Answers = { ...fsmToAnswers('A', fsm) };
  for (const s of fsm.states) a[`C.${s}`] = enc[s]!;
  const next = encodedTable(fsm, enc, shape);
  for (const [k, c] of Object.entries(next)) a[`S.${k}`] = text(c);
  const exc = excitationColumns(next, ffTypes, shape);
  for (const [k, c] of Object.entries(exc)) a[`E.${k}`] = text(c);
  const eq = (c: Tri[]) => {
    const f = columnFunction(c, shape);
    return formatBool(fromPatterns(minimizeSop(f).solutions[0] ?? [], f.vars, 'sop'));
  };
  for (const [k, c] of Object.entries(exc)) a[`F_${k}`] = eq(c);
  a['F_z'] = eq(next['z']!);
  return a;
}

function grade(answers: Answers) {
  const c = correctExercise(RUBRICS.E1, ex, answers);
  const byPart = Object.fromEntries(
    ex.parts.map((p, i) => [p.id, { grade: c.grades[i]!, corr: c.corrections[p.id] }]),
  );
  return { c, byPart };
}

const errorIds = (g: ReturnType<typeof grade>, part: string) =>
  Object.fromEntries((g.byPart[part]!.corr?.errors ?? []).map((e) => [e.itemId, e.count ?? 1]));

const full = (g: ReturnType<typeof grade>, part: string) => {
  const p = g.byPart[part]!.grade;
  return p.score === p.max;
};

describe('E1: correzione automatica', () => {
  it('la soluzione di riferimento prende pieni punti nelle parti automatiche', () => {
    const g = grade(expected);
    for (const p of ['a', 'b', 'c', 'd']) expect(full(g, p)).toBe(true);
  });

  it('nomi, ordine degli stati e codifica diversi: tutto corretto (equivalenza)', () => {
    const renamed: MealyFsm = {
      kind: 'mealy',
      states: ['S0', 'Q', 'P'],
      inputs: ['0', '1'],
      initial: 'S0',
      next: {
        S0: { '0': 'S0', '1': 'P' },
        P: { '0': 'S0', '1': 'Q' },
        Q: { '0': 'S0', '1': 'Q' },
      },
      output: {
        S0: { '0': '0', '1': '0' },
        P: { '0': '0', '1': '0' },
        Q: { '0': '1', '1': '0' },
      },
    };
    const g = grade(answersFor(renamed, { S0: '11', P: '00', Q: '01' }));
    for (const p of ['a', 'b', 'c', 'd']) expect(full(g, p), p).toBe(true);
  });

  it('automa di Moore equivalente quando è richiesto Mealy: solo modello', () => {
    const moore: MooreFsm = {
      kind: 'moore',
      states: ['A', 'B', 'C', 'D'],
      inputs: ['0', '1'],
      initial: 'A',
      next: {
        A: { '0': 'A', '1': 'B' },
        B: { '0': 'A', '1': 'C' },
        C: { '0': 'D', '1': 'C' },
        D: { '0': 'A', '1': 'B' },
      },
      output: { A: '0', B: '0', C: '0', D: '1' },
    };
    const g = grade({ ...expected, ...fsmToAnswers('A', moore) });
    expect(errorIds(g, 'a')).toEqual({ 'e1.aut.model': 1 });
  });

  it('automa di Mealy equivalente quando è richiesto Moore: nessuna doppia penalità sugli stati', () => {
    const mooreSpec: SeqSynthesisSpec = {
      ...spec,
      id: 'test:e1moore',
      fsm: {
        kind: 'moore',
        states: ['A', 'B', 'C', 'D'],
        inputs: ['0', '1'],
        initial: 'A',
        next: {
          A: { '0': 'A', '1': 'B' },
          B: { '0': 'A', '1': 'C' },
          C: { '0': 'D', '1': 'C' },
          D: { '0': 'A', '1': 'B' },
        },
        output: { A: '0', B: '0', C: '0', D: '1' },
      },
      encoding: { A: '00', B: '01', C: '10', D: '11' },
    };
    const mEx = buildSeqSynthesis(mooreSpec);
    const c = correctExercise(RUBRICS.E1, mEx, { ...expected, ...fsmToAnswers('A', r110) });
    expect(c.corrections.a!.errors.map((e) => e.itemId)).toEqual(['e1.aut.model']);
  });

  it('stato ridondante: automa equivalente ma non minimo', () => {
    const red: MealyFsm = {
      ...r110,
      states: ['A', 'B', 'C', 'D'],
      next: { ...r110.next, C: { '0': 'A', '1': 'D' }, D: { '0': 'A', '1': 'C' } },
      output: { ...r110.output, D: { '0': '1', '1': '0' } },
    };
    const g = grade({ ...expected, ...fsmToAnswers('A', red) });
    expect(errorIds(g, 'a')).toEqual({ 'e1.aut.states': 1 });
    expect(g.byPart.a!.corr!.notes.join(' ')).toMatch(/C ≡ D/);
  });

  it('una transizione errata: una penalità e controesempio più breve', () => {
    const bad: MealyFsm = { ...r110, next: { ...r110.next, C: { '0': 'A', '1': 'B' } } };
    const g = grade({ ...expected, ...fsmToAnswers('A', bad) });
    expect(errorIds(g, 'a')).toEqual({ 'e1.aut.transition': 1 });
    expect(g.byPart.a!.corr!.notes[0]).toMatch(/sequenza 1, 1, 1, 0/);
    expect(g.byPart.a!.grade.score).toBe(2.5);
  });

  it('un’uscita errata', () => {
    const bad: MealyFsm = {
      ...r110,
      output: { ...r110.output, C: { '0': '1', '1': '1' } },
    };
    const g = grade({ ...expected, ...fsmToAnswers('A', bad) });
    expect(errorIds(g, 'a')).toEqual({ 'e1.aut.output': 1 });
  });

  it('errore propagato: tabelle ed equazioni coerenti con un automa sbagliato non perdono punti', () => {
    const bad: MealyFsm = { ...r110, next: { ...r110.next, C: { '0': 'A', '1': 'B' } } };
    const g = grade(answersFor(bad, spec.encoding));
    expect(full(g, 'a')).toBe(false);
    for (const p of ['b', 'c', 'd']) expect(full(g, p), p).toBe(true);
  });

  it('codifica con codici ripetuti e riga errata della tabella', () => {
    const g1 = grade({ ...expected, 'C.B': '00' });
    expect(errorIds(g1, 'b')).toMatchObject({ 'e1.tab.encoding': 1 });
    const s = expected['S.y1+']!;
    const flipped = (s[2] === '1' ? '0' : '1') + '';
    const g2 = grade({ ...expected, 'S.y1+': s.slice(0, 2) + flipped + s.slice(3) });
    expect(errorIds(g2, 'b')).toEqual({ 'e1.tab.row': 1 });
    // la tabella eccitazione di riferimento non è più coerente con la tabella dello studente
    expect(errorIds(g2, 'c')).toEqual({ 'e1.exc.table': 1 });
  });

  it('eccitazione JK sbagliata (K al posto di ¬Q+) e equazioni coerenti con essa', () => {
    // Riga 2 (y1 y0 x = 010): B con 0 → A, y1 0→0: J1 = 0, K1 = –. Lo studente scrive J1 = 1.
    const j = expected['E.J1']!;
    const wrongJ = j.slice(0, 2) + '1' + j.slice(3);
    const g = grade({ ...expected, 'E.J1': wrongJ });
    expect(errorIds(g, 'c')).toEqual({ 'e1.exc.table': 1 });
    // J1 di riferimento non realizza più la colonna dello studente ma realizza la simulazione:
    expect(full(g, 'd')).toBe(true);
  });

  it('equazioni: non equivalente, non minima, don’t care non sfruttati', () => {
    const g1 = grade({ ...expected, F_z: 'x' });
    expect(errorIds(g1, 'd')).toEqual({ 'e1.eq.notequiv': 1 });
    const g2 = grade({ ...expected, F_z: `${expected.F_z} + ${expected.F_z}y0` });
    expect(Object.keys(errorIds(g2, 'd'))).toHaveLength(1);
    // z = y1 x' (minima con il don't care 11); senza don't care: y1 y0' x'
    expect(expected.F_z).toBe("y1x'");
    const g3 = grade({ ...expected, F_z: "y1y0'x'" });
    expect(errorIds(g3, 'd')).toEqual({ 'e1.eq.dc': 1 });
    // Sostituire '-' con '0' nella tabella eccitazione non aggira eq.dc su J1
    const j1Filled = expected['E.J1']!.replaceAll('-', '0');
    const g4 = grade({ ...expected, 'E.J1': j1Filled, F_J1: "y1'y0x" });
    expect(errorIds(g4, 'd')).toEqual({ 'e1.eq.dc': 1 });
  });

  it('SR con S = R = 1 nella tabella di eccitazione', () => {
    const srSpec: SeqSynthesisSpec = { ...spec, id: 'test:e1sr', ffTypes: ['SR', 'T'] };
    const srEx = buildSeqSynthesis(srSpec);
    const exp: Answers = Object.assign({}, ...srEx.parts.map((p) => p.expected ?? {}));
    const S = exp['E.S1']!;
    const R = exp['E.R1']!;
    const row = [...S].findIndex((c, i) => c === '1' && R[i] === '0');
    const r2 = R.slice(0, row) + '1' + R.slice(row + 1);
    const c = correctExercise(RUBRICS.E1, srEx, { ...exp, 'E.R1': r2 });
    const errs = c.corrections.c!.errors.map((e) => e.itemId);
    expect(errs).toContain('e1.exc.sr11');
  });
});

describe('E3: automa confrontato per nome (stati = codici)', () => {
  const m: MealyFsm = {
    kind: 'mealy',
    states: ['00', '01'],
    inputs: ['0', '1'],
    initial: '00',
    next: { '00': { '0': '00', '1': '01' }, '01': { '0': '00', '1': '01' } },
    output: { '00': { '0': '0', '1': '0' }, '01': { '0': '1', '1': '0' } },
  };
  it('uguale → corretto; una cella sbagliata → una transizione; Moore → modello', () => {
    expect(detectAutomatonByName(m, m).correct).toBe(true);
    const bad: MealyFsm = { ...m, next: { ...m.next, '01': { '0': '01', '1': '01' } } };
    expect(detectAutomatonByName(bad, m).errors).toEqual([{ itemId: 'aut.transition', count: 1 }]);
    const moore: MooreFsm = { ...m, kind: 'moore', output: { '00': '0', '01': '1' } };
    expect(detectAutomatonByName(moore, m).errors.map((e) => e.itemId)).toContain('aut.model');
  });
});
