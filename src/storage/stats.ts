// Pure statistics over attempts (UAC-TRN-3). A 'seen' attempt counts as 0%.
import type { Attempt, ExamSession } from './types';

export interface GroupStat {
  key: string;
  attempts: number;
  avgPct: number;
}
export interface TopicStat {
  topic: string;
  attempts: number;
  avgPct: number;
}

function pct(a: Attempt): number {
  if (a.status === 'seen' || a.max <= 0) return 0;
  return Math.min(1, Math.max(0, a.score / a.max));
}

function group(items: Array<[string, number]>): GroupStat[] {
  const acc = new Map<string, { sum: number; n: number }>();
  for (const [k, p] of items) {
    const e = acc.get(k) ?? { sum: 0, n: 0 };
    e.sum += p;
    e.n += 1;
    acc.set(k, e);
  }
  return [...acc.entries()]
    .map(([key, { sum, n }]) => ({ key, attempts: n, avgPct: sum / n }))
    .sort((a, b) => a.key.localeCompare(b.key));
}

export function topicStats(attempts: Attempt[]): TopicStat[] {
  const items: Array<[string, number]> = [];
  for (const a of attempts) for (const t of new Set(a.topics)) items.push([t, pct(a)]);
  return group(items).map((g) => ({ topic: g.key, attempts: g.attempts, avgPct: g.avgPct }));
}

/** The k topics with lowest average among those with at least minAttempts attempts. */
export function weakTopics(attempts: Attempt[], k = 3, minAttempts = 3): TopicStat[] {
  return topicStats(attempts)
    .filter((s) => s.attempts >= minAttempts)
    .sort((a, b) => a.avgPct - b.avgPct || a.topic.localeCompare(b.topic))
    .slice(0, k);
}

export function examTypeStats(attempts: Attempt[]): GroupStat[] {
  const items: Array<[string, number]> = [];
  for (const a of attempts) if (a.examType) items.push([a.examType, pct(a)]);
  return group(items);
}

export function errorCounts(attempts: Attempt[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const a of attempts)
    for (const p of a.result) for (const e of p.errors) out[e] = (out[e] ?? 0) + 1;
  return out;
}

/** The k most frequent error ids (rubric items), most frequent first (UAC-STA-2). */
export function topErrors(attempts: Attempt[], k = 5): { errorId: string; count: number }[] {
  return Object.entries(errorCounts(attempts))
    .map(([errorId, count]) => ({ errorId, count }))
    .sort((a, b) => b.count - a.count || a.errorId.localeCompare(b.errorId))
    .slice(0, k);
}

/** Average time per exam type of the corrected attempts with a measured duration. */
export function timeByType(
  attempts: Attempt[],
): { key: string; attempts: number; avgSec: number }[] {
  const acc = new Map<string, { sum: number; n: number }>();
  for (const a of attempts) {
    if (!a.examType || a.status !== 'done' || a.durationSec <= 0) continue;
    const e = acc.get(a.examType) ?? { sum: 0, n: 0 };
    e.sum += a.durationSec;
    e.n += 1;
    acc.set(a.examType, e);
  }
  return [...acc.entries()]
    .map(([key, { sum, n }]) => ({ key, attempts: n, avgSec: Math.round(sum / n) }))
    .sort((a, b) => a.key.localeCompare(b.key));
}

/** Votes of the graded simulations, oldest first. */
export function voteTrend(
  exams: ExamSession[],
): { id: string; date: string; vote: number; dsa: boolean }[] {
  return exams
    .filter((e) => e.status === 'graded' && typeof e.vote === 'number')
    .map((e) => ({
      id: e.id,
      date: e.submittedAt ?? e.createdAt,
      vote: e.vote!,
      dsa: e.config.dsa,
    }))
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}

export const BACKUP_MIN_ATTEMPTS = 20;
export const BACKUP_DAYS = 14;

/** UAC-STA-7: at least 20 attempts and no export in the last 14 days (or never). */
export function backupDue(attemptCount: number, lastExportAt: unknown, now = new Date()): boolean {
  if (attemptCount < BACKUP_MIN_ATTEMPTS) return false;
  if (typeof lastExportAt !== 'string' || Number.isNaN(Date.parse(lastExportAt))) return true;
  return now.getTime() - Date.parse(lastExportAt) > BACKUP_DAYS * 86_400_000;
}
