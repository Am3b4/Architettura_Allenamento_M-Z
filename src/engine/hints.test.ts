import { describe, expect, it } from 'vitest';
import { BOOL_GENERATORS } from '../generators/bool';
import { progressiveHints } from './hints';

describe('progressiveHints', () => {
  it('genera 3 livelli di aiuti non vuoti per le parti', () => {
    const ex = BOOL_GENERATORS[0]!.generate(42, 2);
    for (const part of ex.parts) {
      const h = progressiveHints(ex, part);
      expect(h.length).toBeGreaterThanOrEqual(2);
      expect(h.length).toBeLessThanOrEqual(3);
      for (const s of h) expect(s.length).toBeGreaterThan(10);
    }
  });
});
