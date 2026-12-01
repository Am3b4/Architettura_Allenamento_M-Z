import { describe, expect, it } from 'vitest';
import { patternCovers } from '../engine/minimize';
import { kmapCellIndex, kmapLayout, patternToRects } from './kmap';

function allPatterns(n: number): string[] {
  let out = [''];
  for (let i = 0; i < n; i++) {
    out = out.flatMap((p) => [`${p}0`, `${p}1`, `${p}-`]);
  }
  return out;
}

describe('geometria K-map (2–4 variabili)', () => {
  it('ogni coppia adiacente in righe/colonne differisce per un solo bit (codice Gray)', () => {
    for (const vars of [
      ['a', 'b'],
      ['a', 'b', 'c'],
      ['a', 'b', 'c', 'd'],
    ]) {
      const l = kmapLayout(vars);
      const diff1 = (a: number, b: number) => {
        const x = a ^ b;
        return x !== 0 && (x & (x - 1)) === 0;
      };
      for (let i = 0; i < l.rowValues.length; i++) {
        if (l.rowValues.length > 1) {
          expect(diff1(l.rowValues[i]!, l.rowValues[(i + 1) % l.rowValues.length]!)).toBe(true);
        }
      }
      for (let i = 0; i < l.colValues.length; i++) {
        if (l.colValues.length > 1) {
          expect(diff1(l.colValues[i]!, l.colValues[(i + 1) % l.colValues.length]!)).toBe(true);
        }
      }
    }
  });

  it('patternToRects copre esattamente le celle del cubo per tutti i 3^n pattern (n = 2, 3, 4)', () => {
    for (const n of [2, 3, 4] as const) {
      const rows = n === 4 ? 4 : 2;
      const cols = n === 2 ? 2 : 4;
      for (const pat of allPatterns(n)) {
        const rects = patternToRects(pat);
        const covered = new Set<number>();
        for (const rect of rects) {
          for (let r = rect.r0; r <= rect.r1; r++) {
            for (let c = rect.c0; c <= rect.c1; c++) {
              covered.add(kmapCellIndex(n, r, c));
            }
          }
        }
        const expected = new Set<number>();
        for (let m = 0; m < 1 << n; m++) if (patternCovers(pat, m)) expected.add(m);
        expect(covered, pat).toEqual(expected);
        if (rows * cols === 16 && pat === '-0-0') {
          expect(rects).toHaveLength(4);
          expect(rects.every((x) => x.wrapTop || x.wrapBottom)).toBe(true);
          expect(rects.every((x) => x.wrapLeft || x.wrapRight)).toBe(true);
        }
      }
    }
  });
});
