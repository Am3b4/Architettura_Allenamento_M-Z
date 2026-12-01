import { describe, expect, it } from 'vitest';
import { backupDue, timeByType, topErrors, voteTrend } from './stats';
import type { Attempt, ExamSession } from './types';

function att(i: number, over: Partial<Attempt> = {}): Attempt {
  return {
    id: `a${i}`,
    exerciseId: `gen:ca2:2:${i}`,
    title: 'x',
    examType: 'E6',
    rubricId: 'E6-ca2',
    topics: ['num.ca2'],
    mode: 'training',
    startedAt: new Date(2026, 0, 1 + i).toISOString(),
    durationSec: 60,
    status: 'done',
    answers: {},
    result: [],
    score: 1,
    max: 2,
    ...over,
  };
}
const err = (...ids: string[]) => [{ partId: 'a', score: 0, max: 1, errors: ids }];

describe('statistiche (UAC-STA-2)', () => {
  it('top 5 errori più frequenti', () => {
    const list = [
      att(1, { result: err('x', 'y') }),
      att(2, { result: err('x', 'z') }),
      att(3, { result: err('x', 'y', 'a', 'b', 'c') }),
    ];
    expect(topErrors(list)).toEqual([
      { errorId: 'x', count: 3 },
      { errorId: 'y', count: 2 },
      { errorId: 'a', count: 1 },
      { errorId: 'b', count: 1 },
      { errorId: 'c', count: 1 },
    ]);
  });

  it('tempo medio per tipologia (solo tentativi corretti con durata)', () => {
    const list = [
      att(1, { durationSec: 60 }),
      att(2, { durationSec: 120 }),
      att(3, { durationSec: 600, status: 'seen' }),
      att(4, { examType: 'E5', durationSec: 0 }),
      att(5, { examType: null, durationSec: 30 }),
    ];
    expect(timeByType(list)).toEqual([{ key: 'E6', attempts: 2, avgSec: 90 }]);
  });

  it('andamento dei voti: solo simulazioni corrette, in ordine di data', () => {
    const ex = (id: string, date: string, status: ExamSession['status'], vote?: number) =>
      ({
        id,
        createdAt: date,
        submittedAt: date,
        config: { durationMin: 150, dsa: false, dsaCount: 4, allowPause: false },
        items: [],
        answers: [],
        elapsedSec: 0,
        runningSince: null,
        status,
        ...(vote === undefined ? {} : { vote }),
      }) as ExamSession;
    const t = voteTrend([
      ex('b', '2026-02-01', 'graded', 21),
      ex('c', '2026-03-01', 'submitted', 10),
      ex('a', '2026-01-01', 'graded', 15.5),
    ]);
    expect(t.map((x) => [x.id, x.vote])).toEqual([
      ['a', 15.5],
      ['b', 21],
    ]);
  });
});

describe('promemoria backup (UAC-STA-7)', () => {
  const now = new Date('2026-05-20T12:00:00Z');
  it('≥ 20 tentativi e nessun export negli ultimi 14 giorni', () => {
    expect(backupDue(19, undefined, now)).toBe(false);
    expect(backupDue(20, undefined, now)).toBe(true);
    expect(backupDue(20, '2026-05-10T00:00:00Z', now)).toBe(false);
    expect(backupDue(25, '2026-05-01T00:00:00Z', now)).toBe(true);
  });
});
