import { describe, expect, it } from 'vitest';
import { searchTheory, topicHref } from './theory';

describe('ricerca nella teoria (UAC-THE-5)', () => {
  it('trova le sezioni pertinenti, senza distinguere maiuscole e accenti', () => {
    expect(searchTheory('bias').some((h) => h.card === 'num.ieee754')).toBe(true);
    expect(searchTheory('Consenso')[0]?.card).toBe('bool.alg');
    expect(searchTheory('dont care').length + searchTheory('don’t care').length).toBeGreaterThan(0);
    expect(searchTheory('parita').some((h) => h.card === 'num.ieee754')).toBe(true);
    expect(searchTheory('x')).toEqual([]);
  });

  it('i frammenti non contengono la sintassi interna b:', () => {
    for (const h of searchTheory('De Morgan')) expect(h.snippet).not.toMatch(/`|\bb:/);
  });

  it('link alla sezione di un argomento (UAC-THE-4)', () => {
    expect(topicHref('num.ieee754.round')).toBe('#/teoria/num.ieee754/arrotondamento');
  });
});
