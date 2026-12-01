import { describe, expect, it } from 'vitest';
import { topic } from '../../content/topics';
import { generateSpotError, SPOT_CATEGORIES, type SpotCategory } from './spot-error';

describe('spot-error engine', () => {
  it('è deterministico rispetto a seed e categoria', () => {
    for (const cat of SPOT_CATEGORIES) {
      const a = generateSpotError(12345, cat.id);
      const b = generateSpotError(12345, cat.id);
      expect(a).toEqual(b);
    }
  });

  it('genera casi strutturalmente validi in tutte le 6 categorie con topic esistenti', () => {
    const categories: SpotCategory[] = SPOT_CATEGORIES.map((c) => c.id);
    for (const cat of categories) {
      for (let i = 0; i < 12; i++) {
        const seed = 1000 + i * 37;
        const item = generateSpotError(seed, cat);
        expect(item.category).toBe(cat);
        expect(item.steps.length).toBeGreaterThanOrEqual(4);
        expect(item.buggyStepIndex).toBeGreaterThanOrEqual(0);
        expect(item.buggyStepIndex).toBeLessThan(item.steps.length);
        expect(item.errorTitle.length).toBeGreaterThan(5);
        expect(item.explanation.length).toBeGreaterThan(15);
        expect(item.correction.length).toBeGreaterThan(10);
        expect(topic(item.theoryTopic), `Topic non trovato: ${item.theoryTopic}`).toBeDefined();
      }
    }
  });

  it('seleziona tutte le categorie su una serie di seed misti', () => {
    const seen = new Set<SpotCategory>();
    for (let s = 1; s <= 50; s++) {
      seen.add(generateSpotError(s * 997).category);
    }
    expect(seen.size).toBe(SPOT_CATEGORIES.length);
  });
});
