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

describe('ancore per ogni criterio di rubrica (UAC-THE-4)', () => {
  it('ogni criterio porta a una scheda esistente e a una sezione con quell’ancora', async () => {
    const { RUBRICS } = await import('../../content/rubric');
    const { topic } = await import('../../content/topics');
    const { cardMarkdown } = await import('./theory');
    const missing: string[] = [];
    for (const r of Object.values(RUBRICS))
      for (const p of r.parts)
        for (const i of p.items) {
          const t = topic(i.theory);
          const md = t && cardMarkdown(t.card);
          if (!t || !md || !md.includes(`{#${t.anchor}}`))
            missing.push(
              `${i.id} → ${i.theory} (${t ? `${t.card}#${t.anchor}` : 'argomento assente'})`,
            );
        }
    expect(missing).toEqual([]);
  });
});

describe('ricerca: termini d’esempio di UAC-THE-5', () => {
  it('"JK" trova i flip-flop', () => {
    expect(searchTheory('JK').some((h) => h.card === 'ff')).toBe(true);
  });
});
