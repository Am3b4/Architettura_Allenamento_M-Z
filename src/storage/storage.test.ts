import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it } from 'vitest';
import { memoryStore, openStore } from './db';
import type { Store } from './db';
import { migrateExport } from './migrations';
import { errorCounts, examTypeStats, topicStats, weakTopics } from './stats';
import { SCHEMA_VERSION } from './types';
import type { Attempt, ExamSession, ReviewItem } from './types';

function att(i: number, over: Partial<Attempt> = {}): Attempt {
  return {
    id: `a${i}`,
    exerciseId: `gen:E1:${i}`,
    title: `Es ${i}`,
    examType: 'E1',
    rubricId: 'E1',
    topics: ['numeri'],
    mode: 'training',
    startedAt: new Date(2026, 0, 1 + i).toISOString(),
    durationSec: 60,
    status: 'done',
    answers: { x: '1' },
    result: [{ partId: 'p', score: 1, max: 2, errors: ['err1'] }],
    score: 1,
    max: 2,
    ...over,
  };
}
const rev: ReviewItem[] = [
  {
    exerciseRef: 'gen:E1:1',
    topic: 'numeri',
    errorId: 'err1',
    box: 2,
    dueAt: '2026-02-01T00:00:00.000Z',
  },
  {
    exerciseRef: 'gen:E1:2',
    topic: 'boole',
    errorId: 'err2',
    box: 1,
    dueAt: '2026-02-02T00:00:00.000Z',
  },
];

const stores: Array<[string, () => Promise<Store>]> = [
  ['indexeddb', () => openStore(new IDBFactory())],
  ['memory', async () => memoryStore()],
];

describe.each(stores)('store (%s)', (_name, make) => {
  it('stores and lists attempts, most recent first', async () => {
    const s = await make();
    await s.putAttempt(att(1));
    await s.putAttempt(att(3));
    await s.putAttempt(att(2));
    expect((await s.listAttempts()).map((a) => a.id)).toEqual(['a3', 'a2', 'a1']);
    expect((await s.getAttempt('a2'))?.title).toBe('Es 2');
    expect(await s.getAttempt('zz')).toBeUndefined();
  });

  it('round-trips export -> import -> export', async () => {
    const s = await make();
    for (let i = 0; i < 4; i++) await s.putAttempt(att(i));
    await s.putReview(rev);
    const e1 = await s.exportData();
    const json = JSON.parse(JSON.stringify(e1));
    const other = await make();
    expect(await other.importData(json)).toEqual({ ok: true, attempts: 4 });
    const e2 = await other.exportData();
    expect(e2.attempts).toEqual(e1.attempts);
    expect(e2.review).toEqual(e1.review);
    expect(e2.schemaVersion).toBe(SCHEMA_VERSION);
  });

  it('clearAll empties everything', async () => {
    const s = await make();
    await s.putAttempt(att(1));
    await s.putReview(rev);
    await s.clearAll();
    expect(await s.listAttempts()).toEqual([]);
    expect(await s.listReview()).toEqual([]);
  });

  it('invalid import leaves data untouched', async () => {
    const s = await make();
    await s.putAttempt(att(1));
    await s.putReview(rev);
    const bad = [
      null,
      { app: 'other' },
      { app: 'allenamento-architettura-mz', schemaVersion: 1, attempts: [{ id: 'x' }], review: [] },
      {
        app: 'allenamento-architettura-mz',
        schemaVersion: SCHEMA_VERSION + 1,
        attempts: [],
        review: [],
      },
    ];
    for (const b of bad) {
      const r = await s.importData(b);
      expect(r.ok).toBe(false);
    }
    expect((await s.listAttempts()).map((a) => a.id)).toEqual(['a1']);
    expect(await s.listReview()).toEqual(rev);
  });

  it('import replaces existing data', async () => {
    const s = await make();
    await s.putAttempt(att(9));
    const src = await make();
    await src.putAttempt(att(1));
    expect((await s.importData(await src.exportData())).ok).toBe(true);
    expect((await s.listAttempts()).map((a) => a.id)).toEqual(['a1']);
  });

  it('recordAttempt saves attempt and updates review queue atomically', async () => {
    const s = await make();
    await s.recordAttempt(att(1), () => 'num.ieee754.enc');
    expect((await s.listAttempts()).map((a) => a.id)).toEqual(['a1']);
    const q = await s.listReview();
    expect(q).toHaveLength(1);
    expect(q[0]!.errorId).toBe('err1');
  });
});

describe('persistence', () => {
  it('data survives reopening (UAC-STA-1)', async () => {
    const f = new IDBFactory();
    const s1 = await openStore(f);
    expect(s1.persistent).toBe(true);
    await s1.putAttempt(att(1));
    const s2 = await openStore(f);
    expect((await s2.listAttempts()).length).toBe(1);
  });

  it('falls back to memory when IndexedDB fails', async () => {
    const broken = {
      open() {
        throw new Error('denied');
      },
    } as unknown as IDBFactory;
    const s = await openStore(broken);
    expect(s.persistent).toBe(false);
    await s.putAttempt(att(1));
    expect((await s.listAttempts()).length).toBe(1);
  });

  it('migrates existing IndexedDB records on upgrade (v0 -> v1)', async () => {
    const f = new IDBFactory();
    // Simulate a legacy database at IndexedDB version 1 is not possible (current is 1),
    // so just check the record migration through import of a v0 export instead.
    const s = await openStore(f);
    const legacy = att(1) as unknown as Record<string, unknown>;
    delete legacy['status'];
    const r = await s.importData({
      app: 'allenamento-architettura-mz',
      schemaVersion: 0,
      attempts: [legacy],
      review: [],
    });
    expect(r).toEqual({ ok: true, attempts: 1 });
    expect((await s.getAttempt('a1'))?.status).toBe('done');
  });
});

describe('migrateExport', () => {
  it('rejects future versions with an Italian message', () => {
    const r = migrateExport({
      app: 'allenamento-architettura-mz',
      schemaVersion: 99,
      attempts: [],
      review: [],
    });
    expect(r).toEqual({ error: expect.stringContaining('versione più recente') });
  });
  it('rejects duplicate ids', () => {
    const r = migrateExport({
      app: 'allenamento-architettura-mz',
      schemaVersion: 1,
      attempts: [att(1), att(1)],
      review: [],
    });
    expect('error' in r).toBe(true);
  });
});

describe('stats', () => {
  const data: Attempt[] = [
    att(1, { topics: ['a'], score: 2, max: 2 }),
    att(2, { topics: ['a'], score: 0, max: 2 }),
    att(3, { topics: ['a', 'b'], score: 1, max: 2 }),
    att(4, { topics: ['b'], score: 2, max: 2, status: 'seen', examType: 'E2' }),
    att(5, { topics: ['b'], score: 2, max: 2, examType: 'E2' }),
    att(6, { topics: ['c'], score: 0, max: 2 }),
  ];
  it('computes topic stats, counting seen as 0%', () => {
    const t = Object.fromEntries(topicStats(data).map((s) => [s.topic, s]));
    expect(t['a']).toEqual({ topic: 'a', attempts: 3, avgPct: 0.5 });
    expect(t['b']?.attempts).toBe(3);
    expect(t['b']?.avgPct).toBeCloseTo((0.5 + 0 + 1) / 3);
  });
  it('weakTopics needs minAttempts and orders by average', () => {
    expect(weakTopics(data).map((s) => s.topic)).toEqual(['a', 'b']);
    expect(weakTopics(data, 1).map((s) => s.topic)).toEqual(['a']);
    expect(weakTopics(data, 3, 1).map((s) => s.topic)).toEqual(['c', 'a', 'b']);
  });
  it('computes exam type stats and error counts', () => {
    const e = examTypeStats(data);
    expect(e.find((x) => x.key === 'E2')).toEqual({ key: 'E2', attempts: 2, avgPct: 0.5 });
    expect(errorCounts(data)).toEqual({ err1: 6 });
  });
});

function exam(id: string, createdAt: string): ExamSession {
  return {
    id,
    createdAt,
    config: { durationMin: 150, dsa: false, dsaCount: 4, allowPause: false },
    items: [{ exerciseId: 'bank:e1-01', examType: 'E1', rubricId: 'E1', title: 'x', points: 7 }],
    answers: [{ a: '1' }],
    elapsedSec: 10,
    runningSince: null,
    status: 'running',
  };
}

describe('schema v2: simulazioni e metadati', () => {
  it('aggiorna un database v1 esistente senza perdere i tentativi', async () => {
    const f = new IDBFactory();
    await new Promise<void>((res, rej) => {
      const r = f.open('allenamento-mz', 1);
      r.onupgradeneeded = () => {
        const db = r.result;
        db.createObjectStore('attempts', { keyPath: 'id' }).createIndex('startedAt', 'startedAt');
        db.createObjectStore('review', { autoIncrement: true });
        db.createObjectStore('meta');
        r.transaction!.objectStore('attempts').put(att(1, { status: 'seen' }));
      };
      r.onsuccess = () => {
        r.result.close();
        res();
      };
      r.onerror = () => rej(r.error);
    });
    const s = await openStore(f);
    expect(s.persistent).toBe(true);
    expect((await s.getAttempt('a1'))?.status).toBe('seen');
    await s.putExam(exam('x1', '2026-01-01T10:00:00Z'));
    expect((await s.listExams()).map((e) => e.id)).toEqual(['x1']);
  });

  for (const [name, make] of [
    ['memoria', async () => memoryStore()],
    ['IndexedDB', async () => openStore(new IDBFactory())],
  ] as const) {
    it(`${name}: simulazioni in ordine recente, export/import e azzeramento`, async () => {
      const s = await make();
      await s.putExam(exam('old', '2026-01-01T10:00:00Z'));
      await s.putExam(exam('new', '2026-02-01T10:00:00Z'));
      await s.setMeta('lastExportAt', '2026-02-02T00:00:00Z');
      expect(await s.getMeta('lastExportAt')).toBe('2026-02-02T00:00:00Z');
      expect((await s.listExams()).map((e) => e.id)).toEqual(['new', 'old']);
      const data = await s.exportData();
      expect(data.exams).toHaveLength(2);
      await s.clearAll();
      expect(await s.listExams()).toEqual([]);
      expect(await s.getMeta('lastExportAt')).toBeUndefined();
      expect(await s.importData(JSON.parse(JSON.stringify(data)))).toEqual({
        ok: true,
        attempts: 0,
      });
      expect((await s.getExam('old'))?.answers).toEqual([{ a: '1' }]);

      await s.putAttempt(att(1));
      await s.putReview(rev);
      await s.deleteExam('old');
      expect((await s.listExams()).map((e) => e.id)).toEqual(['new']);
      await s.clearStats();
      expect(await s.listAttempts()).toEqual([]);
      expect(await s.listExams()).toEqual([]);
      expect(await s.listReview()).toEqual(rev);
      await s.clearReview();
      expect(await s.listReview()).toEqual([]);
    });
  }

  it('un export v1 (senza simulazioni) si importa con elenco vuoto', () => {
    const r = migrateExport({
      app: 'allenamento-architettura-mz',
      schemaVersion: 1,
      attempts: [att(1)],
      review: [],
    });
    expect('error' in r ? r.error : r.exams).toEqual([]);
  });

  it('rifiuta una simulazione malformata', () => {
    const r = migrateExport({
      app: 'allenamento-architettura-mz',
      schemaVersion: 2,
      attempts: [],
      review: [],
      exams: [{ id: 1 }],
    });
    expect(r).toEqual({ error: expect.stringContaining('simulazione') });
  });

  it('rifiuta import con answers non stringa, chiavi prototype o simulazioni duplicate', () => {
    const badAnswers = att(1, { answers: { x: 123 as unknown as string } });
    expect(
      'error' in
        migrateExport({
          app: 'allenamento-architettura-mz',
          schemaVersion: 2,
          attempts: [badAnswers],
          review: [],
        }),
    ).toBe(true);
    const dupExams = migrateExport({
      app: 'allenamento-architettura-mz',
      schemaVersion: 2,
      attempts: [],
      review: [],
      exams: [exam('e1', '2026-01-01T10:00:00Z'), exam('e1', '2026-01-02T10:00:00Z')],
    });
    expect('error' in dupExams).toBe(true);
    const counts = errorCounts([
      att(1, { result: [{ partId: 'p', score: 0, max: 1, errors: ['toString', 'constructor'] }] }),
    ]);
    expect(counts['toString']).toBe(1);
    expect(counts['constructor']).toBe(1);
  });

  it('valida currentIndex e notes in ExamSession', () => {
    const valid = exam('e2', '2026-01-01T10:00:00Z');
    valid.currentIndex = 0;
    valid.notes = ['appunti esercizio 1'];
    const ok = migrateExport({
      app: 'allenamento-architettura-mz',
      schemaVersion: 2,
      attempts: [],
      review: [],
      exams: [valid],
    });
    expect('error' in ok).toBe(false);
    if (!('error' in ok)) {
      expect(ok.exams[0]!.currentIndex).toBe(0);
      expect(ok.exams[0]!.notes).toEqual(['appunti esercizio 1']);
    }
    const badIdx = migrateExport({
      app: 'allenamento-architettura-mz',
      schemaVersion: 2,
      attempts: [],
      review: [],
      exams: [{ ...valid, currentIndex: 5 }],
    });
    expect('error' in badIdx).toBe(true);
    const badNotes = migrateExport({
      app: 'allenamento-architettura-mz',
      schemaVersion: 2,
      attempts: [],
      review: [],
      exams: [{ ...valid, notes: ['a', 'b'] }],
    });
    expect('error' in badNotes).toBe(true);
    const withSeed = { ...valid, seed: 987654 };
    const okSeed = migrateExport({
      app: 'allenamento-architettura-mz',
      schemaVersion: 2,
      attempts: [],
      review: [],
      exams: [withSeed],
    });
    expect('error' in okSeed).toBe(false);
    if (!('error' in okSeed)) expect(okSeed.exams[0]!.seed).toBe(987654);
    const badSeed = migrateExport({
      app: 'allenamento-architettura-mz',
      schemaVersion: 2,
      attempts: [],
      review: [],
      exams: [{ ...valid, seed: -5 }],
    });
    expect('error' in badSeed).toBe(true);
  });
});
