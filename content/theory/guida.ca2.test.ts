import { describe, expect, it } from 'vitest';
import { addBits, fromBits, subBits, toBits } from '../../src/engine/numbers';
import { structureRows, trySolutions } from './guide-test-utils';
import md from './guida.ca2.md?raw';

const bits = (v: number, n: number) => {
  const r = toBits(v, n, 'twosComplement');
  if (!r.ok) throw new Error(r.error);
  return r.value;
};
const has = (s: string) => expect(md, s).toContain(s);

describe('guida.ca2 (valori verificati col motore)', () => {
  it('la struttura riporta le parti e i punti della rubrica E6-ca2', () => {
    for (const row of structureRows('E6-ca2')) has(row);
  });

  it('esempio base su 4 bit', () => {
    expect(bits(-5, 4)).toBe('1011');
    const s = addBits('1011', '0110', 'twosComplement');
    expect([s.bits, s.carryOut, s.overflow, s.value]).toEqual(['0001', 1, false, 1]);
    has('**`0001`** = +1');
  });

  it('esempio d’esame su 6 bit', () => {
    expect(fromBits('101100', 'unsigned')).toBe(44);
    expect(fromBits('101100', 'twosComplement')).toBe(-20);
    expect(bits(15, 6)).toBe('001111');
    expect(bits(-15, 6)).toBe('110001');
    const sum = addBits('101100', '001111', 'twosComplement');
    expect([sum.bits, sum.overflow, sum.value]).toEqual(['111011', false, -5]);
    const diff = subBits('101100', '001111', 'twosComplement');
    expect([diff.bits, diff.carryOut, diff.overflow, diff.value]).toEqual(['011101', 1, true, 29]);
    has('Risultato:   1 1 1 0 1 1');
    has('Risultato:   0 1 1 1 0 1');
    has('**44**');
    has('**−20**');
  });

  it('esercizi «Prova tu»', () => {
    const [s1, s2, s3] = trySolutions(md);
    expect(fromBits('11010110', 'unsigned')).toBe(214);
    expect(fromBits('11010110', 'twosComplement')).toBe(-42);
    expect(s1).toContain('**214**');
    expect(s1).toContain('**−42**');

    expect(bits(-27, 6)).toBe('100101');
    expect(toBits(40, 6, 'twosComplement').ok).toBe(false);
    expect(bits(40, 7)).toBe('0101000');
    expect(s2).toContain('**`100101`**');
    expect(s2).toContain('`0101000`');

    expect(fromBits('01011', 'twosComplement')).toBe(11);
    expect(fromBits('11010', 'twosComplement')).toBe(-6);
    const a = addBits('01011', '11010', 'twosComplement');
    expect([a.bits, a.carryOut, a.overflow, a.value]).toEqual(['00101', 1, false, 5]);
    const d = subBits('01011', '11010', 'twosComplement');
    expect([d.bits, d.overflow]).toEqual(['10001', true]);
    expect(bits(6, 5)).toBe('00110');
    expect(s3).toContain('**`00101`** (+5)');
    expect(s3).toContain('**`10001`**');
    expect(s3).toContain('**overflow**');
  });
});
