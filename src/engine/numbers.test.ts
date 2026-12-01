import { describe, expect, it } from 'vitest';
import {
  addBits,
  invertBits,
  rippleCarryAdd,
  convertBase,
  fractionToBinary,
  fromBits,
  fromFixedPoint,
  onesComplement,
  parseInBase,
  range,
  subBits,
  toBase,
  toBits,
  toFixedPoint,
  twosComplementNegate,
} from './numbers';
import type { IntEncoding, ParseResult } from './types';

const ok = <T>(r: ParseResult<T>): T => {
  expect(r.ok).toBe(true);
  return (r as { ok: true; value: T }).value;
};

describe('base conversion', () => {
  it('parses digits case-insensitively and reports errors in Italian', () => {
    expect(ok(parseInBase('ff', 16))).toBe(255);
    expect(ok(parseInBase('21302', 4))).toBe(626);
    const bad = parseInBase('1021', 2);
    expect(bad.ok).toBe(false);
    if (!bad.ok) {
      expect(bad.position).toBe(2);
      expect(bad.error).toMatch(/non è valida/);
    }
    expect(parseInBase('', 2).ok).toBe(false);
    expect(parseInBase('1', 17).ok).toBe(false);
  });

  it('UAC-ENG-1: 21302 base 4 = 626 = 1553 base 7', () => {
    const r = convertBase('21302', 4, 7);
    expect(r.decimal).toBe(626);
    expect(r.result).toBe('1553');
    expect(r.steps.length).toBeGreaterThan(3);
  });

  it('round-trips toBase/parseInBase', () => {
    for (let base = 2; base <= 16; base++) {
      for (const n of [0, 1, 7, 255, 626, 65535, 123456789]) {
        expect(ok(parseInBase(toBase(n, base), base))).toBe(n);
      }
    }
  });
});

describe('integer encodings', () => {
  const encs: IntEncoding[] = ['unsigned', 'signMagnitude', 'onesComplement', 'twosComplement'];

  it('ranges', () => {
    expect(range(8, 'unsigned')).toEqual({ min: 0, max: 255 });
    expect(range(8, 'signMagnitude')).toEqual({ min: -127, max: 127 });
    expect(range(8, 'onesComplement')).toEqual({ min: -127, max: 127 });
    expect(range(8, 'twosComplement')).toEqual({ min: -128, max: 127 });
  });

  it('toBits/fromBits round-trip over the whole range (6 bits)', () => {
    for (const enc of encs) {
      const { min, max } = range(6, enc);
      for (let v = min; v <= max; v++) {
        expect(fromBits(ok(toBits(v, 6, enc)), enc)).toBe(v);
      }
    }
  });

  it('zero and out of range', () => {
    expect(ok(toBits(0, 4, 'signMagnitude'))).toBe('0000');
    expect(ok(toBits(0, 4, 'onesComplement'))).toBe('0000');
    expect(ok(toBits(-3, 4, 'signMagnitude'))).toBe('1011');
    expect(ok(toBits(-3, 4, 'onesComplement'))).toBe('1100');
    expect(ok(toBits(-3, 4, 'twosComplement'))).toBe('1101');
    const r = toBits(8, 4, 'twosComplement');
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(/fuori intervallo/);
    expect(toBits(-1, 4, 'unsigned').ok).toBe(false);
  });

  it('complements', () => {
    expect(onesComplement('0110')).toBe('1001');
    const n = twosComplementNegate('011010');
    expect(n.bits).toBe('100110');
    expect(n.steps).toHaveLength(2);
  });
});

describe('fixed-width arithmetic', () => {
  it('UAC-ENG-2', () => {
    expect(fromBits('110101', 'unsigned')).toBe(53);
    expect(fromBits('110101', 'twosComplement')).toBe(-11);
    expect(ok(toBits(26, 6, 'twosComplement'))).toBe('011010');
    const s = addBits('110101', '011010', 'twosComplement');
    expect(s.bits).toBe('001111');
    expect(s.value).toBe(15);
    expect(s.overflow).toBe(false);
    expect(s.steps.some((x) => x.label.startsWith('Riporti'))).toBe(true);
    expect(addBits('011010', '001010', 'twosComplement').overflow).toBe(true);
  });

  it('unsigned overflow is the carry out', () => {
    expect(addBits('1111', '0001', 'unsigned').overflow).toBe(true);
    expect(addBits('0111', '0001', 'unsigned').overflow).toBe(false);
  });

  it('ones complement end-around carry', () => {
    const r = addBits('1110', '0011', 'onesComplement'); // -1 + 3
    expect(r.bits).toBe('0010');
    expect(r.value).toBe(2);
    expect(r.overflow).toBe(false);
  });

  it('exhaustive add/sub against integer arithmetic (4 bits)', () => {
    for (const enc of ['twosComplement', 'onesComplement', 'unsigned'] as const) {
      const { min, max } = range(4, enc);
      for (let a = min; a <= max; a++) {
        for (let b = min; b <= max; b++) {
          const A = ok(toBits(a, 4, enc));
          const B = ok(toBits(b, 4, enc));
          const s = addBits(A, B, enc);
          const d = subBits(A, B, enc);
          expect(s.overflow).toBe(a + b < min || a + b > max);
          expect(d.overflow).toBe(a - b < min || a - b > max);
          if (!s.overflow) expect(s.value).toBe(a + b);
          if (!d.overflow) expect(d.value).toBe(a - b);
        }
      }
    }
  });
});

describe('fixed point', () => {
  it('fractionToBinary', () => {
    const r = fractionToBinary(0.375, 8);
    expect(r.bits).toBe('011');
    expect(r.exact).toBe(true);
    expect(r.steps).toHaveLength(3);
    const t = fractionToBinary(0.1, 8);
    expect(t.bits).toHaveLength(8);
    expect(t.exact).toBe(false);
  });

  it('toFixedPoint / fromFixedPoint', () => {
    expect(ok(toFixedPoint(5.375, 3, 3))).toBe('101.011');
    expect(ok(toFixedPoint(5.3, 4, 3))).toBe('0101.010');
    expect(fromFixedPoint('101.011')).toBe(5.375);
    expect(toFixedPoint(8, 3, 2).ok).toBe(false);
    expect(toFixedPoint(-1, 3, 2).ok).toBe(false);
    for (let i = 0; i < 64; i++) {
      const v = i / 8;
      expect(fromFixedPoint(ok(toFixedPoint(v, 3, 3)))).toBe(v);
    }
  });
});

describe('rippleCarryAdd', () => {
  it('gives the carry out of every stage and the overflow', () => {
    // 0111 + 0101 = 1100: carries out c4..c1 = 0111, overflow (c4 ≠ c3).
    const r = rippleCarryAdd('0111', '0101', 0);
    expect(r).toMatchObject({ sum: '1100', carriesOut: '0111', carriesIn: '1110', carryOut: 0 });
    expect(r.overflow).toBe(true);
  });

  it('computes 1-bit overflow from carryOut !== carryIn', () => {
    expect(rippleCarryAdd('1', '1', 0).overflow).toBe(true);
    expect(rippleCarryAdd('0', '1', 0).overflow).toBe(false);
  });

  it('subtracts with the inverted operand and cin = 1, matching subBits', () => {
    for (let a = 0; a < 64; a++)
      for (let b = 0; b < 64; b++) {
        const A = a.toString(2).padStart(6, '0');
        const B = b.toString(2).padStart(6, '0');
        const r = rippleCarryAdd(A, invertBits(B), 1);
        const s = subBits(A, B, 'twosComplement');
        expect(r.sum).toBe(s.bits);
        expect(r.overflow).toBe(s.overflow);
        expect(rippleCarryAdd(A, B, 0).overflow).toBe(addBits(A, B, 'twosComplement').overflow);
      }
  });
});
