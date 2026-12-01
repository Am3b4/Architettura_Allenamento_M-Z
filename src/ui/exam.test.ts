import { describe, expect, it } from 'vitest';
import { BANK } from '../../content/bank';
import { EXAM_DISTRIBUTIONS, EXAM_TYPES } from '../../content/exam';
import { RUBRICS } from '../../content/rubric';
import { topic } from '../../content/topics';
import { correctExercise, dropInvalid, resolveExercise } from '../engine/correct';
import { roundScore } from '../engine/grading';
import type { ExamSession } from '../storage';
import {
  composeExam,
  DEFAULT_CONFIG,
  elapsedSec,
  examExercise,
  examVote,
  newExamSession,
  recentBankIds,
  remainingSec,
  stopClock,
} from './exam';
import { KINDS } from './catalog';

/** Training-only types (UAC-THE-8): conversions, automaton minimisation, P2 topics. */
const P2 = KINDS.filter((k) => !k.exam).map((k) => k.rubricId);

describe('composizione della simulazione (UAC-EXM-1)', () => {
  it('le distribuzioni osservate sommano a 30', () => {
    for (const d of EXAM_DISTRIBUTIONS) {
      expect(d.points).toHaveLength(6);
      expect(d.points.reduce((a, b) => a + b, 0)).toBe(30);
    }
  });

  it('6 esercizi E1…E6, 30 punti, distribuzione reale, niente argomenti fuori esame', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const { items } = composeExam(DEFAULT_CONFIG, new Set(), seed);
      expect(items.map((i) => i.examType)).toEqual(EXAM_TYPES);
      const pts = items.map((i) => i.points);
      expect(EXAM_DISTRIBUTIONS.some((d) => d.points.join() === pts.join())).toBe(true);
      for (const it of items) {
        expect(P2).not.toContain(it.rubricId);
        const ex = examExercise(it);
        expect(ex, it.exerciseId).not.toBeNull();
        expect(ex!.examType).toBe(it.examType);
        expect(ex!.topics.filter((t) => topic(t)?.priority === 'P2')).toEqual([]);
        expect(ex!.points).toBe(it.points);
        // The rubric rescales to the points of the simulation.
        const parts = Object.values(resolveExercise(RUBRICS[ex!.rubricId as 'E1'], ex!));
        expect(roundScore(parts.reduce((s, p) => s + p.max, 0))).toBeCloseTo(it.points, 1);
      }
    }
  });

  it('usa sia la banca sia i generatori', () => {
    const ids = Array.from({ length: 30 }, (_, s) => composeExam(DEFAULT_CONFIG, new Set(), s))
      .flatMap((c) => c.items)
      .map((i) => i.exerciseId);
    expect(ids.some((id) => id.startsWith('bank:e2'))).toBe(true);
    expect(ids.some((id) => id.startsWith('gen:comb-synth'))).toBe(true);
    expect(ids.some((id) => id.startsWith('gen:ca2'))).toBe(true);
    expect(ids.some((id) => id.startsWith('gen:bool-e6'))).toBe(true);
  });
});

describe('opzione DSA (UAC-EXM-2)', () => {
  it('solo i primi 3 o 4 esercizi, voto riscalato su 30', () => {
    for (const n of [3, 4] as const) {
      const { items } = composeExam({ ...DEFAULT_CONFIG, dsa: true, dsaCount: n }, new Set(), 9);
      expect(items.map((i) => i.examType)).toEqual(EXAM_TYPES.slice(0, n));
      const full = items.map((i) => i.points);
      expect(examVote(items, full).vote).toBe(30);
      const half = examVote(
        items,
        full.map((p) => p / 2),
      );
      expect(half.vote).toBe(15);
      expect(half.passed).toBe(false);
    }
  });
});

describe('niente banca delle ultime 3 simulazioni (UAC-EXM-5)', () => {
  it('E1 (solo banca) non ripete gli esercizi recenti', () => {
    const history: ExamSession[] = [];
    for (let k = 0; k < 8; k++) {
      const recent = recentBankIds(history);
      const { items } = composeExam(DEFAULT_CONFIG, recent, 100 + k);
      for (const it of items)
        if (it.exerciseId.startsWith('bank:')) expect(recent.has(it.exerciseId)).toBe(false);
      history.unshift(newExamSession(`s${k}`, DEFAULT_CONFIG, items));
    }
  });

  it('se la banca è esaurita riusa comunque un esercizio', () => {
    const all = new Set(BANK.map((b) => b.id));
    const { items } = composeExam(DEFAULT_CONFIG, all, 5);
    expect(items[0]!.exerciseId.startsWith('bank:e1')).toBe(true);
  });

  it('considera solo le ultime 3', () => {
    const mk = (id: string) =>
      newExamSession(id, DEFAULT_CONFIG, [
        { exerciseId: `bank:${id}`, examType: 'E1', rubricId: 'E1', title: '', points: 7 },
      ]);
    const ids = recentBankIds([mk('a'), mk('b'), mk('c'), mk('d')]);
    expect([...ids]).toEqual(['bank:a', 'bank:b', 'bank:c']);
  });
});

describe('timer e voto', () => {
  it('il tempo continua a scorrere anche a pagina chiusa e si ferma in pausa', () => {
    const t0 = Date.parse('2026-01-01T10:00:00Z');
    const s = newExamSession('x', { ...DEFAULT_CONFIG, durationMin: 10 }, [], new Date(t0));
    expect(remainingSec(s, t0 + 60_000)).toBe(540);
    const paused = stopClock(s, t0 + 120_000);
    expect(elapsedSec(paused, t0 + 999_000)).toBe(120);
    expect(remainingSec(s, t0 + 3_600_000)).toBe(0);
  });

  it('voto e sufficienza', () => {
    const { items } = composeExam(DEFAULT_CONFIG, new Set(), 3);
    const v = examVote(
      items,
      items.map((i) => i.points * 0.6),
    );
    expect(v).toEqual({ score: 18, max: 30, vote: 18, passed: true });
  });
});

describe('correzione alla consegna (UAC-EXM-4)', () => {
  it('risposte attese = pieni punti; vuoto o formato non valido = 0; parte S "non svolta" = 0', () => {
    for (let seed = 1; seed <= 10; seed++) {
      const { items } = composeExam(DEFAULT_CONFIG, new Set(), seed);
      for (const it of items) {
        const ex = examExercise(it)!;
        const rubric = RUBRICS[ex.rubricId as 'E1'];
        const expected = Object.assign({}, ...ex.parts.map((p) => p.expected ?? {}));
        const full = correctExercise(rubric, ex, dropInvalid(ex, expected));
        expect(full.total.score, ex.id).toBeCloseTo(it.points, 1);
        const notDone = Object.fromEntries(ex.parts.map((p) => [p.id, { notDone: true }]));
        expect(correctExercise(rubric, ex, {}, notDone).total.score).toBe(0);
        const auto = ex.parts.filter((p) => p.grading === 'auto');
        if (auto.length) {
          const empty = correctExercise(rubric, ex, {});
          const garbage: Record<string, string> = {};
          for (const p of auto) for (const f of p.fields) garbage[f.id] = '§§';
          const bad = correctExercise(rubric, ex, dropInvalid(ex, garbage));
          expect(bad.total.score).toBe(empty.total.score);
          for (const p of auto) {
            const i = ex.parts.indexOf(p);
            expect(empty.grades[i]!.score).toBe(0);
          }
        }
      }
    }
  });

  it('seed deterministico: stessa composizione condivisa e salvata nella sessione', () => {
    const a = composeExam(DEFAULT_CONFIG, new Set(), 123456);
    const b = composeExam(DEFAULT_CONFIG, new Set(), 123456);
    expect(a).toEqual(b);
    const s = newExamSession('sh1', DEFAULT_CONFIG, a.items, new Date(), 123456);
    expect(s.seed).toBe(123456);
  });
});
