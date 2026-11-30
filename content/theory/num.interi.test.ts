import { describe, expect, it } from 'vitest';
import md from './num.interi.md?raw';
import {
  addBits,
  fromBits,
  onesComplement,
  range,
  subBits,
  toBits,
  twosComplementNegate,
} from '../../src/engine/numbers';

type Enc = 'signMagnitude' | 'onesComplement' | 'twosComplement';
const bits = (v: number, n: number, e: Enc) => {
  const r = toBits(v, n, e);
  if (!r.ok) throw new Error(r.error);
  return r.value;
};
const ca2 = (s: string) => fromBits(s, 'twosComplement');

describe('num.interi: valori degli esempi', () => {
  it('tabella degli intervalli n = 4..8', () => {
    for (let n = 4; n <= 8; n++) {
      const u = range(n, 'unsigned');
      const s = range(n, 'signMagnitude');
      const c = range(n, 'twosComplement');
      expect(md).toMatch(new RegExp(`\\| ${n} +\\| 0 … ${u.max} `));
      expect(md).toContain(`−${s.max} … +${s.max}`);
      expect(md).toContain(`−${-c.min} … +${c.max}`);
    }
  });

  it('−37 su 8 bit nelle tre codifiche', () => {
    expect(md).toContain(bits(-37, 8, 'signMagnitude'));
    expect(md).toContain(bits(-37, 8, 'onesComplement'));
    expect(md).toContain(bits(-37, 8, 'twosComplement'));
    expect(md).toContain(bits(37, 8, 'twosComplement'));
  });

  it('lettura di 10110110 e opposto di 10110110 / 01011010', () => {
    expect(md).toContain(String(fromBits('10110110', 'unsigned')));
    expect(md).toContain(String(ca2('10110110')).replace('-', '−'));
    expect(-128 + 32 + 16 + 4 + 2).toBe(ca2('10110110'));
    const neg = twosComplementNegate('10110110');
    expect(md).toContain(onesComplement('10110110'));
    expect(md).toContain(neg.bits);
    expect(fromBits(neg.bits, 'unsigned')).toBe(74);
    const n90 = twosComplementNegate('01011010');
    expect(md).toContain(n90.steps[0]!.value);
    expect(md).toContain(n90.bits);
    expect(ca2(n90.bits)).toBe(-90);
  });

  it('estensione del segno e caso limite −8', () => {
    for (const [v, n] of [
      [-5, 4],
      [-5, 8],
      [6, 4],
      [6, 8],
    ] as const)
      expect(md).toContain(bits(v, n, 'twosComplement'));
    expect(bits(-8, 4, 'twosComplement')).toBe('1000');
    const m = twosComplementNegate('1000');
    expect(m.bits).toBe('1000');
    expect(md).toContain(m.steps[0]!.value);
  });

  it('somme e sottrazione su 6 bit', () => {
    expect(range(6, 'twosComplement')).toEqual({ min: -32, max: 31 });

    const a = addBits('110111', '010110', 'twosComplement');
    expect([ca2('110111'), ca2('010110')]).toEqual([-9, 22]);
    expect(md).toContain(a.bits);
    expect(md).toContain(`+${a.value}`);
    expect([a.carryOut, a.overflow]).toEqual([1, false]);

    const b = addBits('010110', '001101', 'twosComplement');
    expect(md).toContain(b.bits);
    expect([b.carryOut, b.overflow]).toEqual([0, true]);
    expect(ca2('001101')).toBe(13);
    expect(md).toContain(`+${22 + 13}`);
    expect(md).toContain(String(b.value).replace('-', '−'));

    const c = addBits('101001', '100100', 'twosComplement');
    expect(md).toContain(c.bits);
    expect([c.carryOut, c.overflow]).toEqual([1, true]);
    expect([ca2('101001'), ca2('100100')]).toEqual([-23, -28]);
    expect(md).toContain(String(-23 + -28).replace('-', '−'));

    const d = subBits('010110', '101111', 'twosComplement');
    expect(ca2('101111')).toBe(-17);
    const n = twosComplementNegate('101111');
    expect(md).toContain(n.steps[0]!.value);
    expect(md).toContain(n.bits);
    expect(md).toContain(d.bits);
    expect(d.overflow).toBe(true);
    expect(md).toContain(`+${22 + 17}`);
  });
});
