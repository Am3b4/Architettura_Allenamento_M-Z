// Local persistence on IndexedDB with in-memory fallback. No data leaves the browser.
import { migrateExport, migrateRecord } from './migrations';
import { SCHEMA_VERSION } from './types';
import type { Attempt, ExportFile, ReviewItem } from './types';

export type ImportResult = { ok: true; attempts: number } | { ok: false; error: string };

export interface Store {
  /** false when running in memory only (e.g. private browsing): data is lost on close. */
  persistent: boolean;
  putAttempt(a: Attempt): Promise<void>;
  getAttempt(id: string): Promise<Attempt | undefined>;
  /** Most recent first. */
  listAttempts(): Promise<Attempt[]>;
  listReview(): Promise<ReviewItem[]>;
  /** Replaces the whole review queue. */
  putReview(items: ReviewItem[]): Promise<void>;
  exportData(): Promise<ExportFile>;
  /** Validates, migrates and replaces ALL data; on error nothing changes. */
  importData(data: unknown): Promise<ImportResult>;
  clearAll(): Promise<void>;
}

const DB_NAME = 'allenamento-mz';

function byRecent(list: Attempt[]): Attempt[] {
  return [...list].sort((a, b) =>
    a.startedAt < b.startedAt ? 1 : a.startedAt > b.startedAt ? -1 : 0,
  );
}

function buildExport(attempts: Attempt[], review: ReviewItem[]): ExportFile {
  return {
    app: 'allenamento-architettura-mz',
    schemaVersion: SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    attempts: byRecent(attempts),
    review,
  };
}

export function memoryStore(): Store {
  let attempts = new Map<string, Attempt>();
  let review: ReviewItem[] = [];
  const clone = <T>(x: T): T => structuredClone(x);
  return {
    persistent: false,
    async putAttempt(a) {
      attempts.set(a.id, clone(a));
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
    async exportData() {
      return clone(buildExport([...attempts.values()], review));
    },
    async importData(data) {
      const m = migrateExport(data);
      if ('error' in m) return { ok: false, error: m.error };
      attempts = new Map(m.attempts.map((a) => [a.id, clone(a)]));
      review = clone(m.review);
      return { ok: true, attempts: m.attempts.length };
    },
    async clearAll() {
      attempts = new Map();
      review = [];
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
      tx.objectStore('attempts').put(a);
      await done(tx);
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
    async exportData() {
      return buildExport(await readAll<Attempt>('attempts'), await listReview());
    },
    async importData(data) {
      const m = migrateExport(data);
      if ('error' in m) return { ok: false, error: m.error };
      try {
        const tx = db.transaction(['attempts', 'review'], 'readwrite');
        const as = tx.objectStore('attempts');
        as.clear();
        m.attempts.forEach((a) => as.put(a));
        writeReview(tx.objectStore('review'), m.review);
        await done(tx);
      } catch {
        return {
          ok: false,
          error: 'Importazione non riuscita: i dati esistenti non sono stati modificati.',
        };
      }
      return { ok: true, attempts: m.attempts.length };
    },
    async clearAll() {
      const tx = db.transaction(['attempts', 'review', 'meta'], 'readwrite');
      tx.objectStore('attempts').clear();
      tx.objectStore('review').clear();
      tx.objectStore('meta').clear();
      await done(tx);
    },
  };
}

function openDb(factory: IDBFactory): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const r = factory.open(DB_NAME, SCHEMA_VERSION);
    r.onupgradeneeded = (ev) => {
      const db = r.result;
      const tx = r.transaction!;
      const old = ev.oldVersion;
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
      }
    };
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
    r.onblocked = () => reject(new Error('blocked'));
  });
}

export async function openStore(factory?: IDBFactory): Promise<Store> {
  try {
    const f = factory ?? (typeof indexedDB !== 'undefined' ? indexedDB : undefined);
    if (!f) return memoryStore();
    return idbStore(await openDb(f));
  } catch {
    return memoryStore();
  }
}
