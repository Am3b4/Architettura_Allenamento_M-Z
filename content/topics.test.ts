import { describe, expect, it } from 'vitest';
import { RUBRICS } from './rubric';
import { AREAS, CARDS, TOPICS, topic } from './topics';

describe('taxonomy (PRD F1)', () => {
  it('ids are unique, well formed and in a known area', () => {
    const ids = TOPICS.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    const areas = new Set(AREAS.map((a) => a.id));
    for (const t of TOPICS) {
      expect(t.id).toMatch(/^[a-z0-9]+(\.[a-z0-9]+)*$/);
      expect(areas.has(t.area), t.id).toBe(true);
    }
  });

  it('every topic points to a card and a kebab-case anchor', () => {
    const cards = new Set(CARDS.map((c) => c.id));
    for (const t of TOPICS) {
      expect(cards.has(t.card), t.id).toBe(true);
      expect(t.anchor).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
    }
    const anchors = TOPICS.map((t) => `${t.card}#${t.anchor}`);
    expect(new Set(anchors).size).toBe(anchors.length);
  });

  it('every rubric item links to a known topic (UAC-RUB-1, UAC-THE-4)', () => {
    for (const r of Object.values(RUBRICS))
      for (const p of r.parts)
        for (const i of p.items) expect(topic(i.theory), `${i.id} → ${i.theory}`).toBeDefined();
  });
});
