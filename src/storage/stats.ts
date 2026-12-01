// Pure statistics over attempts (UAC-TRN-3). A 'seen' attempt counts as 0%.
import type { ExamType } from '../engine/exercise';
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

/** Statistics for non-exam P2 drills (grouped by rubricId). */
export function p2TypeStats(attempts: Attempt[]): GroupStat[] {
  const items: Array<[string, number]> = [];
  for (const a of attempts) if (!a.examType && a.rubricId) items.push([a.rubricId, pct(a)]);
  return group(items);
}

const EXAM_ALL = ['E1', 'E2', 'E3', 'E4', 'E5', 'E6'] as const;

export interface ExamReadiness {
  coveredTypes: string[];
  missingTypes: string[];
  recentAvgPct: number | null;
  passedExams: number;
  totalExams: number;
  level: 'non-valutabile' | 'in-costruzione' | 'buono' | 'pronto';
}

/** Synthesises overall exam readiness across E1..E6 attempts and graded simulations. */
export function examReadiness(attempts: Attempt[], exams: ExamSession[]): ExamReadiness {
  const examDone = [...attempts]
    .filter((a) => a.status === 'done' && a.examType !== null)
    .sort((a, b) => (Date.parse(b.startedAt) || 0) - (Date.parse(a.startedAt) || 0));
  const covered = new Set(examDone.map((a) => a.examType!));
  const coveredTypes = EXAM_ALL.filter((t) => covered.has(t));
  const missingTypes = EXAM_ALL.filter((t) => !covered.has(t));
  const recent = examDone.slice(0, 12);
  const recentAvgPct = recent.length
    ? recent.reduce((s, a) => s + pct(a), 0) / recent.length
    : null;
  const graded = exams.filter((e) => e.status === 'graded' && typeof e.vote === 'number');
  const passedExams = graded.filter((e) => e.vote! >= 18).length;
  let level: ExamReadiness['level'];
  if (examDone.length < 3) level = 'non-valutabile';
  else if (coveredTypes.length === 6 && (recentAvgPct ?? 0) >= 0.7 && passedExams >= 2)
    level = 'pronto';
  else if (coveredTypes.length >= 4 && (recentAvgPct ?? 0) >= 0.6 && passedExams >= 1)
    level = 'buono';
  else level = 'in-costruzione';
  return {
    coveredTypes,
    missingTypes,
    recentAvgPct,
    passedExams,
    totalExams: graded.length,
    level,
  };
}

export function errorCounts(attempts: Attempt[]): Record<string, number> {
  const counts = new Map<string, number>();
  for (const a of attempts)
    for (const p of a.result) for (const e of p.errors) counts.set(e, (counts.get(e) ?? 0) + 1);
  const out = Object.create(null) as Record<string, number>;
  for (const [k, v] of counts) out[k] = v;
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
    .sort((a, b) => (Date.parse(a.date) || 0) - (Date.parse(b.date) || 0));
}

export const BACKUP_MIN_ATTEMPTS = 20;
export const BACKUP_DAYS = 14;

/** UAC-STA-7: at least 20 attempts and no export in the last 14 days (or never). */
export function backupDue(attemptCount: number, lastExportAt: unknown, now = new Date()): boolean {
  if (attemptCount < BACKUP_MIN_ATTEMPTS) return false;
  if (typeof lastExportAt !== 'string' || Number.isNaN(Date.parse(lastExportAt))) return true;
  return now.getTime() - Date.parse(lastExportAt) > BACKUP_DAYS * 86_400_000;
}

export interface DayActivity {
  date: string;
  count: number;
  avgRatio: number;
}

const localIsoDate = (d: Date): string =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Local calendar activity over the last `days` days (oldest first). */
export function dailyActivity(attempts: Attempt[], days = 56, now = new Date()): DayActivity[] {
  const byDay = new Map<string, { count: number; ratioSum: number }>();
  for (const a of attempts) {
    const t = Date.parse(a.startedAt);
    if (Number.isNaN(t)) continue;
    const key = localIsoDate(new Date(t));
    const cur = byDay.get(key) ?? { count: 0, ratioSum: 0 };
    cur.count += 1;
    if (a.status === 'done' && a.max > 0) cur.ratioSum += a.score / a.max;
    byDay.set(key, cur);
  }
  const out: DayActivity[] = [];
  const base = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(base);
    d.setDate(base.getDate() - i);
    const date = localIsoDate(d);
    const e = byDay.get(date);
    out.push({
      date,
      count: e?.count ?? 0,
      avgRatio: e && e.count > 0 ? e.ratioSum / e.count : 0,
    });
  }
  return out;
}

export interface StudyPlan {
  daysLeft: number;
  recommendedPerDay: number;
  priorityTypes: ExamType[];
}

/** Daily study target and weakest/missing exam types until `examDateIso` (YYYY-MM-DD). */
export function studyPlan(
  attempts: Attempt[],
  examDateIso: string,
  now = new Date(),
): StudyPlan | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(examDateIso.trim());
  if (!m) return null;
  const target = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const daysLeft = Math.round((target.getTime() - today.getTime()) / 86_400_000);
  if (!Number.isFinite(daysLeft)) return null;
  const types = examTypeStats(attempts);
  const byKey = new Map(types.map((t) => [t.key, t]));
  const priorityTypes = (['E1', 'E2', 'E3', 'E4', 'E5', 'E6'] as ExamType[]).sort((a, b) => {
    const sa = byKey.get(a);
    const sb = byKey.get(b);
    const pa = sa ? sa.avgPct : -1;
    const pb = sb ? sb.avgPct : -1;
    return pa - pb;
  });
  const missingCount = priorityTypes.filter((t) => !byKey.has(t)).length;
  const load = missingCount * 2 + 4;
  const recommendedPerDay =
    daysLeft <= 0
      ? 6
      : Math.max(2, Math.min(6, Math.ceil(load / Math.max(1, Math.min(daysLeft, 7)))));
  return { daysLeft, recommendedPerDay, priorityTypes: priorityTypes.slice(0, 3) };
}
