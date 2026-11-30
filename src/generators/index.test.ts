import { describe, expect, it } from 'vitest';
import { GENERATORS, regenerate } from './index';

describe('registro dei generatori', () => {
  it('id unici e rigenerazione dall id (UAC-TRN-2)', () => {
    const ids = GENERATORS.map((g) => g.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const g of GENERATORS) {
      const ex = g.generate(123456, 2);
      expect(regenerate(ex.id)).toEqual(ex);
    }
    expect(regenerate('gen:non-esiste:1:1')).toBeNull();
    expect(regenerate('bank:e2-01')).toBeNull();
  });
});
