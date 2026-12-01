import { describe, expect, it } from 'vitest';
import {
  asciiChar,
  asciiCode,
  asciiWithParity,
  checkParityMatrix,
  correctableErrors,
  detectableErrors,
  hammingCheckBitCount,
  hammingChecks,
  hammingCorrect,
  hammingDistance,
  hammingEncode,
  hammingEncodeDetail,
  hammingExtractData,
  hammingPadData,
  hammingParityPositions,
  hammingSyndrome,
  hasParity,
  isHammingCodeword,
  minDistance,
  parityBit,
  parityDetail,
  parityMatrix,
  typicalHammingChecksAtEnd,
  typicalHammingFromRight,
  typicalHammingOddParity,
  typicalHammingSyndromeFromRight,
  typicalWrongParity,
  withParity,
} from './codes';

function bitsOf(n: number, len: number): string {
  return n.toString(2).padStart(len, '0');
}

function flipAt(w: string, i: number): string {
  return w.slice(0, i) + (w[i] === '1' ? '0' : '1') + w.slice(i + 1);
}

describe('parity', () => {
  it('computes even and odd parity', () => {
    expect(parityBit('0110', 'even')).toBe('0');
    expect(parityBit('0111', 'even')).toBe('1');
    expect(parityBit('0111', 'odd')).toBe('0');
    expect(withParity('1110')).toBe('11101');
    expect(parityDetail('1110').ones).toBe(3);
  });
  it('appended parity always satisfies hasParity', () => {
    for (let n = 0; n < 256; n++) {
      const b = bitsOf(n, 8);
      expect(hasParity(withParity(b, 'even'), 'even')).toBe(true);
      expect(hasParity(withParity(b, 'odd'), 'odd')).toBe(true);
      expect(hasParity(typicalWrongParity(b, 'even'), 'even')).toBe(false);
    }
  });
  it('rejects non-binary input', () => {
    expect(() => parityBit('01a')).toThrow();
  });
});

describe('ASCII', () => {
  it('encodes on 7 bits', () => {
    expect(asciiCode('A')).toBe('1000001');
    expect(asciiCode('0')).toBe('0110000');
    expect(asciiCode('z')).toBe('1111010');
    expect(() => asciiCode('è')).toThrow();
    expect(() => asciiCode('ab')).toThrow();
  });
  it('round-trips and appends parity in coda', () => {
    for (let c = 0; c < 128; c++) {
      const ch = String.fromCharCode(c);
      expect(asciiChar(asciiCode(ch))).toBe(ch);
    }
    expect(asciiWithParity('A', 'even')).toBe('10000010');
    expect(asciiWithParity('C', 'even')).toBe('10000111');
    expect(asciiWithParity('A', 'odd')).toBe('10000011');
    expect(asciiChar('101')).toBeNull();
  });
});

describe('parity matrix', () => {
  it('computes row and column bits (reference 2x3)', () => {
    const m = parityMatrix('110101', 2, 3);
    expect(m.matrix).toEqual(['110', '101']);
    expect(m.rowBits).toBe('00');
    expect(m.colBits).toBe('011');
    expect(m.word).toBe('11010100011');
    expect(() => parityMatrix('1101', 2, 3)).toThrow();
  });
  it('locates and fixes every single error, in any position', () => {
    for (const kind of ['even', 'odd'] as const) {
      const m = parityMatrix('1011001110', 2, 5, kind);
      expect(checkParityMatrix(m.word, 2, 5, kind).kind).toBe('none');
      for (let i = 0; i < m.word.length; i++) {
        const res = checkParityMatrix(flipAt(m.word, i), 2, 5, kind);
        expect(res.errorIndex).toBe(i);
        expect(res.corrected).toBe(m.word);
        expect(res.kind).toBe(i < 10 ? 'message' : i < 12 ? 'rowParity' : 'colParity');
      }
    }
  });
  it('detects any two errors (never reports "none")', () => {
    const m = parityMatrix('101100', 2, 3);
    for (let i = 0; i < m.word.length; i++) {
      for (let j = i + 1; j < m.word.length; j++) {
        expect(checkParityMatrix(flipAt(flipAt(m.word, i), j), 2, 3).kind).not.toBe('none');
      }
    }
    // two errors in the same row of the message: two bad columns, no bad row
    expect(checkParityMatrix(flipAt(flipAt(m.word, 0), 1), 2, 3).kind).toBe('multiple');
  });
});

describe('Hamming encoding', () => {
  it('matches reference words', () => {
    expect(hammingEncode('0100')).toBe('1001100');
    expect(hammingEncode('1011')).toBe('0110011');
    expect(hammingEncode('0000')).toBe('0000000');
    expect(hammingEncode('1111')).toBe('1111111');
  });
  it('uses the right layout for any length', () => {
    expect(hammingCheckBitCount(4)).toBe(3);
    expect(hammingCheckBitCount(8)).toBe(4);
    expect(hammingCheckBitCount(11)).toBe(4);
    expect(hammingCheckBitCount(12)).toBe(5);
    expect(hammingCheckBitCount(16)).toBe(5);
    expect(hammingParityPositions(12)).toEqual([1, 2, 4, 8]);
    expect(hammingEncode('10110010')).toHaveLength(12);
    expect(hammingPadData('101')).toBe('0101');
    expect(hammingPadData('10110')).toBe('00010110');
  });
  it('exposes intermediate checks', () => {
    const d = hammingEncodeDetail('0100');
    expect(d.template).toBe('XX0X100');
    expect(d.dataPositions).toEqual([3, 5, 6, 7]);
    expect(d.checks.map((c) => c.covered)).toEqual([
      [1, 3, 5, 7],
      [2, 3, 6, 7],
      [4, 5, 6, 7],
    ]);
    expect(d.checks.map((c) => c.value).join('')).toBe('101');
  });
  it('property: encoding is valid and data extractable for many lengths', () => {
    for (const k of [1, 2, 3, 4, 5, 8, 11, 12, 16]) {
      const limit = Math.min(2 ** k, 256);
      for (let i = 0; i < limit; i++) {
        const data = bitsOf((i * 2654435761) % 2 ** k, k);
        const w = hammingEncode(data);
        expect(hammingSyndrome(w)).toBe(0);
        expect(isHammingCodeword(w)).toBe(true);
        expect(hammingExtractData(w)).toBe(data);
        expect(hammingChecks(w).every((c) => c.ok)).toBe(true);
      }
    }
  });
});

describe('Hamming correction', () => {
  it('reference: single error in position 7', () => {
    const r = hammingCorrect('1001101');
    expect(r.syndrome).toBe(7);
    expect(r.errorPosition).toBe(7);
    expect(r.corrected).toBe('1001100');
    expect(r.data).toBe('0100');
  });
  it('reference: error in a check bit and valid word', () => {
    expect(hammingCorrect('0110010').errorPosition).toBe(7);
    expect(hammingCorrect('1110011').errorPosition).toBe(1);
    expect(hammingCorrect('0110011').errorPosition).toBeNull();
    expect(hammingCorrect('0110011').data).toBe('1011');
  });
  it('property: any single flip is corrected', () => {
    for (const k of [4, 8, 11]) {
      const limit = k === 4 ? 16 : 64;
      for (let i = 0; i < limit; i++) {
        const w = hammingEncode(bitsOf((i * 37) % 2 ** k, k));
        for (let p = 0; p < w.length; p++) {
          const r = hammingCorrect(flipAt(w, p));
          expect(r.syndrome).toBe(p + 1);
          expect(r.corrected).toBe(w);
          expect(r.uncorrectable).toBe(false);
        }
      }
    }
  });
  it('two errors are never seen as a codeword and are miscorrected', () => {
    const w = hammingEncode('1011');
    for (let i = 0; i < 7; i++) {
      for (let j = i + 1; j < 7; j++) {
        const res = hammingCorrect(flipAt(flipAt(w, i), j));
        expect(res.syndrome).not.toBe(0);
        expect(res.corrected).not.toBe(w);
      }
    }
  });
  it('flags a syndrome pointing outside a non-full-length word', () => {
    // 5-bit word with checks at 1, 2, 4: syndrome 7 does not exist in the word
    expect(hammingCorrect('01011').uncorrectable).toBe(hammingSyndrome('01011') > 5);
    const w = hammingEncode('1011').slice(0, 5);
    expect(hammingCorrect(w).syndrome <= 7).toBe(true);
  });
  it('three errors can turn a codeword into another codeword', () => {
    let arr = hammingEncode('1011');
    for (const p of [3, 4, 7]) arr = flipAt(arr, p - 1);
    expect(isHammingCodeword(arr)).toBe(true);
    expect(arr).not.toBe(hammingEncode('1011'));
  });
});

describe('distance', () => {
  it('computes Hamming distance and minimum distance', () => {
    expect(hammingDistance('10110', '00111')).toBe(2);
    expect(() => hammingDistance('10', '100')).toThrow();
    expect(minDistance(['000', '011', '101', '110'])).toBe(2);
    expect(minDistance(['00000', '11100', '00111'])).toBe(3);
    expect(detectableErrors(3)).toBe(2);
    expect(correctableErrors(3)).toBe(1);
    expect(correctableErrors(4)).toBe(1);
    expect(correctableErrors(1)).toBe(0);
  });
  it('4-bit Hamming code has minimum distance 3', () => {
    const words = Array.from({ length: 16 }, (_, i) => hammingEncode(bitsOf(i, 4)));
    expect(minDistance(words)).toBe(3);
  });
});

describe('typical mistakes', () => {
  it('produce the expected wrong answers', () => {
    expect(typicalHammingFromRight('1011')).toBe('1100110');
    expect(typicalHammingChecksAtEnd('1011')).toBe('1011010');
    expect(typicalHammingSyndromeFromRight('1001101')).toBe(1);
    expect(typicalHammingOddParity('1011')).not.toBe(hammingEncode('1011'));
  });
  it('odd-parity Hamming has all checks odd', () => {
    const w = typicalHammingOddParity('0100');
    expect(hammingChecks(w).every((c) => c.ones % 2 === 1)).toBe(true);
  });
});
