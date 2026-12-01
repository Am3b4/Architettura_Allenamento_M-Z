// Pure migration functions for stored data and export files (UAC-STA-6).
import { SCHEMA_VERSION } from './types';
import type { Attempt, ExamSession, ExportFile, ReviewItem } from './types';

type RawRecord = Record<string, unknown>;

/**
 * MIGRATIONS[v] converts one attempt record from schema v-1 to schema v.
 * To add v2: bump SCHEMA_VERSION to 2 in types.ts and add
 *   2: (r) => ({ ...r, tags: [] })
 * Never edit an existing entry: old exports must keep migrating the same way.
 */
export const MIGRATIONS: Record<number, (record: RawRecord) => RawRecord> = {
  // v0 -> v1: the `status` field did not exist; every stored attempt was corrected.
  1: (r) => ({ ...r, status: r['status'] ?? 'done' }),
  // v1 -> v2: attempts unchanged (v2 adds the exam sessions store and export field).
  2: (r) => r,
};

function isObj(x: unknown): x is RawRecord {
  return typeof x === 'object' && x !== null && !Array.isArray(x);
}

/** Migrates a single attempt record from `fromVersion` to the current schema. */
export function migrateRecord(record: RawRecord, fromVersion: number): RawRecord {
  let r = record;
  for (let v = fromVersion + 1; v <= SCHEMA_VERSION; v++) {
    const m = MIGRATIONS[v];
    if (m) r = m(r);
  }
  return r;
}

export function isValidAttempt(a: unknown): a is Attempt {
  if (!isObj(a)) return false;
  const str = (k: string) => typeof a[k] === 'string';
  const num = (k: string) => typeof a[k] === 'number' && Number.isFinite(a[k]);
  return (
    str('id') &&
    str('exerciseId') &&
    str('title') &&
    str('rubricId') &&
    str('startedAt') &&
    !Number.isNaN(Date.parse(a['startedAt'] as string)) &&
    (a['mode'] === 'training' || a['mode'] === 'exam' || a['mode'] === 'review') &&
    (a['status'] === 'done' || a['status'] === 'seen') &&
    (a['examType'] === null || typeof a['examType'] === 'string') &&
    Array.isArray(a['topics']) &&
    a['topics'].every((t) => typeof t === 'string') &&
    isObj(a['answers']) &&
    Array.isArray(a['result']) &&
    a['result'].every((p) => isObj(p) && Array.isArray(p['errors'])) &&
    num('durationSec') &&
    num('score') &&
    num('max')
  );
}

export function isValidReview(r: unknown): r is ReviewItem {
  return (
    isObj(r) &&
    typeof r['exerciseRef'] === 'string' &&
    typeof r['topic'] === 'string' &&
    typeof r['errorId'] === 'string' &&
    typeof r['dueAt'] === 'string' &&
    typeof r['box'] === 'number' &&
    [1, 2, 3, 4].includes(r['box'])
  );
}

export function isValidExam(e: unknown): e is ExamSession {
  return (
    isObj(e) &&
    typeof e['id'] === 'string' &&
    typeof e['createdAt'] === 'string' &&
    isObj(e['config']) &&
    Array.isArray(e['items']) &&
    e['items'].every((i) => isObj(i) && typeof i['exerciseId'] === 'string') &&
    Array.isArray(e['answers']) &&
    typeof e['elapsedSec'] === 'number' &&
    (e['status'] === 'running' || e['status'] === 'submitted' || e['status'] === 'graded')
  );
}

/** Brings an export of any version <= SCHEMA_VERSION to the current one, validating it. */
export function migrateExport(data: unknown): ExportFile | { error: string } {
  if (!isObj(data) || data['app'] !== 'allenamento-architettura-mz') {
    return { error: 'File non valido: non è un export di Allenamento Architettura.' };
  }
  const version = data['schemaVersion'] ?? 0;
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 0) {
    return { error: 'File non valido: versione dello schema non riconosciuta.' };
  }
  if (version > SCHEMA_VERSION) {
    return { error: 'File creato da una versione più recente del sito: aggiorna la pagina.' };
  }
  const rawAttempts = data['attempts'];
  const rawReview = data['review'] ?? [];
  const rawExams = data['exams'] ?? [];
  if (!Array.isArray(rawAttempts) || !Array.isArray(rawReview) || !Array.isArray(rawExams)) {
    return { error: 'File non valido: mancano storico o coda di ripasso.' };
  }
  const attempts: Attempt[] = [];
  const ids = new Set<string>();
  for (const raw of rawAttempts) {
    if (!isObj(raw)) return { error: 'File non valido: tentativo malformato.' };
    const m = migrateRecord(raw, version);
    if (!isValidAttempt(m)) {
      return { error: 'File non valido: tentativo con campi mancanti o errati.' };
    }
    if (ids.has(m.id)) return { error: 'File non valido: identificativi duplicati.' };
    ids.add(m.id);
    attempts.push(m);
  }
  if (!rawReview.every(isValidReview)) {
    return { error: 'File non valido: voce di ripasso malformata.' };
  }
  if (!rawExams.every(isValidExam)) {
    return { error: 'File non valido: simulazione d’esame malformata.' };
  }
  return {
    app: 'allenamento-architettura-mz',
    schemaVersion: SCHEMA_VERSION,
    exportedAt:
      typeof data['exportedAt'] === 'string' ? data['exportedAt'] : new Date(0).toISOString(),
    attempts,
    review: rawReview as ReviewItem[],
    exams: rawExams as ExamSession[],
  };
}
