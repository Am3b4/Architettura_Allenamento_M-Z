import { describe, expect, it } from 'vitest';
import { BANK } from '../../content/bank';
import { loadExercise, pickExercises } from './catalog';

describe('scelta degli esercizi (UAC-TRN-1/3)', () => {
  it('N esercizi pertinenti e senza ripetizioni nella sessione', () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const list = pickExercises({ kinds: ['E5', 'E6'], difficulty: 2, count: 8 }, seed);
      expect(list).toHaveLength(8);
      expect(new Set(list.map((e) => e.id)).size).toBe(8);
      for (const e of list) expect(['E5', 'E6']).toContain(e.rubricId);
    }
  });

  it('la banca non si ripete anche se la richiesta supera gli esercizi disponibili', () => {
    const list = pickExercises({ kinds: ['E2'], difficulty: 1, count: 10 }, 7);
    expect(new Set(list.map((e) => e.id)).size).toBe(list.length);
    expect(list.length).toBe(10);
  });

  it('per argomento (es. punti deboli): ogni esercizio tocca almeno uno degli argomenti scelti', () => {
    const weak = ['num.ca2.overflow', 'min.pos', 'num.ieee754.round'];
    const list = pickExercises({ topics: weak, difficulty: 3, count: 6 }, 11);
    expect(list.length).toBe(6);
    for (const e of list)
      expect(
        e.topics.some((t) => weak.includes(t)),
        e.id,
      ).toBe(true);
  });

  it('riapre dallo storico esercizi generati e della banca', () => {
    const [g] = pickExercises({ kinds: ['E5'], difficulty: 1, count: 1 }, 3);
    expect(loadExercise(g!.id)).toEqual(g);
    expect(loadExercise(BANK[0]!.id)).toBe(BANK[0]);
    expect(loadExercise('bank:non-esiste')).toBeNull();
  });

  it('pickExercises è deterministico a parità di seed', () => {
    const sel = { kinds: ['E5', 'E6', 'E2'], difficulty: 2 as const, count: 6 };
    const a = pickExercises(sel, 12345).map((e) => e.id);
    const b = pickExercises(sel, 12345).map((e) => e.id);
    expect(a).toEqual(b);
  });
});

describe('allenati su questo (UAC-STA-3)', () => {
  it('ogni argomento della rubrica porta ad almeno un esercizio', async () => {
    const { RUBRICS } = await import('../../content/rubric');
    const { trainingTopics } = await import('./catalog');
    const topics = new Set<string>();
    for (const r of Object.values(RUBRICS))
      for (const p of r.parts) for (const i of p.items) topics.add(i.theory);
    for (const t of topics) {
      const list = pickExercises({ topics: trainingTopics(t), difficulty: 2, count: 1 }, 1);
      expect(list.length, t).toBe(1);
    }
  });
});
