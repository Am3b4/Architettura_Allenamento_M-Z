import { describe, expect, it } from 'vitest';
import {
  addHalf,
  decodeHalf,
  encodeHalf,
  encodeHalfWith,
  formatHex,
  halfFromBits,
  parseHalf,
  subHalf,
} from './ieee754';

describe('encodeHalf reference cases', () => {
  const cases: [number, string][] = [
    [31, '0x4FC0'],
    [-1 / 16, '0xAC00'],
    [31 + 1 / 16, '0x4FC4'],
    [31 - 1 / 16, '0x4FBC'],
    [-304, '0xDCC0'],
    [15, '0x4B80'],
    [-1 / 32, '0xA800'],
    [0, '0x0000'],
    [-0, '0x8000'],
    [65504, '0x7BFF'],
    [65520, '0x7C00'],
    [-1e9, '0xFC00'],
    [Infinity, '0x7C00'],
    [2 ** -24, '0x0001'],
    [2 ** -25, '0x0000'],
    [1e-9, '0x0000'],
  ];
  for (const [v, hex] of cases) {
    it(`${v} -> ${hex}`, () => {
      expect(encodeHalf(v).hex).toBe(hex);
    });
  }

  it('NaN', () => {
    const r = encodeHalf(NaN);
    expect(r.class).toBe('nan');
    expect(r.fields.exponent).toBe('11111');
  });

  it('-18.76 rounding modes', () => {
    const a = encodeHalf(-18.76);
    expect(a.hex).toBe('0xCCB1');
    expect(a.value).toBe(-18.765625);
    expect(a.inexact).toBe(true);
    expect(encodeHalf(-18.76, 'truncate').hex).toBe('0xCCB0');
    expect(a.steps.length).toBeGreaterThan(5);
  });

  it('typical errors', () => {
    // 31 = 1.1111 x 2^4: wrong bias 16 gives exponent 20 = 10100
    expect(encodeHalfWith(31, { bias: 16 }).fields.exponent).toBe('10100');
    // hidden bit written into the mantissa: 1.1111 -> 1111100000 (fraction shifted right)
    expect(encodeHalfWith(31, { hiddenBitInMantissa: true }).fields.mantissa).toBe('1111100000');
    expect(encodeHalfWith(31, {}).hex).toBe('0x4FC0');
  });
});

describe('decode/parse', () => {
  it('decodes references', () => {
    expect(decodeHalf(0xc180).value).toBe(-2.75);
    expect(decodeHalf(0x5a00).value).toBe(192);
    expect(decodeHalf(0xc180).steps.length).toBeGreaterThan(4);
    expect(halfFromBits(0x0001).class).toBe('subnormal');
    expect(halfFromBits(0x7c00).class).toBe('infinity');
    expect(halfFromBits(0x7e00).class).toBe('nan');
    expect(halfFromBits(0x8000).class).toBe('zero');
    expect(formatHex(0x4fc0)).toBe('0x4FC0');
    expect(formatHex(5)).toBe('0x0005');
  });

  it('parses inputs', () => {
    for (const s of [
      '0xC180',
      'C180',
      'c180h',
      '1100000110000000',
      '1 10000 0110000000',
      '0xc180',
    ]) {
      const r = parseHalf(s);
      expect(r.ok && r.value).toBe(0xc180);
    }
    expect(parseHalf('').ok).toBe(false);
    expect(parseHalf('0x12345').ok).toBe(false);
    expect(parseHalf('101').ok).toBe(false);
    expect(parseHalf('xyz').ok).toBe(false);
  });
});

describe('properties', () => {
  it('encode(decode(b)) = b for all non-NaN patterns', () => {
    for (let b = 0; b < 0x10000; b++) {
      const h = halfFromBits(b);
      if (h.class === 'nan') continue;
      const e = encodeHalf(h.value);
      expect(e.bits).toBe(b);
      expect(e.inexact).toBe(false);
    }
  });
});

// Independent reference: nearest finite half value by binary search over the sorted grid.
const grid: { v: number; bits: number }[] = [];
for (let b = 0; b < 0x7c00; b++) grid.push({ v: halfFromBits(b).value, bits: b });
const at = (i: number) => grid[i] as { v: number; bits: number };

function refRound(s: number): number {
  const neg = s < 0;
  const a = Math.abs(s);
  let bits: number;
  if (a >= 65520) bits = 0x7c00;
  else {
    let lo = 0;
    let hi = grid.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (at(mid).v <= a) lo = mid;
      else hi = mid;
    }
    const dl = a - at(lo).v;
    const dh = at(hi).v - a;
    if (at(lo).v === a || dl < dh) bits = at(lo).bits;
    else if (dh < dl) bits = at(hi).bits;
    else bits = at(lo).bits % 2 === 0 ? at(lo).bits : at(hi).bits;
  }
  return bits | (neg ? 0x8000 : 0);
}

describe('addHalf / subHalf', () => {
  it('reference cases', () => {
    expect(addHalf(0xdcc0, 0x5a00).result.hex).toBe('0xD700');
    expect(addHalf(0xdcc0, 0x5a00).result.value).toBe(-112);
    expect(addHalf(0x4fc0, 0x2c00).result.hex).toBe('0x4FC4');
    expect(subHalf(0x4fc0, 0x2c00).result.hex).toBe('0x4FBC');
    expect(addHalf(0x4fc0, 0x2c00).steps.length).toBeGreaterThan(6);
  });

  it('special cases', () => {
    expect(addHalf(0x7c00, 0x3c00).result.hex).toBe('0x7C00');
    expect(addHalf(0x7c00, 0xfc00).result.class).toBe('nan');
    expect(subHalf(0x7c00, 0x7c00).result.class).toBe('nan');
    expect(addHalf(0x7e00, 0x3c00).result.class).toBe('nan');
    expect(addHalf(0x7bff, 0x7bff).result.hex).toBe('0x7C00');
    expect(addHalf(0xfbff, 0xfbff).result.hex).toBe('0xFC00');
    expect(addHalf(0x3c00, 0xbc00).result.hex).toBe('0x0000');
    expect(subHalf(0x3c00, 0x3c00).result.hex).toBe('0x0000');
    expect(addHalf(0x8000, 0x8000).result.hex).toBe('0x8000');
    expect(addHalf(0x8000, 0x0000).result.hex).toBe('0x0000');
    expect(addHalf(0x0001, 0x0001).result.hex).toBe('0x0002');
    expect(addHalf(0x03ff, 0x0001).result.hex).toBe('0x0400');
  });

  it('matches exact RNE rounding on a large sample', () => {
    let seed = 12345;
    const rnd = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed >>> 8;
    };
    const pick = () => {
      let b = rnd() & 0xffff;
      if (b % 7 === 0) b = b & 0x83ff; // subnormals / zero
      return b;
    };
    for (let i = 0; i < 30000; i++) {
      const x = pick();
      let y = pick();
      if (i % 3 === 0) y = ((x & 0xfc00) ^ (rnd() & 0x83ff)) & 0xffff; // close exponents
      const hx = halfFromBits(x);
      const hy = halfFromBits(y);
      if (hx.class === 'nan' || hy.class === 'nan') continue;
      if (hx.class === 'infinity' || hy.class === 'infinity') continue;
      for (const [op, s] of [
        [addHalf, hx.value + hy.value],
        [subHalf, hx.value - hy.value],
      ] as const) {
        const got = op(x, y).result.bits;
        if (s === 0) expect([0, 0x8000]).toContain(got);
        else expect(got).toBe(refRound(s));
      }
    }
  });
});
