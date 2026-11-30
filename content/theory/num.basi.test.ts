import { describe, expect, it } from 'vitest';
import md from './num.basi.md?raw';
import {
  addBits,
  convertBase,
  fractionToBinary,
  fromFixedPoint,
  parseInBase,
  subBits,
  toFixedPoint,
} from '../../src/engine/numbers';

const val = (s: string, base: number) => {
  const p = parseInBase(s, base);
  if (!p.ok) throw new Error(p.error);
  return p.value;
};

// Ogni valore degli esempi svolti è ricalcolato dal motore e deve comparire nel testo.
describe('num.basi: valori degli esempi', () => {
  it('conversioni intere', () => {
    expect(md).toContain(convertBase('357', 10, 2).result);
    expect(md).toContain(convertBase('357', 10, 16).result);
    expect(md).toContain(String(convertBase('5043', 7, 10).decimal));
    expect(md).toContain(convertBase('1101011101', 2, 16).result);
    expect(md).toContain(convertBase('1101011101', 2, 8).result);
    expect(md).toContain(convertBase('2F5', 16, 2).result);
    expect(md).toContain(String(convertBase('2F5', 16, 10).decimal));
    expect(5 * 7 ** 3 + 4 * 7 + 3).toBe(convertBase('5043', 7, 10).decimal);
    // quozienti e resti delle divisioni per 2 di 357
    const divs = convertBase('357', 10, 2).steps.filter((x) => x.label.startsWith('Divisione'));
    expect(divs).toHaveLength(9);
    for (const s of divs) {
      const m = /quoziente (\d+), resto (\d)/.exec(s.value)!;
      const d = /Divisione (\d+)/.exec(s.label)![1]!;
      expect(md).toContain(`${d} → ${m[1]} resto ${m[2]}`);
    }
  });

  it('frazioni binarie e virgola fissa', () => {
    const a = fractionToBinary(0.6875, 12);
    expect(a.exact).toBe(true);
    expect(md).toContain(a.bits);
    const fa = toFixedPoint(13.6875, 6, 4);
    expect(md).toContain(fa.ok ? fa.value : '?');
    const fb = toFixedPoint(5.3, 4, 5);
    expect(md).toContain(fb.ok ? fb.value : '?');
    expect(md).toContain(String(fromFixedPoint(fb.ok ? fb.value : '0')));
    expect(fractionToBinary(0.3, 5).bits).toBe('01001');
    expect(fromFixedPoint('.01001')).toBe(0.25 + 1 / 32);
  });

  it('somma e sottrazione sui naturali', () => {
    const s = addBits('10110101', '01101110', 'unsigned');
    expect(md).toContain(s.bits);
    expect(s.carryOut).toBe(1);
    expect([val('10110101', 2), val('01101110', 2)]).toEqual([181, 110]);
    expect(md).toContain(String(181 + 110));
    expect(md).toContain(String(s.value));
    expect(s.value).toBe(181 + 110 - 256);
    expect(md).toContain(s.steps.find((x) => x.label.startsWith('Riporti'))!.value);
    const d = subBits('00101100', '01010001', 'unsigned');
    expect(md).toContain(d.bits);
    expect(md).toContain(String(d.value));
    expect(d.carryOut).toBe(0);
    expect([val('00101100', 2), val('01010001', 2)]).toEqual([44, 81]);
    expect(256 - d.value).toBe(81 - 44);
    expect(md).toContain(String(81 - 44));
  });
});
