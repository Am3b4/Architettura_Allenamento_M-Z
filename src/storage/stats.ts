// Pure statistics over attempts (UAC-TRN-3). A 'seen' attempt counts as 0%.
import type { Attempt } from './types';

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
