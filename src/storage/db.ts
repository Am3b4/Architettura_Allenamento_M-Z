// Local persistence on IndexedDB with in-memory fallback. No data leaves the browser.
import type { TopicId } from '../engine/grading';
import { migrateExport, migrateRecord } from './migrations';
import { applyAttempt } from './review';
import { SCHEMA_VERSION } from './types';
import type { Attempt, ExamSession, ExportFile, ReviewItem } from './types';

export type ImportResult = { ok: true; attempts: number } | { ok: false; error: string };

export interface Store {
  /** false when running in memory only (e.g. private browsing): data is lost on close. */
  persistent: boolean;
  putAttempt(a: Attempt): Promise<void>;
  /** Saves an attempt and updates the review queue in a single atomic transaction. */
  recordAttempt(a: Attempt, topicOf: (errorId: string) => TopicId | undefined): Promise<void>;
  getAttempt(id: string): Promise<Attempt | undefined>;
  /** Most recent first. */
  listAttempts(): Promise<Attempt[]>;
  listReview(): Promise<ReviewItem[]>;
  /** Replaces the whole review queue. */
  putReview(items: ReviewItem[]): Promise<void>;
  putExam(e: ExamSession): Promise<void>;
  getExam(id: string): Promise<ExamSession | undefined>;
  deleteExam(id: string): Promise<void>;
  /** Most recent first. */
  listExams(): Promise<ExamSession[]>;
  /** Small local settings (e.g. 'lastExportAt'); not exported. */
  getMeta(key: string): Promise<unknown>;
  setMeta(key: string, value: unknown): Promise<void>;
  exportData(): Promise<ExportFile>;
  /** Validates, migrates and replaces ALL data; on error nothing changes. */
  importData(data: unknown): Promise<ImportResult>;
  clearStats(): Promise<void>;
  clearReview(): Promise<void>;
  clearAll(): Promise<void>;
}

const DB_NAME = 'allenamento-mz';

function byRecent(list: Attempt[]): Attempt[] {
  return [...list].sort((a, b) => (Date.parse(b.startedAt) || 0) - (Date.parse(a.startedAt) || 0));
}

function examsByRecent(list: ExamSession[]): ExamSession[] {
  return [...list].sort((a, b) => (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0));
}

function buildExport(attempts: Attempt[], review: ReviewItem[], exams: ExamSession[]): ExportFile {
  return {
    app: 'allenamento-architettura-mz',
    schemaVersion: SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    attempts: byRecent(attempts),
    review,
    exams: examsByRecent(exams),
  };
}

export function memoryStore(): Store {
  let attempts = new Map<string, Attempt>();
  let review: ReviewItem[] = [];
  let exams = new Map<string, ExamSession>();
  let meta = new Map<string, unknown>();
  const clone = <T>(x: T): T => structuredClone(x);
  return {
    persistent: false,
    async putAttempt(a) {
      attempts.set(a.id, clone(a));
    },
    async recordAttempt(a, topicOf) {
      attempts.set(a.id, clone(a));
      review = clone(applyAttempt(review, a, topicOf));
    },
    async getAttempt(id) {
      const a = attempts.get(id);
      return a ? clone(a) : undefined;
    },
    async listAttempts() {
      return byRecent([...attempts.values()]).map(clone);
    },
    async listReview() {
      return clone(review);
    },
    async putReview(items) {
      review = clone(items);
    },
    async putExam(e) {
      exams.set(e.id, clone(e));
    },
    async getExam(id) {
      const e = exams.get(id);
      return e ? clone(e) : undefined;
    },
    async deleteExam(id) {
      exams.delete(id);
    },
    async listExams() {
      return examsByRecent([...exams.values()]).map(clone);
    },
    async getMeta(key) {
      return clone(meta.get(key));
    },
    async setMeta(key, value) {
      meta.set(key, clone(value));
    },
    async exportData() {
      return clone(buildExport([...attempts.values()], review, [...exams.values()]));
    },
    async importData(data) {
      const m = migrateExport(data);
      if ('error' in m) return { ok: false, error: m.error };
      attempts = new Map(m.attempts.map((a) => [a.id, clone(a)]));
      review = clone(m.review);
      exams = new Map(m.exams.map((e) => [e.id, clone(e)]));
      return { ok: true, attempts: m.attempts.length };
    },
    async clearStats() {
      attempts = new Map();
      exams = new Map();
    },
    async clearReview() {
      review = [];
    },
    async clearAll() {
      attempts = new Map();
      review = [];
      exams = new Map();
      meta = new Map();
    },
  };
}

function req<T>(r: IDBRequest<T>): Promise<T> {
  return new Promise((res, rej) => {
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}

function done(tx: IDBTransaction): Promise<void> {
  return new Promise((res, rej) => {
    tx.oncomplete = () => res();
    tx.onerror = () => rej(tx.error);
    tx.onabort = () => rej(tx.error ?? new Error('transaction aborted'));
  });
}

type ReviewRow = ReviewItem & { _seq: number };

function idbStore(db: IDBDatabase): Store {
  const readAll = <T>(name: string): Promise<T[]> =>
    req(db.transaction(name, 'readonly').objectStore(name).getAll() as IDBRequest<T[]>);
  const listReview = async (): Promise<ReviewItem[]> => {
    const rows = await readAll<ReviewRow>('review');
    return rows
      .sort((a, b) => a._seq - b._seq)
      .map((row) => {
        const { _seq, ...rest } = row;
        void _seq;
        return rest;
      });
  };
  const writeReview = (os: IDBObjectStore, items: ReviewItem[]) => {
    os.clear();
    items.forEach((it, i) => os.put({ ...it, _seq: i }));
  };
  return {
    persistent: true,
    async putAttempt(a) {
      const tx = db.transaction('attempts', 'readwrite');
      const donePromise = done(tx);
      tx.objectStore('attempts').put(a);
      await donePromise;
    },
    async recordAttempt(a, topicOf) {
      const tx = db.transaction(['attempts', 'review'], 'readwrite');
      const donePromise = done(tx);
      tx.objectStore('attempts').put(a);
      const reviewStore = tx.objectStore('review');
      const r = reviewStore.getAll() as IDBRequest<ReviewRow[]>;
      r.onsuccess = () => {
        const current = r.result
          .sort((x, y) => x._seq - y._seq)
          .map((row) => {
            const { _seq, ...rest } = row;
            void _seq;
            return rest;
          });
        writeReview(reviewStore, applyAttempt(current, a, topicOf));
      };
      await donePromise;
    },
    async getAttempt(id) {
      const r = await req(db.transaction('attempts').objectStore('attempts').get(id));
      return r as Attempt | undefined;
    },
    async listAttempts() {
      return byRecent(await readAll<Attempt>('attempts'));
    },
    listReview,
    async putReview(items) {
      const tx = db.transaction('review', 'readwrite');
      writeReview(tx.objectStore('review'), items);
      await done(tx);
    },
    async putExam(e) {
      const tx = db.transaction('exams', 'readwrite');
      tx.objectStore('exams').put(e);
      await done(tx);
    },
    async getExam(id) {
      const r = await req(db.transaction('exams').objectStore('exams').get(id));
      return r as ExamSession | undefined;
    },
    async deleteExam(id) {
      const tx = db.transaction('exams', 'readwrite');
      tx.objectStore('exams').delete(id);
      await done(tx);
    },
    async listExams() {
      return examsByRecent(await readAll<ExamSession>('exams'));
    },
    async getMeta(key) {
      return req(db.transaction('meta').objectStore('meta').get(key));
    },
    async setMeta(key, value) {
      const tx = db.transaction('meta', 'readwrite');
      tx.objectStore('meta').put(value, key);
      await done(tx);
    },
    async exportData() {
      const tx = db.transaction(['attempts', 'review', 'exams'], 'readonly');
      const donePromise = done(tx);
      const [attempts, rows, exams] = await Promise.all([
        req(tx.objectStore('attempts').getAll() as IDBRequest<Attempt[]>),
        req(tx.objectStore('review').getAll() as IDBRequest<ReviewRow[]>),
        req(tx.objectStore('exams').getAll() as IDBRequest<ExamSession[]>),
      ]);
      await donePromise;
      const review = rows
        .sort((a, b) => a._seq - b._seq)
        .map((row) => {
          const { _seq, ...rest } = row;
          void _seq;
          return rest;
        });
      return buildExport(attempts, review, exams);
    },
    async importData(data) {
      const m = migrateExport(data);
      if ('error' in m) return { ok: false, error: m.error };
      try {
        const tx = db.transaction(['attempts', 'review', 'exams'], 'readwrite');
        const as = tx.objectStore('attempts');
        as.clear();
        m.attempts.forEach((a) => as.put(a));
        writeReview(tx.objectStore('review'), m.review);
        const es = tx.objectStore('exams');
        es.clear();
        m.exams.forEach((e) => es.put(e));
        await done(tx);
      } catch {
        return {
          ok: false,
          error: 'Importazione non riuscita: i dati esistenti non sono stati modificati.',
        };
      }
      return { ok: true, attempts: m.attempts.length };
    },
    async clearStats() {
      const tx = db.transaction(['attempts', 'exams'], 'readwrite');
      tx.objectStore('attempts').clear();
      tx.objectStore('exams').clear();
      await done(tx);
    },
    async clearReview() {
      const tx = db.transaction('review', 'readwrite');
      tx.objectStore('review').clear();
      await done(tx);
    },
    async clearAll() {
      const tx = db.transaction(['attempts', 'review', 'meta', 'exams'], 'readwrite');
      tx.objectStore('attempts').clear();
      tx.objectStore('review').clear();
      tx.objectStore('meta').clear();
      tx.objectStore('exams').clear();
      await done(tx);
    },
  };
}

function openDb(factory: IDBFactory, onClose?: () => void): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const r = factory.open(DB_NAME, SCHEMA_VERSION);
    r.onupgradeneeded = (ev) => {
      const db = r.result;
      const tx = r.transaction!;
      const old = ev.oldVersion;
      if (old < 2) db.createObjectStore('exams', { keyPath: 'id' });
      if (old < 1) {
        const a = db.createObjectStore('attempts', { keyPath: 'id' });
        a.createIndex('startedAt', 'startedAt');
        db.createObjectStore('review', { autoIncrement: true });
        db.createObjectStore('meta');
      } else {
        // Existing database: migrate every attempt record in place.
        const cur = tx.objectStore('attempts').openCursor();
        cur.onsuccess = () => {
          const c = cur.result;
          if (!c) return;
          c.update(migrateRecord(c.value as Record<string, unknown>, old));
          c.continue();
        };
        cur.onerror = () => tx.abort();
      }
    };
    r.onsuccess = () => {
      const db = r.result;
      db.onversionchange = () => {
        db.close();
        onClose?.();
      };
      db.onclose = () => onClose?.();
      resolve(db);
    };
    r.onerror = () => reject(r.error);
    r.onblocked = () => reject(new Error('blocked'));
  });
}

export async function openStore(factory?: IDBFactory, onClose?: () => void): Promise<Store> {
  try {
    const f = factory ?? (typeof indexedDB !== 'undefined' ? indexedDB : undefined);
    if (!f) return memoryStore();
    return idbStore(await openDb(f, onClose));
  } catch {
    return memoryStore();
  }
}
