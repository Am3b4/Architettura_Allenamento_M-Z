// Pure migration functions for stored data and export files (UAC-STA-6).
import { SCHEMA_VERSION } from './types';
import type {
  Attempt,
  ExamSession,
  ExportFile,
  PartResult,
  ReviewItem,
  SelfAssessment,
} from './types';

type RawRecord = Record<string, unknown>;

const MAX_ATTEMPTS = 10_000;
const MAX_REVIEW = 5_000;
const MAX_EXAMS = 1_000;
const MAX_ANSWER_LEN = 4096;
const BAD_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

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

const isIsoDate = (x: unknown): x is string =>
  typeof x === 'string' && !Number.isNaN(Date.parse(x));
const isFiniteNonNeg = (x: unknown): x is number =>
  typeof x === 'number' && Number.isFinite(x) && x >= 0;

function sanitizeStringRecord(x: unknown): Record<string, string> | null {
  if (!isObj(x)) return null;
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(x)) {
    if (BAD_KEYS.has(k) || typeof v !== 'string' || v.length > MAX_ANSWER_LEN) return null;
    out[k] = v;
  }
  return out;
}

function sanitizeSelfMap(x: unknown): Record<string, SelfAssessment> | null {
  if (!isObj(x)) return null;
  const out: Record<string, SelfAssessment> = {};
  for (const [k, v] of Object.entries(x)) {
    if (BAD_KEYS.has(k) || !isObj(v)) return null;
    if (typeof v['resultOnly'] !== 'boolean') return null;
    if (v['notDone'] !== undefined && typeof v['notDone'] !== 'boolean') return null;
    if (!isObj(v['errors'])) return null;
    const errs: Record<string, number> = {};
    for (const [ek, ev] of Object.entries(v['errors'])) {
      if (BAD_KEYS.has(ek) || !isFiniteNonNeg(ev)) return null;
      errs[ek] = ev;
    }
    out[k] = {
      errors: errs,
      resultOnly: v['resultOnly'],
      ...(v['notDone'] !== undefined ? { notDone: v['notDone'] } : {}),
    };
  }
  return out;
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

function sanitizeAttempt(a: unknown): Attempt | null {
  if (!isObj(a)) return null;
  const str = (k: string) => typeof a[k] === 'string';
  if (
    !str('id') ||
    (a['id'] as string).length === 0 ||
    !str('exerciseId') ||
    !str('title') ||
    !str('rubricId') ||
    !isIsoDate(a['startedAt']) ||
    (a['mode'] !== 'training' && a['mode'] !== 'exam' && a['mode'] !== 'review') ||
    (a['status'] !== 'done' && a['status'] !== 'seen') ||
    (a['examType'] !== null && typeof a['examType'] !== 'string') ||
    (a['examSessionId'] !== undefined && typeof a['examSessionId'] !== 'string') ||
    !Array.isArray(a['topics']) ||
    !a['topics'].every((t) => typeof t === 'string') ||
    !Array.isArray(a['result']) ||
    !isFiniteNonNeg(a['durationSec']) ||
    !isFiniteNonNeg(a['score']) ||
    !isFiniteNonNeg(a['max'])
  ) {
    return null;
  }
  const answers = sanitizeStringRecord(a['answers']);
  if (!answers) return null;
  const result: PartResult[] = [];
  for (const p of a['result']) {
    if (
      !isObj(p) ||
      typeof p['partId'] !== 'string' ||
      !isFiniteNonNeg(p['score']) ||
      !isFiniteNonNeg(p['max']) ||
      !Array.isArray(p['errors']) ||
      !p['errors'].every((e) => typeof e === 'string') ||
      (p['resultOnly'] !== undefined && typeof p['resultOnly'] !== 'boolean')
    ) {
      return null;
    }
    result.push({
      partId: p['partId'],
      score: p['score'],
      max: p['max'],
      errors: [...p['errors']],
      ...(p['resultOnly'] !== undefined ? { resultOnly: p['resultOnly'] } : {}),
    });
  }
  return {
    id: a['id'] as string,
    exerciseId: a['exerciseId'] as string,
    title: a['title'] as string,
    examType: a['examType'] as Attempt['examType'],
    rubricId: a['rubricId'] as string,
    topics: [...(a['topics'] as string[])],
    mode: a['mode'],
    ...(a['examSessionId'] !== undefined ? { examSessionId: a['examSessionId'] as string } : {}),
    startedAt: a['startedAt'],
    durationSec: a['durationSec'],
    status: a['status'],
    answers,
    result,
    score: a['score'],
    max: a['max'],
  };
}

export function isValidAttempt(a: unknown): a is Attempt {
  return sanitizeAttempt(a) !== null;
}

function sanitizeReview(r: unknown): ReviewItem | null {
  if (!isObj(r)) return null;
  if (
    typeof r['exerciseRef'] !== 'string' ||
    typeof r['topic'] !== 'string' ||
    typeof r['errorId'] !== 'string' ||
    !isIsoDate(r['dueAt']) ||
    typeof r['box'] !== 'number' ||
    ![1, 2, 3, 4].includes(r['box']) ||
    (r['archivedAt'] !== undefined && !isIsoDate(r['archivedAt'])) ||
    (r['lastAttempt'] !== undefined && typeof r['lastAttempt'] !== 'string')
  ) {
    return null;
  }
  let before: ReviewItem['before'];
  if (r['before'] !== undefined) {
    if (r['before'] === null) {
      before = null;
    } else if (
      isObj(r['before']) &&
      typeof r['before']['box'] === 'number' &&
      [1, 2, 3, 4].includes(r['before']['box']) &&
      isIsoDate(r['before']['dueAt']) &&
      (r['before']['archivedAt'] === undefined || isIsoDate(r['before']['archivedAt'])) &&
      (r['before']['exerciseRef'] === undefined || typeof r['before']['exerciseRef'] === 'string')
    ) {
      before = {
        box: r['before']['box'] as 1 | 2 | 3 | 4,
        dueAt: r['before']['dueAt'],
        ...(r['before']['archivedAt'] !== undefined
          ? { archivedAt: r['before']['archivedAt'] }
          : {}),
        ...(r['before']['exerciseRef'] !== undefined
          ? { exerciseRef: r['before']['exerciseRef'] }
          : {}),
      };
    } else {
      return null;
    }
  }
  return {
    exerciseRef: r['exerciseRef'],
    topic: r['topic'],
    errorId: r['errorId'],
    box: r['box'] as 1 | 2 | 3 | 4,
    dueAt: r['dueAt'],
    ...(r['archivedAt'] !== undefined ? { archivedAt: r['archivedAt'] } : {}),
    ...(r['lastAttempt'] !== undefined ? { lastAttempt: r['lastAttempt'] } : {}),
    ...(before !== undefined ? { before } : {}),
  };
}

export function isValidReview(r: unknown): r is ReviewItem {
  return sanitizeReview(r) !== null;
}

function sanitizeExam(e: unknown): ExamSession | null {
  if (!isObj(e)) return null;
  if (
    typeof e['id'] !== 'string' ||
    e['id'].length === 0 ||
    !isIsoDate(e['createdAt']) ||
    !isObj(e['config']) ||
    !Array.isArray(e['items']) ||
    !Array.isArray(e['answers']) ||
    e['answers'].length !== e['items'].length ||
    !isFiniteNonNeg(e['elapsedSec']) ||
    (e['runningSince'] !== null && !isIsoDate(e['runningSince'])) ||
    (e['status'] !== 'running' && e['status'] !== 'submitted' && e['status'] !== 'graded') ||
    (e['submittedAt'] !== undefined && !isIsoDate(e['submittedAt'])) ||
    (e['vote'] !== undefined && (!isFiniteNonNeg(e['vote']) || e['vote'] > 30))
  ) {
    return null;
  }
  const cfg = e['config'];
  if (
    !isFiniteNonNeg(cfg['durationMin']) ||
    cfg['durationMin'] < 10 ||
    cfg['durationMin'] > 300 ||
    typeof cfg['dsa'] !== 'boolean' ||
    (cfg['dsaCount'] !== 3 && cfg['dsaCount'] !== 4) ||
    typeof cfg['allowPause'] !== 'boolean'
  ) {
    return null;
  }
  const items: ExamSession['items'] = [];
  for (const it of e['items']) {
    if (
      !isObj(it) ||
      typeof it['exerciseId'] !== 'string' ||
      typeof it['examType'] !== 'string' ||
      typeof it['rubricId'] !== 'string' ||
      typeof it['title'] !== 'string' ||
      !isFiniteNonNeg(it['points']) ||
      it['points'] <= 0
    ) {
      return null;
    }
    items.push({
      exerciseId: it['exerciseId'],
      examType: it['examType'] as ExamSession['items'][number]['examType'],
      rubricId: it['rubricId'],
      title: it['title'],
      points: it['points'],
    });
  }
  const answers: ExamSession['answers'] = [];
  for (const a of e['answers']) {
    const clean = sanitizeStringRecord(a);
    if (!clean) return null;
    answers.push(clean);
  }
  let itemSec: number[] | undefined;
  if (e['itemSec'] !== undefined) {
    if (!Array.isArray(e['itemSec']) || !e['itemSec'].every(isFiniteNonNeg)) return null;
    itemSec = [...e['itemSec']];
  }
  let attemptIds: string[] | undefined;
  if (e['attemptIds'] !== undefined) {
    if (!Array.isArray(e['attemptIds']) || !e['attemptIds'].every((id) => typeof id === 'string')) {
      return null;
    }
    attemptIds = [...e['attemptIds']];
  }
  let scores: number[] | undefined;
  if (e['scores'] !== undefined) {
    if (!Array.isArray(e['scores']) || !e['scores'].every(isFiniteNonNeg)) return null;
    scores = [...e['scores']];
  }
  let currentIndex: number | undefined;
  if (e['currentIndex'] !== undefined) {
    if (
      typeof e['currentIndex'] !== 'number' ||
      !Number.isInteger(e['currentIndex']) ||
      e['currentIndex'] < 0 ||
      e['currentIndex'] >= items.length
    ) {
      return null;
    }
    currentIndex = e['currentIndex'];
  }
  let notes: string[] | undefined;
  if (e['notes'] !== undefined) {
    if (
      !Array.isArray(e['notes']) ||
      e['notes'].length !== items.length ||
      !e['notes'].every((x) => typeof x === 'string' && x.length <= 8192)
    ) {
      return null;
    }
    notes = [...e['notes']];
  }
  let seed: number | undefined;
  if (e['seed'] !== undefined) {
    if (
      typeof e['seed'] !== 'number' ||
      !Number.isInteger(e['seed']) ||
      e['seed'] < 0 ||
      e['seed'] > 0xffffffff
    ) {
      return null;
    }
    seed = e['seed'];
  }
  let self: Record<string, SelfAssessment>[] | undefined;
  if (e['self'] !== undefined) {
    if (!Array.isArray(e['self'])) return null;
    self = [];
    for (const s of e['self']) {
      const clean = sanitizeSelfMap(s);
      if (!clean) return null;
      self.push(clean);
    }
  }
  return {
    id: e['id'],
    createdAt: e['createdAt'],
    config: {
      durationMin: cfg['durationMin'],
      dsa: cfg['dsa'],
      dsaCount: cfg['dsaCount'],
      allowPause: cfg['allowPause'],
    },
    items,
    answers,
    elapsedSec: e['elapsedSec'],
    runningSince: e['runningSince'],
    status: e['status'],
    ...(itemSec ? { itemSec } : {}),
    ...(currentIndex !== undefined ? { currentIndex } : {}),
    ...(notes ? { notes } : {}),
    ...(seed !== undefined ? { seed } : {}),
    ...(e['submittedAt'] !== undefined ? { submittedAt: e['submittedAt'] } : {}),
    ...(attemptIds ? { attemptIds } : {}),
    ...(scores ? { scores } : {}),
    ...(self ? { self } : {}),
    ...(e['vote'] !== undefined ? { vote: e['vote'] } : {}),
  };
}

export function isValidExam(e: unknown): e is ExamSession {
  return sanitizeExam(e) !== null;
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
  if (
    rawAttempts.length > MAX_ATTEMPTS ||
    rawReview.length > MAX_REVIEW ||
    rawExams.length > MAX_EXAMS
  ) {
    return { error: 'File troppo grande: supera il numero massimo di elementi consentiti.' };
  }
  const attempts: Attempt[] = [];
  const ids = new Set<string>();
  for (const raw of rawAttempts) {
    if (!isObj(raw)) return { error: 'File non valido: tentativo malformato.' };
    const m = sanitizeAttempt(migrateRecord(raw, version));
    if (!m) {
      return { error: 'File non valido: tentativo con campi mancanti o errati.' };
    }
    if (ids.has(m.id)) return { error: 'File non valido: identificativi duplicati.' };
    ids.add(m.id);
    attempts.push(m);
  }
  const review: ReviewItem[] = [];
  for (const raw of rawReview) {
    const r = sanitizeReview(raw);
    if (!r) return { error: 'File non valido: voce di ripasso malformata.' };
    review.push(r);
  }
  const exams: ExamSession[] = [];
  const examIds = new Set<string>();
  for (const raw of rawExams) {
    const e = sanitizeExam(raw);
    if (!e) return { error: 'File non valido: simulazione d’esame malformata.' };
    if (examIds.has(e.id)) return { error: 'File non valido: simulazioni duplicate.' };
    examIds.add(e.id);
    exams.push(e);
  }
  return {
    app: 'allenamento-architettura-mz',
    schemaVersion: SCHEMA_VERSION,
    exportedAt: isIsoDate(data['exportedAt']) ? data['exportedAt'] : new Date(0).toISOString(),
    attempts,
    review,
    exams,
  };
}
