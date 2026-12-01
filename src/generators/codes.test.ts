import { describe, expect, it } from 'vitest';
import { RUBRICS } from '../../content/rubric';
import {
  hammingEncode,
  parityBit,
  typicalHammingChecksAtEnd,
  typicalHammingFromRight,
  typicalHammingOddParity,
  typicalHammingSyndromeFromRight,
  typicalWrongParity,
} from '../engine/codes';
import { correctExercise } from '../engine/correct';
import type { Answers, Difficulty, Exercise } from '../engine/exercise';
import { CODE_GENERATORS } from './codes';
import { validateExercise } from './validate';

const [parity, hamming] = CODE_GENERATORS as [
  (typeof CODE_GENERATORS)[0],
  (typeof CODE_GENERATORS)[0],
];
const all = (ex: Exercise): Answers => Object.assign({}, ...ex.parts.map((p) => p.expected ?? {}));
const ids = (ex: Exercise, a: Answers, part: string) =>
  correctExercise(RUBRICS.COD, ex, a).corrections[part]!.errors.map((e) => e.itemId);

describe('generatori COD', () => {
  it.each([1, 2, 3] as Difficulty[])('difficoltà %i: 30 seed validi e deterministici', (d) => {
    for (const g of CODE_GENERATORS)
      for (let seed = 1; seed <= 30; seed++) {
        const ex = g.generate(seed, d);
        expect(validateExercise(ex, RUBRICS.COD)).toEqual([]);
        expect(g.generate(seed, d)).toEqual(ex);
        expect(ex.examType).toBeNull();
        expect(ex.rubricId).toBe('COD');
      }
  });

  it('parità: la parità opposta è riconosciuta, un bit sbagliato no', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const ex = parity.generate(seed, 2);
      const a = all(ex);
      const kind = ex.statement.includes('**pari**') ? 'even' : 'odd';
      const code = a.A!.slice(0, 7);
      expect(ids(ex, { ...a, A: typicalWrongParity(code, kind) }, 'a')).toEqual(['cod.par.kind']);
      const p = a.P!;
      expect(ids(ex, { ...a, P: p === '1' ? '0' : '1' }, 'a')).toEqual(['cod.par.kind']);
      expect(ids(ex, { ...a, R: a.R!.replace(/./, (c) => (c === '1' ? '0' : '1')) }, 'a')).toEqual([
        'cod.par.bit',
      ]);
      expect(parityBit(code, kind)).toBe(a.A![7]);
    }
  });

  it('parità: difficoltà 3 localizza l’errore nella matrice', () => {
    const ex = parity.generate(5, 3);
    const a = all(ex);
    expect(Number(a.Er)).toBeGreaterThanOrEqual(1);
    expect(ids(ex, { ...a, Er: '9' }, 'a')).toEqual(['cod.par.bit']);
  });

  it('Hamming: gli errori tipici di codifica hanno il loro item', () => {
    const seen = { order: 0, place: 0, odd: 0 };
    for (let seed = 1; seed <= 30; seed++) {
      const ex = hamming.generate(seed, 1);
      const a = all(ex);
      const data = [...a.W!].filter((_, i) => ![0, 1, 3].includes(i)).join('');
      expect(hammingEncode(data)).toBe(a.W);
      const cases: [string, string, keyof typeof seen][] = [
        [typicalHammingFromRight(data), 'cod.ham.order', 'order'],
        [typicalHammingChecksAtEnd(data), 'cod.ham.place', 'place'],
        [typicalHammingOddParity(data), 'cod.ham.oddpar', 'odd'],
      ];
      for (const [w, id, key] of cases) {
        if (w === a.W) continue;
        expect(ids(ex, { ...a, W: w }, 'a')).toEqual([id]);
        seen[key]++;
      }
    }
    expect(seen.order).toBeGreaterThan(0);
    expect(seen.place).toBeGreaterThan(0);
    expect(seen.odd).toBeGreaterThan(0);
  });

  it('Hamming: correzione, sindrome da destra e bit sbagliati', () => {
    let right = 0;
    for (let seed = 1; seed <= 30; seed++) {
      const ex = hamming.generate(seed, 2);
      const a = all(ex);
      const received = /`([01]+)`/.exec(ex.parts[1]!.prompt)![1]!;
      const wrongSyn = String(typicalHammingSyndromeFromRight(received));
      if (wrongSyn !== a.E) {
        expect(ids(ex, { ...a, E: wrongSyn }, 'b')).toEqual(['cod.ham.synright']);
        right++;
      }
      const other = String(Number(a.E) + 1);
      if (other !== wrongSyn) expect(ids(ex, { ...a, E: other }, 'b')).toEqual(['cod.ham.syn']);
      const f = a.F!;
      const bad = (f[0] === '1' ? '0' : '1') + f.slice(1);
      expect(ids(ex, { ...a, F: bad }, 'b')).toEqual(['cod.ham.fix']);
    }
    expect(right).toBeGreaterThan(0);
  });

  it('Hamming: la parte distanza esiste solo a difficoltà 3 e rileva errori', () => {
    expect(hamming.generate(3, 2).parts.map((p) => p.id)).toEqual(['a', 'b']);
    const ex = hamming.generate(3, 3);
    expect(ex.parts.map((p) => p.id)).toEqual(['a', 'b', 'c']);
    const a = all(ex);
    expect(ids(ex, { ...a, D: String(Number(a.D) + 1) }, 'c')).toEqual(['cod.dist.min']);
    expect(ids(ex, { ...a, V: a.D! }, 'c')).toEqual(['cod.dist.cap']);
  });
});
