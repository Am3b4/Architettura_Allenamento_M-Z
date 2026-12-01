import { describe, expect, it } from 'vitest';
import { applyAttempt, dueItems, isActive, sourceKey } from './review';
import type { Attempt, ReviewItem } from './types';

const T0 = new Date('2026-03-01T10:00:00Z');
const day = (n: number) => new Date(T0.getTime() + n * 86_400_000);
const topicOf = (id: string) => (id.startsWith('e5.') ? 'num.ieee754.enc' : undefined);

function att(id: string, over: Partial<Attempt> = {}): Attempt {
  return {
    id,
    exerciseId: 'gen:ieee-half:2:111',
    title: 'IEEE',
    examType: 'E5',
    rubricId: 'E5',
    topics: ['num.ieee754'],
    mode: 'training',
    startedAt: T0.toISOString(),
    durationSec: 60,
    status: 'done',
    answers: {},
    result: [
      { partId: 'a', score: 1, max: 2, errors: ['e5.enc.bias'] },
      { partId: 'b', score: 2, max: 2, errors: [] },
    ],
    score: 3,
    max: 4,
    ...over,
  };
}
const correct = (id: string, over: Partial<Attempt> = {}) =>
  att(id, {
    mode: 'review',
    exerciseId: 'gen:ieee-half:2:999',
    result: [{ partId: 'a', score: 2, max: 2, errors: [] }],
    score: 4,
    ...over,
  });
const wrong = (id: string) =>
  correct(id, { result: [{ partId: 'a', score: 0, max: 2, errors: [] }] });

describe('coda di ripasso (UAC-REV-1)', () => {
  it('una parte < 100% crea una voce con argomento, tipo di errore e scadenza a 1 giorno', () => {
    const q = applyAttempt([], att('a1'), topicOf, T0);
    expect(q).toHaveLength(1);
    expect(q[0]).toMatchObject({
      exerciseRef: 'gen:ieee-half:2:111',
      topic: 'num.ieee754.enc',
      errorId: 'e5.enc.bias',
      box: 1,
      dueAt: day(1).toISOString(),
    });
  });

  it('parte persa senza errore riconosciuto → voce "part:<id>" sull’argomento dell’esercizio', () => {
    const a = att('a1', { result: [{ partId: 'c', score: 0, max: 1, errors: [] }] });
    expect(applyAttempt([], a, topicOf, T0)[0]).toMatchObject({
      errorId: 'part:c',
      topic: 'num.ieee754',
    });
  });

  it('lo stesso errore sulla stessa sorgente aggiorna la voce (box 1) invece di duplicarla', () => {
    let q = applyAttempt([], att('a1'), topicOf, T0);
    q = q.map((it) => ({ ...it, box: 3 as const }));
    q = applyAttempt(q, att('a2', { exerciseId: 'gen:ieee-half:2:222' }), topicOf, day(2));
    expect(q).toHaveLength(1);
    expect(q[0]).toMatchObject({ box: 1, dueAt: day(3).toISOString() });
  });

  it('tentativi corretti o "soluzione vista" in allenamento non creano voci', () => {
    expect(applyAttempt([], att('a1', { result: [], status: 'seen' }), topicOf, T0)).toEqual([]);
    expect(applyAttempt([], correct('a1', { mode: 'training' }), topicOf, T0)).toEqual([]);
  });

  it('salvare di nuovo lo stesso tentativo (autovalutazione cambiata) è idempotente', () => {
    const q1 = applyAttempt([], att('a1'), topicOf, T0);
    expect(applyAttempt(q1, att('a1'), topicOf, T0)).toEqual(q1);
    // Self-assessment corrected to full marks: the item created by it disappears.
    const fixed = att('a1', { result: [{ partId: 'a', score: 2, max: 2, errors: [] }] });
    expect(applyAttempt(q1, fixed, topicOf, T0)).toEqual([]);
  });
});

describe('box di Leitner (UAC-REV-2)', () => {
  it('ripasso corretto: 1 → 2 → 3 → 4 → archiviata, con scadenze 3, 7, 14 giorni', () => {
    let q = applyAttempt([], att('a1'), topicOf, T0);
    const steps: [number, number][] = [
      [2, 3],
      [3, 7],
      [4, 14],
    ];
    let t = 1;
    for (const [box, days] of steps) {
      q = applyAttempt(q, correct(`r${box}`), topicOf, day(t));
      expect(q[0]).toMatchObject({ box, dueAt: day(t + days).toISOString() });
      t += days;
    }
    q = applyAttempt(q, correct('r5'), topicOf, day(t));
    expect(q[0]!.archivedAt).toBe(day(t).toISOString());
    expect(q.filter(isActive)).toEqual([]);
  });

  it('ripasso sbagliato: torna al box 1', () => {
    let q = applyAttempt([], att('a1'), topicOf, T0);
    q = applyAttempt(q, correct('r1'), topicOf, day(1));
    q = applyAttempt(q, correct('r2'), topicOf, day(4));
    expect(q[0]!.box).toBe(3);
    q = applyAttempt(q, wrong('r3'), topicOf, day(11));
    expect(q.filter(isActive)[0]).toMatchObject({ box: 1, dueAt: day(12).toISOString() });
  });

  it('rivalutare un ripasso ne annulla l’effetto precedente', () => {
    let q = applyAttempt([], att('a1'), topicOf, T0);
    const base = q;
    q = applyAttempt(q, correct('r1'), topicOf, day(1));
    expect(q[0]!.box).toBe(2);
    q = applyAttempt(q, wrong('r1'), topicOf, day(1));
    expect(q[0]).toMatchObject({ box: 1, dueAt: day(2).toISOString() });
    q = applyAttempt(q, correct('r1'), topicOf, day(1));
    expect(q[0]).toMatchObject({ box: 2 });
    // Undo to the original state is exact.
    const undone = applyAttempt(q, { ...correct('r1'), mode: 'training' }, topicOf, day(1));
    expect(undone.map(({ box, dueAt }) => ({ box, dueAt }))).toEqual(
      base.map(({ box, dueAt }) => ({ box, dueAt })),
    );
  });

  it('il ripasso muove solo le voci della stessa sorgente', () => {
    let q = applyAttempt([], att('a1'), topicOf, T0);
    q = applyAttempt(q, att('b1', { exerciseId: 'bank:e2-01' }), topicOf, T0);
    q = applyAttempt(q, correct('r1'), topicOf, day(1));
    const byRef = Object.fromEntries(q.map((it) => [sourceKey(it.exerciseRef), it.box]));
    expect(byRef).toEqual({ 'gen:ieee-half:2': 2, 'bank:e2-01': 1 });
  });

  it('preserva il giorno e l’ora locale nelle scadenze e ripristina exerciseRef in undo', () => {
    const start = new Date(2026, 2, 28, 12, 0, 0); // Mar 28 (giorno prima dell'ora legale EU)
    let q = applyAttempt([], att('a1', { exerciseId: 'gen:ieee-half:2:111' }), topicOf, start);
    const dueDate = new Date(q[0]!.dueAt);
    expect(dueDate.getDate()).toBe(29);
    expect(dueDate.getHours()).toBe(12);
    q = applyAttempt(
      q,
      att('a2', { exerciseId: 'gen:ieee-half:2:222' }),
      topicOf,
      new Date(2026, 2, 29, 12, 0, 0),
    );
    expect(q[0]!.exerciseRef).toBe('gen:ieee-half:2:222');
    const undone = applyAttempt(
      q,
      att('a2', {
        exerciseId: 'gen:ieee-half:2:222',
        result: [{ partId: 'a', score: 2, max: 2, errors: [] }],
      }),
      topicOf,
      new Date(2026, 2, 29, 12, 0, 0),
    );
    expect(undone[0]!.exerciseRef).toBe('gen:ieee-half:2:111');
  });
});

describe('scadenze (UAC-REV-5)', () => {
  it('conta le voci attive scadute entro la fine della giornata', () => {
    const q: ReviewItem[] = [
      { exerciseRef: 'x', topic: 't', errorId: 'e', box: 1, dueAt: day(0).toISOString() },
      { exerciseRef: 'y', topic: 't', errorId: 'e', box: 1, dueAt: day(5).toISOString() },
      {
        exerciseRef: 'z',
        topic: 't',
        errorId: 'e',
        box: 4,
        dueAt: day(0).toISOString(),
        archivedAt: day(0).toISOString(),
      },
    ];
    expect(dueItems(q, day(1)).map((i) => i.exerciseRef)).toEqual(['x']);
  });

  it('sourceKey: generatore+difficoltà o esercizio della banca', () => {
    expect(sourceKey('gen:ca2:3:42')).toBe('gen:ca2:3');
    expect(sourceKey('bank:e1-05')).toBe('bank:e1-05');
  });
});
