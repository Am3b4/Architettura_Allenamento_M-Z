import { describe, expect, it } from 'vitest';
import md from './num.ieee754.md?raw';
import { addHalf, decodeHalf, encodeHalf, halfFromBits, subHalf } from '../../src/engine/ieee754';

type Steps = { label: string; value: string }[];
/** Numero con virgola decimale all'italiana. */
const dec = (v: number) => String(v).replace('.', ',').replace('-', '−');
const stepOf = (steps: Steps, label: string) => steps.find((s) => s.label === label)!.value;
/** "1.0101111 × 2^3" → "1,0101111 × 2<sup>3</sup>" */
const norm = (s: string) => s.replace('.', ',').replace(/\^(-?\d+)/, '<sup>$1</sup>');
const fields = (f: { sign: number; exponent: string; mantissa: string }) =>
  `${f.sign} ${f.exponent} ${f.mantissa}`;
const ROUND = 'Mantissa (10 bit) e bit di arrotondamento';
const HID_BIG = 'Mantissa con bit nascosto (esponente maggiore)';
const HID_SHIFT = 'Mantissa con bit nascosto, dopo lo shift';

describe('num.ieee754: valori degli esempi', () => {
  it('tabella di riferimento e casi speciali', () => {
    for (const b of [0x7bff, 0x0400, 0x03ff, 0x0001, 0x0000, 0x8000, 0x7c00, 0xfc00, 0x7e00]) {
      expect(md).toContain(halfFromBits(b).hex);
    }
    expect(halfFromBits(0x7bff).value).toBe(65504);
    expect(md).toContain('65504');
    expect(halfFromBits(0x7bff).fields.exponent).toBe('11110');
    expect(halfFromBits(0x0400).value).toBe(2 ** -14);
    expect(md).toContain(dec(2 ** -14));
    expect(halfFromBits(0x0400).fields.exponent).toBe('00001');
    expect(halfFromBits(0x03ff).value).toBe(1023 * 2 ** -24);
    expect(halfFromBits(0x0001).value).toBe(2 ** -24);
    expect(halfFromBits(0x0001).class).toBe('subnormal');
    expect(halfFromBits(0x7c00).class).toBe('infinity');
    expect(halfFromBits(0x7e00).class).toBe('nan');
    expect(encodeHalf(65519).hex).toBe('0x7BFF');
    expect(encodeHalf(65520).hex).toBe('0x7C00');
    expect(md).toContain('65520');
    expect(addHalf(0x7bff, 0x7bff).result.hex).toBe('0x7C00');
    const z = subHalf(0x4b40, 0x4b40).result;
    expect([z.hex, z.class]).toEqual(['0x0000', 'zero']);
  });

  it('codifica esatta di −23,4375', () => {
    const e = encodeHalf(-23.4375);
    expect(e.inexact).toBeFalsy();
    expect(md).toContain(e.hex);
    expect(md).toContain(fields(e.fields));
    expect(md).toContain(e.fields.exponent);
    expect(md).toContain(e.fields.mantissa);
    expect(md).toContain(norm(stepOf(e.steps, 'Forma normalizzata')));
    expect(stepOf(e.steps, 'Esponente con bias')).toBe('10011');
    expect(parseInt(e.fields.exponent, 2)).toBe(19);
    expect(md).toContain('10111,0111');
    expect(md).toContain('1100 1101 1101 1100');
    expect(e.bits.toString(2).padStart(16, '0')).toBe('1100110111011100');
  });

  it('codifica con arrotondamento di 45,7', () => {
    const e = encodeHalf(45.7);
    expect(md).toContain(e.hex);
    expect(md).toContain(fields(e.fields));
    expect(md).toContain(dec(e.value));
    expect(e.bits.toString(2).padStart(16, '0')).toBe('0101000110110110');
    expect(md).toContain('0101 0001 1011 0110');
    expect(stepOf(e.steps, ROUND)).toBe(`${e.fields.mantissa} | guardia 0 | sticky 1`);
    const bin = stepOf(e.steps, '|x| in binario');
    expect(bin.startsWith('101101.101100110011')).toBe(true);
    expect(md).toContain('101101,1011001100110011');
    const n = stepOf(e.steps, 'Forma normalizzata');
    expect(n.startsWith('1.011011011001100110011')).toBe(true);
    expect(md).toContain('1,011011011001100110011');
    expect(md).toContain(e.fields.exponent);
  });

  it('decodifica di 0xC2B4 e 0x4A30', () => {
    const d = decodeHalf(0xc2b4);
    expect(md).toContain(dec(d.value));
    expect(d.value).toBe(-(2 + 1 + 0.25 + 0.0625 + 0.03125 + 0.0078125));
    expect(md).toContain(stepOf(d.steps, 'Bit in binario'));
    expect(md).toContain(d.fields.exponent);
    expect(md).toContain(d.fields.mantissa);
    expect(parseInt(d.fields.exponent, 2)).toBe(16);
    const g = halfFromBits(0x4a30);
    expect(md).toContain(dec(g.value));
    expect(md).toContain('0100 1010 0011 0000');
    expect(md).toContain(`${g.fields.sign} | ${g.fields.exponent} | ${g.fields.mantissa}`);
    expect(parseInt(g.fields.exponent, 2)).toBe(18);
  });

  it('somma e differenza di −23,4375 e 12,5', () => {
    const a = encodeHalf(-23.4375);
    const b = encodeHalf(12.5);
    expect(md).toContain(b.hex);
    const s = addHalf(a.bits, b.bits);
    const r = subHalf(a.bits, b.bits);
    for (const x of [s, r]) {
      expect(md).toContain(x.result.hex);
      expect(md).toContain(dec(x.result.value));
      expect(md).toContain(fields(x.result.fields));
    }
    expect(md).toContain(stepOf(s.steps, HID_BIG));
    expect(md).toContain(stepOf(s.steps, HID_SHIFT));
    expect(md).toContain(norm(stepOf(s.steps, 'Normalizzazione')));
    expect(stepOf(s.steps, 'Confronto degli esponenti')).toBe('4 e 3');
    // moduli a 11 bit: differenza (somma) e somma (differenza) con riporto in testa
    const ma = parseInt(stepOf(s.steps, HID_BIG), 2);
    const mb = parseInt(stepOf(s.steps, HID_SHIFT), 2);
    expect(md).toContain((ma - mb).toString(2).padStart(11, '0'));
    expect(md).toContain((ma + mb).toString(2));
    // −35,9375: mantissa 1,00011111100 × 2^5 → campo 0001111110
    expect((ma + mb).toString(2).slice(1, 11)).toBe(r.result.fields.mantissa);
    expect(parseInt(r.result.fields.exponent, 2) - 15).toBe(5);
    expect(md).toContain(r.result.fields.exponent);
  });

  it('somma con riporto in testa: 14,5 + 9,75', () => {
    const a = encodeHalf(14.5);
    const b = encodeHalf(9.75);
    const s = addHalf(a.bits, b.bits);
    expect(md).toContain(a.hex);
    expect(md).toContain(b.hex);
    expect(md).toContain(s.result.hex);
    expect(md).toContain(dec(s.result.value));
    expect(md).toContain(stepOf(s.steps, HID_BIG));
    expect(md).toContain(stepOf(s.steps, HID_SHIFT));
    expect(md).toContain(stepOf(s.steps, 'Somma delle mantisse'));
    expect(md).toContain(norm(stepOf(s.steps, 'Normalizzazione')));
    expect(md).toContain(fields(s.result.fields));
    expect(stepOf(s.steps, 'Confronto degli esponenti')).toBe('3 e 3');
    expect(md).toContain(s.result.fields.exponent);
  });

  it('arrotondamento: 0,1 + 100 e casi di parità', () => {
    const a = encodeHalf(0.1);
    const b = encodeHalf(100);
    const s = addHalf(a.bits, b.bits);
    expect(md).toContain(a.hex);
    expect(md).toContain(b.hex);
    expect(md).toContain(s.result.hex);
    expect(md).toContain(dec(s.result.value));
    expect(md).toContain(fields(s.result.fields));
    expect(stepOf(s.steps, ROUND)).toBe('1001000001 | guardia 1 | sticky 1');
    expect(md).toContain('1,1001000001|100110011');
    expect(stepOf(s.steps, 'Normalizzazione').startsWith('1.1001000001100110011')).toBe(true);
    expect(stepOf(s.steps, 'Confronto degli esponenti')).toBe('6 e -4');
    expect(md).toContain('d = 10');

    const t0 = encodeHalf(1 + 2 ** -11);
    expect(md).toContain(t0.hex);
    expect(stepOf(t0.steps, ROUND)).toBe('0000000000 | guardia 1 | sticky 0');
    expect(md).toContain(t0.fields.mantissa);
    expect(t0.value).toBe(1);
    const t1 = encodeHalf(1 + 3 * 2 ** -11);
    expect(md).toContain(t1.hex);
    expect(stepOf(t1.steps, ROUND)).toBe('0000000001 | guardia 1 | sticky 0');
    expect(md).toContain(t1.fields.mantissa);
    expect(md).toContain('1,00000000001');
    expect(md).toContain('1,00000000011');
  });
});
