import { describe, expect, it } from 'vitest';
import { addHalf, encodeHalf, halfFromBits } from '../../src/engine/ieee754';
import { structureRows, trySolutions } from './guide-test-utils';
import md from './guida.e5.md?raw';

const has = (s: string) => expect(md, s).toContain(s);
const fields = (f: { sign: number; exponent: string; mantissa: string }) =>
  `${f.sign} ${f.exponent} ${f.mantissa}`;

describe('guida.e5 (valori verificati col motore)', () => {
  it('la struttura riporta le parti e i punti della rubrica E5', () => {
    for (const row of structureRows('E5')) has(row);
  });

  it('esempio base: 6,75', () => {
    const e = encodeHalf(6.75);
    expect([e.hex, e.inexact]).toEqual(['0x46C0', false]);
    has(`\`${fields(e.fields)}\``);
    has('**`0x46C0`**');
  });

  it('esempio d’esame: −2051 con RNE e 0x4200 + 0x3900', () => {
    const e = encodeHalf(-2051);
    expect([e.hex, e.value, e.inexact]).toEqual(['0xE802', -2052, true]);
    has(`\`${fields(e.fields)}\``);
    has('**`0xE802`**, che vale −2052');
    const s = addHalf(0x4200, 0x3900);
    expect([s.x.value, s.y.value, s.result.hex, s.result.value]).toEqual([
      3,
      0.625,
      '0x4340',
      3.625,
    ]);
    has('**`0x4340`**');
  });

  it('esercizi «Prova tu»', () => {
    const [s1, s2, s3, s4] = trySolutions(md);
    const a = encodeHalf(-13.25);
    expect([a.hex, a.inexact]).toEqual(['0xCAA0', false]);
    expect(s1).toContain(`\`${fields(a.fields)}\``);
    expect(s1).toContain('**`0xCAA0`**');

    const b = encodeHalf(1000.3);
    expect([b.hex, b.value]).toEqual(['0x63D1', 1000.5]);
    expect(s2).toContain(`\`${fields(b.fields)}\``);
    expect(s2).toContain('**`0x63D1`**');
    expect(s2).toContain('**1000,5**');

    expect(halfFromBits(0xc4a0).value).toBe(-4.625);
    expect(s3).toContain('**−4,625**');
    expect(halfFromBits(0x7c00).value).toBe(Infinity);
    expect(Object.is(halfFromBits(0x8000).value, -0)).toBe(true);
    expect(halfFromBits(0x0200)).toMatchObject({ class: 'subnormal', value: 2 ** -15 });
    expect(s3).toContain(String(2 ** -15).replace('.', ','));

    const d = addHalf(0x4900, 0xc880);
    expect([d.x.value, d.y.value, d.result.hex, d.result.value]).toEqual([10, -9, '0x3C00', 1]);
    expect(s4).toContain('**`0x3C00`**');
  });
});
